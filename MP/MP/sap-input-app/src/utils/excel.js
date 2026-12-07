import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { format } from 'date-fns';

export const DEFAULT_SAP_HEADERS = [
  'No. Urut',
  'Equipment Number\n(10-11 char)\nR',
  'Equipment Description\n(max 40 char)\nR',
  'Measuring point\n(numeric, 10 digit)\nR',
  'Measurement Date\n(DD.MM.YYYY)\nR',
  'Measurement Time\n(HH:MM:SS)\nR',
  'Counter Reading/\nReading Difference\n(numerik, 9)\nR',
  'Unit of Measure\n(dikosongkan)',
  'Difference\n(1 char)\nC',
  'Read By\n(max 12 char)\nO',
  'Short Text\n(char, max 30)\nO'
];

export const EXCLUDED_SAP_EQS = new Set([
  '1000204985',
  '1000204982',
  '1000204979',
  '1000204961',
  '1000204958',
  '1000204955',
  '1000204952',
  '1000204914'
]);

/**
 * Forces specific columns in a worksheet to text (string) type.
 * Prevents large numbers (e.g. Equipment Number, Measuring Point) from
 * being displayed as scientific notation (1E+11) in Excel.
 */
function forceColumnsAsText(ws, colIndices) {
  if (!ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  colIndices.forEach(C => {
    if (C < 0) return;
    for (let R = range.s.r; R <= range.e.r; ++R) {
      const addr = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = ws[addr];
      if (cell) {
        cell.t = 's';
        cell.v = String(cell.v);
        cell.z = '@'; // text format
        delete cell.w;
      }
    }
  });
}

/**
 * Normalize time input strictly to HH:MM:SS containing only digits and ':'.
 * Prevents SAP error: "Only numbers and ':' are permitted in the time".
 */
export function formatSapTime(rawTime) {
  const cleaned = String(rawTime ?? '').trim().replace(/[.-]/g, ':').replace(/[^0-9:]/g, '');
  const parts = cleaned.split(':').filter(p => p !== '');
  if (parts.length >= 2) {
    const hh = Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0));
    const mm = Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0));
    const ss = parts[2] !== undefined ? Math.min(59, Math.max(0, parseInt(parts[2], 10) || 0)) : 0;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  return '08:00:00';
}

function forceSapTextColumns(ws, headers) {
  const safeHeaders = Array.isArray(headers) ? headers : [];
  const eqIdx = safeHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Number'));
  const mpIdx = safeHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measuring point') || h.toLowerCase().includes('meas. point') || h.toLowerCase().includes('measuring pt')));
  const dateIdx = safeHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Date') || h.toLowerCase().includes('date')));
  // Leave Measurement Time (Col F) as General per SAP ZPMIK22 compatibility (only B, D, E forced to '@')
  forceColumnsAsText(ws, [eqIdx, mpIdx, dateIdx]);
}

export const SAP_XLSX_WRITE_OPTIONS = Object.freeze({
  bookType: 'xlsx',
  bookSST: true,
  compression: true,
});

/**
 * Generate a clean OOXML .xlsx buffer matching Microsoft Excel's structure for SAP ZPMIK22:
 * - bookSST: true (sharedStrings.xml with t="s" instead of formula string t="str")
 * - DEFLATE ZIP compression with valid entry timestamps
 * - Removes SheetJS xl/metadata.xml (XLDAPR) and non-standard numFmtId="56"
 */
export async function buildCleanSapXlsxUint8(wb) {
  const rawBase64 = XLSX.write(wb, { ...SAP_XLSX_WRITE_OPTIONS, type: 'base64' });
  if (typeof rawBase64 !== 'string' || rawBase64.length === 0) {
    throw new Error(`Unexpected XLSX.write output: ${typeof rawBase64}`);
  }
  const zip = await new JSZip().loadAsync(rawBase64, { base64: true });

  if (zip.file('xl/metadata.xml')) {
    zip.remove('xl/metadata.xml');
  }
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (relsFile) {
    const relsXml = await relsFile.async('string');
    zip.file(
      'xl/_rels/workbook.xml.rels',
      relsXml.replace(/<Relationship\b[^>]*Target="metadata\.xml"[^>]*\/?>/gi, '')
    );
  }
  const ctFile = zip.file('[Content_Types].xml');
  if (ctFile) {
    const ctXml = await ctFile.async('string');
    zip.file(
      '[Content_Types].xml',
      ctXml.replace(/<Override\b[^>]*PartName="\/xl\/metadata\.xml"[^>]*\/?>/gi, '')
    );
  }
  const stylesFile = zip.file('xl/styles.xml');
  if (stylesFile) {
    const stylesXml = await stylesFile.async('string');
    zip.file('xl/styles.xml', stylesXml.replace(/<numFmts\b[^>]*>[\s\S]*?<\/numFmts>/gi, ''));
  }

  const now = new Date();
  Object.values(zip.files).forEach(entry => {
    if (!entry.dir) entry.date = now;
  });

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

function writeSapWorkbook(wb, fileName) {
  if (typeof document === 'undefined') {
    XLSX.writeFile(wb, fileName, { ...SAP_XLSX_WRITE_OPTIONS });
    return;
  }
  buildCleanSapXlsxUint8(wb)
    .then(bytes => {
      const blob = new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    })
    .catch(err => {
      console.warn('[excel] OOXML cleanup fallback:', err);
      XLSX.writeFile(wb, fileName, { ...SAP_XLSX_WRITE_OPTIONS });
    });
}

/**
 * Accurately resolve plant code (e.g. 5F01, 5F08, etc.) from equipment object, functional location, or masterMap
 * FIX: Jangan hardcode fallback ke '5F01': gunakan defaultPlant yang dikirim caller.
 */
export function getEquipmentPlant(eq, masterMap, defaultPlant) {
  // Normalise defaultPlant sekali di awal
  const safeDefault = (defaultPlant && String(defaultPlant).trim().toUpperCase().startsWith('5'))
    ? String(defaultPlant).trim().toUpperCase()
    : null;

  // FIX #4: Jangan hardcode '5F01': kembalikan safeDefault atau null agar caller bisa handle [2026-11-06]
  if (!eq) return safeDefault || null;

  let p = String(eq.plant || '').trim().toUpperCase();
  if (p && p !== 'UNCATEGORIZED' && p !== '-' && p !== 'UNKNOWN' && p.startsWith('5F')) {
    return p;
  }

  const text = `${eq.functionalLoc || ''} ${eq.functional_loc || ''} ${eq.flDescription || ''} ${eq.fl_description || ''} ${eq.costCenter || ''} ${eq.description || ''} ${eq.induk || ''}`;
  const m = text.match(/\b(5F\d{2})\b/i);
  if (m) return m[1].toUpperCase();

  if (masterMap) {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    const info = masterMap.get(eqKey) || masterMap.get(eqKey.replace(/^0+/, ''));
    if (info) {
      const pInfo = typeof info === 'string' ? info : info.plant;
      if (pInfo && pInfo !== 'Uncategorized' && pInfo !== '-' && pInfo !== 'Unknown') {
        const pUpper = String(pInfo).trim().toUpperCase();
        if (pUpper.startsWith('5F')) return pUpper;
      }
    }
  }

  // FIX #4: Gunakan defaultPlant dari caller: jangan hardcode '5F01' [2026-11-06]
  // Caller (exportDailyToSAP, dll) harus mengirim defaultPlant yang benar (plant user)
  return safeDefault || null;
}

/**
 * Read Master EQ and extract mapping from Equipment Number to MaintPlant
 * Returns a Map: Map<string, string> (Equipment Number -> MaintPlant)
 */
export async function parseMasterEQ(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet);
        
        const map = new Map();
        
        const getValue = (row, aliases) => {
          const keys = Object.keys(row);
          for (const alias of aliases) {
            // exact match
            if (row[alias] !== undefined) return row[alias];
            // case insensitive match
            const foundKey = keys.find(k => k.toLowerCase() === alias.toLowerCase() || k.toLowerCase().trim() === alias.toLowerCase());
            if (foundKey) return row[foundKey];
          }
          return undefined;
        };

        jsonData.forEach(row => {
          const eq = getValue(row, ['Equipment', 'Equipment Number', 'Eq. Number']);
          const plant = getValue(row, ['MaintPlant', 'Maint. Plant', 'Plant', 'Maintenance Plant']);
          const description = getValue(row, ['Description', 'Equipment Description', 'Eq. Description']);
          const functionalLoc = getValue(row, ['Functional Loc.', 'Functional Location', 'Func. Loc.']);
          const flDescription = getValue(row, ['Description2', 'FL Description']);
          const costCenter = getValue(row, ['Cost Center', 'Cost center', 'Cost Ctr', 'Cost Ctr.']);
          const measuringPoint = getValue(row, ['Measuring point', 'Meas. Point', 'Measuring Point', 'Point', 'Meas.point']);
          
          if (eq) {
            map.set(String(eq), {
              plant: String(plant || 'Unknown'),
              description: String(description || ''),
              functionalLoc: String(functionalLoc || ''),
              flDescription: String(flDescription || ''),
              costCenter: String(costCenter || ''),
              measuringPoint: measuringPoint ? String(measuringPoint) : ''
            });
          }
        });
        
        resolve(map);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Parse REGIONAL 5 MP.xlsx into an array of equipment objects
 */
export async function parseRegionalMP(file, masterMap) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Need to preserve the exact header names for export later
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        if (jsonData.length < 2) {
          throw new Error("Invalid Regional MP format");
        }
        
        const headers = jsonData[0];
        const eqColIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Equipment Number'));
        const descColIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Equipment Description'));
        const measuringPtIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Measuring point'));
        const readingIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Counter Reading'));
        
        const equipments = [];
        const originalData = [];
        const allDescriptions = [];
        
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.length === 0) continue;
          originalData.push(row);
          const desc = String(row[descColIdx] || '').trim();
          if (desc) allDescriptions.push(desc);
        }
        
        // Sort descriptions by length ascending for parent matching
        allDescriptions.sort((a, b) => a.length - b.length);
        
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.length === 0) continue;
          
          const eqNum = String(row[eqColIdx] || '').trim();
          if (!eqNum) continue;
          
          let plant = 'Uncategorized';
          let costCenter = '';
          let masterDescription = '';
          
          const eqNumNorm = eqNum.replace(/^0+/, '');
          // Try exact match first, then normalized match
          const masterInfo = masterMap.get(eqNum) || masterMap.get(eqNumNorm);
          
          if (masterInfo) {
            plant = typeof masterInfo === 'string' ? masterInfo : masterInfo.plant;
            if (typeof masterInfo === 'object') {
              costCenter = masterInfo.costCenter || '';
              masterDescription = masterInfo.description || '';
            }
          }
          
          const description = masterDescription || String(row[descColIdx] || '').trim();
          
          let parentEquipment = (typeof masterInfo === 'object' && masterInfo.induk) ? masterInfo.induk : description;
          if (!parentEquipment || parentEquipment === description) {
            // Pass 1: suffix match
            for (const p of allDescriptions) {
              if (p !== description && description.endsWith(p)) {
                parentEquipment = p;
                break;
              }
            }
            // Pass 2: substring containment match
            if (parentEquipment === description) {
              for (const p of allDescriptions) {
                if (p !== description && p.length < description.length && description.includes(p)) {
                  parentEquipment = p;
                  break;
                }
              }
            }
          }
          
          equipments.push({
            rowIndex: i - 1,
            no: row[0],
            eqNum: eqNum,
            description: description,
            induk: parentEquipment,
            parentEquipment: parentEquipment,
            measuringPoint: row[measuringPtIdx] || '',
            plant: plant,
            costCenter: costCenter,
            reading: row[readingIdx] || '',
          });
        }
        
        resolve({ headers, equipments, originalData });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Validate that no single induk equipment has total running hours > 24 in any single date.
 *
 * @param {Object} dailyLogsMap  - { 'yyyy-MM-dd': [ { indukEqNum, indukDesc, durationMinutes, plant, ... } ] }
 * @param {string} startDate     - 'yyyy-MM-dd' (inclusive)
 * @param {string} endDate       - 'yyyy-MM-dd' (inclusive)
 * @param {string[]} [selectedEqs] - optional filter by indukEqNum
 * @param {string[]} [selectedPlants] - optional filter by plant code
 * @param {Map}     [masterMap]  - master equipment map untuk resolusi plant (FIX: sebelumnya undefined di scope ini)
 *
 * @returns {{ valid: boolean, violations: Array<{ date: string, indukEqNum: string, indukDesc: string, totalMinutes: number }> }}
 */
export function validateDailyHours(dailyLogsMap, startDate, endDate, selectedEqs, selectedPlants, masterMap) {
  const MAX_MINUTES_PER_DAY = 24 * 60; // 1440 minutes
  const violations = [];

  const dates = Object.keys(dailyLogsMap).sort();
  dates.forEach(dateStr => {
    if (dateStr < startDate || dateStr > endDate) return;

    const logs = dailyLogsMap[dateStr];
    if (!logs || logs.length === 0) return;

    // Accumulate minutes per induk for this date
    const minutesPerInduk = {}; // indukEqNum -> { totalMinutes, indukDesc }
    logs.forEach(log => {
      if (selectedEqs && selectedEqs.length > 0 && !selectedEqs.includes(log.indukEqNum)) return;
      if (selectedPlants && selectedPlants.length > 0) {
        const logPlant = String(log.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
        const selPlants = selectedPlants.map(p => String(p).trim().toUpperCase());
        if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
      }
      const key = log.indukEqNum || log.indukDesc || 'UNKNOWN';
      if (!minutesPerInduk[key]) {
        minutesPerInduk[key] = { totalMinutes: 0, indukDesc: log.indukDesc || log.indukEqNum || 'Unknown' };
      }
      minutesPerInduk[key].totalMinutes += (log.durationMinutes || 0);
    });

    // Check each induk
    Object.entries(minutesPerInduk).forEach(([indukKey, data]) => {
      if (data.totalMinutes > MAX_MINUTES_PER_DAY) {
        violations.push({
          date: dateStr,
          indukEqNum: indukKey,
          indukDesc: data.indukDesc,
          totalMinutes: data.totalMinutes,
        });
      }
    });
  });

  return {
    valid: violations.length === 0,
    violations,
  };
}

/**
 * Generate Export Excel file
 */
export function exportToSAP(headers, originalData, updatedEquipments, docDetails) {
  const safeHeaders = (Array.isArray(headers) && headers.length > 0) ? headers : DEFAULT_SAP_HEADERS;
  // Strip \r from headers to prevent double \r\r\n corruption
  const cleanHeaders = safeHeaders.map(h => typeof h === 'string' ? h.replace(/\r/g, '') : h);
  const wsData = [cleanHeaders];
  
  // Clone original data to avoid mutating state directly
  const safeOriginalData = Array.isArray(originalData) ? originalData : [];
  const dataToExport = JSON.parse(JSON.stringify(safeOriginalData));
  
  // Format dates for SAP (DD.MM.YYYY)
  const dateParts = docDetails.date.split('-');
  const sapDate = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : docDetails.date;
  const sapTime = formatSapTime(docDetails.time);
  
  const dateIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Measurement Date'));
  const timeIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Measurement Time'));
  const readingIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Counter Reading'));
  const diffIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.startsWith('Difference'));
  const readByIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Read By'));
  const shortTextIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Short Text'));
  
  // Update dataToExport with new values
  updatedEquipments.forEach(eq => {
    const rowIdx = eq.rowIndex;
    if (dataToExport[rowIdx]) {
      // Ensure row is long enough
      const maxColIdx = Math.max(dateIdx, timeIdx, readingIdx, diffIdx, readByIdx, shortTextIdx);
      while (dataToExport[rowIdx].length <= maxColIdx) {
        dataToExport[rowIdx].push("");
      }
      
      if (dateIdx !== -1) dataToExport[rowIdx][dateIdx] = sapDate;
      if (timeIdx !== -1) dataToExport[rowIdx][timeIdx] = sapTime;
      if (readingIdx !== -1) dataToExport[rowIdx][readingIdx] = eq.reading ? String(eq.reading).replace('.', ',') : eq.reading;
      const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
      if (readByIdx !== -1) dataToExport[rowIdx][readByIdx] = readByVal;
      if (shortTextIdx !== -1) dataToExport[rowIdx][shortTextIdx] = docDetails.shortText;
      // You might want to update diffIdx if needed.
    }
  });
  
  wsData.push(...dataToExport);
  
  // Renumber 'No. Urut' column (always column 0) starting from 1
  for (let i = 1; i < wsData.length; i++) {
    if (wsData[i] && wsData[i].length > 0) wsData[i][0] = i;
  }

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  // Force Equipment Number, Measuring Point, Measurement Date, and Measurement Time as text
  forceSapTextColumns(ws, cleanHeaders);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  
  writeSapWorkbook(wb, `SAP_Export_${format(new Date(), 'yyyyMMdd_HHmmss')}.xlsx`);
}

/**
 * Build parentDescToEqNum and eqToParentEqNum for robust parent-child HM resolution.
 * - parentDescToEqNum: Map<Parent Description, Parent EqNum>
 * - eqToParentEqNum: Map<Equipment EqNum, Parent EqNum>
 */
function buildParentChildMaps(equipments) {
  const parentDescToEqNum = {};
  const parentEqNumsSet = new Set();

  function normalizeDesc(desc) {
    let s = desc.toUpperCase();
    s = s.replace(/\bVERT STR\b/g, 'VERTICAL STERILIZER');
    s = s.replace(/\bVERT STERILIZER\b/g, 'VERTICAL STERILIZER');
    s = s.replace(/\bHORIZ STERILIZER\b/g, 'HORIZONTAL STERILIZER');
    s = s.replace(/\bSTG\b/g, 'STEAM TURBO GENERATOR');
    s = s.replace(/\bBPV\b/g, 'BACK PRESSURE VESSEL');
    return s;
  }

  const SUB_PREFIXES = ['BODY', 'PIPE', 'ACCESSORIES', 'HYD SYS', 'PUMP HYD', 'ELMOT HYD', 'ACC HYD', 'PANEL HYD', 'STIRRER', 'COUPLING', 'GEARBOX', 'ELECTROMOTOR', 'PANEL', 'VALVE', 'MOTOR'];

  // Pass 1: Register true parents with plant isolation key: `${plant}_${parentDesc}`
  (equipments || []).forEach(eq => {
    const eqKey = String(eq.eqNum || eq.eq_num || eq.equipment || '').trim();
    const desc = String(eq.description || '').trim();
    const pDesc = String(eq.induk || eq.parentEquipment || desc).trim();
    const plant = String(eq.plant || '').trim().toUpperCase();
    const isInduk = eq.type === 'Induk' || eq.eq_type === 'Induk' || String(eq.type || '').toUpperCase() === 'INDUK' || String(eq.eq_type || '').toUpperCase() === 'INDUK' || (desc && desc === pDesc);
    if (eqKey && desc && isInduk) {
      const normDesc = normalizeDesc(desc);
      if (plant) parentDescToEqNum[`${plant}_${normDesc}`] = eqKey;
      if (plant) parentDescToEqNum[`${plant}_${desc}`] = eqKey;
      // FIX #3: Gunakan .has check agar tidak overwrite dari plant lain [2026-11-06]
      if (!parentDescToEqNum[normDesc]) parentDescToEqNum[normDesc] = eqKey;
      if (!parentDescToEqNum[desc]) parentDescToEqNum[desc] = eqKey;
      parentEqNumsSet.add(eqKey);
    }
  });

  // Pass 2: Map every eqKey -> Parent EqNum in O(1) time
  const eqToParentEqNum = {};
  (equipments || []).forEach(eq => {
    const eqKey = String(eq.eqNum || eq.eq_num || eq.equipment || '').trim();
    if (!eqKey) return;

    // 1. Direct parent EqNum if explicitly registered on equipment (Superior Equipment / Superord.Equip)
    const directParentNum = String(eq.parentEqNum || eq.parent_eq_num || eq.superior_equipment || eq.superord_equip || eq.superordEquip || '').trim();
    if (directParentNum && directParentNum !== eqKey) {
      eqToParentEqNum[eqKey] = directParentNum;
      return;
    }
    if (eq.type === 'Induk' || eq.eq_type === 'Induk' || String(eq.type || '').toUpperCase() === 'INDUK' || String(eq.eq_type || '').toUpperCase() === 'INDUK') {
      eqToParentEqNum[eqKey] = eqKey;
      return;
    }

    const desc = String(eq.description || '').trim();
    const pDesc = String(eq.induk || eq.parentEquipment || desc).trim();
    const plant = String(eq.plant || '').trim().toUpperCase();
    
    const normDesc = normalizeDesc(desc);
    const normPDesc = normalizeDesc(pDesc);

    let candidateDesc = normDesc;
    for (let i = 0; i < SUB_PREFIXES.length; i++) {
      const p = SUB_PREFIXES[i];
      if (candidateDesc.startsWith(p)) {
        candidateDesc = candidateDesc.substring(p.length).trim();
        break;
      }
    }

    let pEqNum = (plant ? parentDescToEqNum[`${plant}_${normPDesc}`] : null) ||
                 parentDescToEqNum[normPDesc] ||
                 (plant ? parentDescToEqNum[`${plant}_${candidateDesc}`] : null) ||
                 parentDescToEqNum[candidateDesc];

    eqToParentEqNum[eqKey] = pEqNum || eqKey;
  });

  return { parentDescToEqNum, eqToParentEqNum };
}

export function exportDailyToSAP(headers, originalData, equipments, dailyLogsMap, docDetails, masterMapParam) {
  const masterMap = masterMapParam || docDetails?.masterMap || null;
  const safeHeaders = (Array.isArray(headers) && headers.length > 0) ? headers : DEFAULT_SAP_HEADERS;
  // Strip \r from headers to prevent double \r\r\n corruption
  const cleanHeaders = safeHeaders.map(h => typeof h === 'string' ? h.replace(/\r/g, '') : h);
  const wsData = [cleanHeaders];
  const safeOriginalData = Array.isArray(originalData) ? originalData : [];

  // Only use logs from the selected date
  const selectedDate = docDetails.date; // format 'yyyy-MM-dd'
  const todaysLogs = (dailyLogsMap && dailyLogsMap[selectedDate]) || [];

  const { eqToParentEqNum } = buildParentChildMaps(equipments);

  // STEP 1: Aggregate HM to Family Parent EqNum
  const parentHmMap = {}; // { [parentEqNum]: totalHours }
  todaysLogs.forEach(log => {
    const logEqNum = String(log.indukEqNum || log.induk_eq_num || '').trim();
    if (!logEqNum) return;
    if (docDetails.selectedEqs && docDetails.selectedEqs.length > 0 && !docDetails.selectedEqs.includes(logEqNum)) return;
    if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
      const logPlant = String(log.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
      const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
      if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
    }
    const pEqNum = eqToParentEqNum[logEqNum] || logEqNum;
    const durationHours = (log.durationMinutes || 0) / 60;
    parentHmMap[pEqNum] = (parentHmMap[pEqNum] || 0) + durationHours;
  });

  // STEP 2: Resolve HM per template row: parent and all sub-equipments get parentHmMap[pEqNum]
  const dailyDurations = {};
  (equipments || []).forEach(eq => {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    if (!eqKey) return;
    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    dailyDurations[eqKey] = parentHmMap[pEqNum] || 0;
  });

  const dateParts = docDetails.date.split('-');
  const sapDate = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : docDetails.date;
  const sapTime = formatSapTime(docDetails.time);
  
  const dateIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Date') || h.toLowerCase().includes('date')));
  const timeIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Time') || h.toLowerCase().includes('time')));
  const readingIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Counter Reading') || h.toLowerCase().includes('reading')));
  const readByIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Read By') || h.toLowerCase().includes('read by')));
  const measuringPtIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measuring point') || h.toLowerCase().includes('meas. point') || h.toLowerCase().includes('measuring pt')));
  const diffIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.startsWith('Difference') || h.includes('(1 char)')));
  let shortTextIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.toLowerCase().includes('short text'));
  if (shortTextIdx === -1) shortTextIdx = 10;

  // STEP 1.5: Build Parent & Sub Measuring Point Map
  const parentMpMap = {};
  (equipments || []).forEach(eq => {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    if (!eqKey) return;
    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    const rowIdx = eq.rowIndex;

    let mp = '';
    if (masterMap && (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint)) {
      mp = masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint;
    } else if (rowIdx !== undefined && safeOriginalData[rowIdx] && measuringPtIdx !== -1) {
      mp = String(safeOriginalData[rowIdx][measuringPtIdx] || '').trim();
    } else if (eq.measuringPoint || eq.measuring_point) {
      mp = String(eq.measuringPoint || eq.measuring_point).trim();
    }

    if (mp) {
      if (!parentMpMap[pEqNum] || eqKey === pEqNum) {
        parentMpMap[pEqNum] = mp;
      }
      if (!parentMpMap[eqKey]) {
        parentMpMap[eqKey] = mp;
      }
    }
  });

  const processedRowIndices = new Set();
  const exportedEqKeys = new Set();

  const eqColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Equipment Number') || h.toLowerCase().includes('equipment')));
  const descColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Equipment Description') || h.toLowerCase().includes('description')));

  (equipments || []).forEach((eq) => {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    if (!eqKey) return;
    const eqKeyNorm = eqKey.replace(/^0+/, '');
    if (EXCLUDED_SAP_EQS.has(eqKey) || EXCLUDED_SAP_EQS.has(eqKeyNorm)) return;

    // DEFENSE-IN-DEPTH: Ensure equipment strictly belongs to selected export plants
    if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
      const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
      const eqPlant = getEquipmentPlant(eq, masterMap, '');
      if (!eqPlant || !selPlants.includes(eqPlant)) return;
    }

    const rowIdx = eq.rowIndex;
    if (rowIdx !== undefined && safeOriginalData[rowIdx] && processedRowIndices.has(rowIdx)) return;
    if (rowIdx !== undefined && safeOriginalData[rowIdx]) processedRowIndices.add(rowIdx);
    if (exportedEqKeys.has(eqKey)) return;
    exportedEqKeys.add(eqKey);

    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    const duration = dailyDurations[eqKey] || 0;

    let rowData;
    if (rowIdx !== undefined && safeOriginalData[rowIdx]) {
      rowData = [...safeOriginalData[rowIdx]]; 
    } else {
      rowData = new Array(cleanHeaders.length).fill('');
      if (eqColIdx !== -1) rowData[eqColIdx] = eqKey;
      if (descColIdx !== -1) rowData[descColIdx] = eq.description || eq.induk || eqKey;
    }
    
    const maxColIdx = Math.max(dateIdx, timeIdx, readingIdx, readByIdx, shortTextIdx, measuringPtIdx, diffIdx, eqColIdx, descColIdx);
    while (rowData.length <= maxColIdx) {
      rowData.push("");
    }

    // Format reading: no trailing decimals for whole numbers
    let readingStr = duration.toString();
    if (!Number.isInteger(duration)) {
      readingStr = duration.toFixed(2);
    }
    readingStr = readingStr.replace('.', ',');
    
    if (eqColIdx !== -1 && !rowData[eqColIdx]) rowData[eqColIdx] = eqKey;
    if (descColIdx !== -1 && !rowData[descColIdx]) rowData[descColIdx] = eq.description || eq.induk || eqKey;
    if (dateIdx !== -1) rowData[dateIdx] = sapDate;
    if (timeIdx !== -1) rowData[timeIdx] = sapTime;
    if (readingIdx !== -1) rowData[readingIdx] = readingStr;
    const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
    if (readByIdx !== -1) rowData[readByIdx] = readByVal;
    if (diffIdx !== -1) rowData[diffIdx] = 'x';
    
    // Ensure measuring point column is 100% fully populated for all parent & sub-equipments
    if (measuringPtIdx !== -1) {
      const origMp = (rowIdx !== undefined && safeOriginalData[rowIdx]) ? String(safeOriginalData[rowIdx][measuringPtIdx] || '').trim() : '';
      const masterMp = masterMap ? (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint) : '';
      const finalMp = masterMp || origMp || parentMpMap[eqKey] || parentMpMap[pEqNum] || eq.measuringPoint || '';
      rowData[measuringPtIdx] = finalMp;
    }

    const plantCodeStr = getEquipmentPlant(eq, masterMap, docDetails.selectedPlants?.[0] || docDetails.plant || null); // FIX #4: Jangan hardcode '5F01' [2026-11-06]
    const note = `HM Mesin ${plantCodeStr || 'R5'} tgl ${sapDate}`; // FIX #4: null-safe plant code
    if (shortTextIdx !== -1) rowData[shortTextIdx] = note;
    for (let c = 0; c < rowData.length; c++) {
      if (typeof rowData[c] === 'string' && (rowData[c].toLowerCase().includes('import') || rowData[c].toLowerCase().includes('ik17') || rowData[c].toLowerCase().includes('ib sd'))) {
        rowData[c] = note;
      }
    }
    
    wsData.push(rowData);
  });

  // FALLBACK: Include logged equipments that were NOT present in the template originalData
  todaysLogs.forEach(log => {
    const logEqNum = String(log.indukEqNum || log.induk_eq_num || '').trim();
    if (!logEqNum || exportedEqKeys.has(logEqNum)) return;
    const logEqNumNorm = logEqNum.replace(/^0+/, '');
    if (EXCLUDED_SAP_EQS.has(logEqNum) || EXCLUDED_SAP_EQS.has(logEqNumNorm)) return;

    if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
      const logPlant = String(log.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
      const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
      if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
    }

    exportedEqKeys.add(logEqNum);

    const pEqNum = eqToParentEqNum[logEqNum] || logEqNum;
    const duration = dailyDurations[logEqNum] || (log.durationMinutes / 60) || 0;
    const newRow = new Array(cleanHeaders.length).fill('');

    const eqColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Number'));
    const descColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Description'));

    if (eqColIdx !== -1) newRow[eqColIdx] = logEqNum;
    if (descColIdx !== -1) newRow[descColIdx] = log.indukDesc || log.induk_desc || logEqNum;
    if (dateIdx !== -1) newRow[dateIdx] = sapDate;
    if (timeIdx !== -1) newRow[timeIdx] = sapTime;

    let readingStr = duration.toString();
    if (!Number.isInteger(duration)) readingStr = duration.toFixed(2);
    readingStr = readingStr.replace('.', ',');
    if (readingIdx !== -1) newRow[readingIdx] = readingStr;

    const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
    if (readByIdx !== -1) newRow[readByIdx] = readByVal;
    if (diffIdx !== -1) newRow[diffIdx] = 'x';

    if (measuringPtIdx !== -1) {
      const masterMp = masterMap ? (masterMap.get(logEqNum)?.measuringPoint || masterMap.get(logEqNum.replace(/^0+/, ''))?.measuringPoint) : '';
      const finalMp = masterMp || parentMpMap[logEqNum] || parentMpMap[pEqNum] || log.measuringPoint || log.measuring_point || '';
      newRow[measuringPtIdx] = finalMp;
    }

    const plantCodeStr = getEquipmentPlant(log, masterMap, docDetails.selectedPlants?.[0] || docDetails.plant || null); // FIX #4: Jangan hardcode '5F01' [2026-11-06]
    const note = `HM Mesin ${plantCodeStr || 'R5'} tgl ${sapDate}`; // FIX #4: null-safe plant code
    if (shortTextIdx !== -1) newRow[shortTextIdx] = note;

    wsData.push(newRow);
  });

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  
  // Renumber 'No. Urut' column (column 0) starting from 1
  for (let i = 1; i < wsData.length; i++) {
    if (wsData[i] && wsData[i].length > 0) wsData[i][0] = i;
  }
  // Re-apply sheet with renumbered data
  const ws2 = XLSX.utils.aoa_to_sheet(wsData);
  // Force Equipment Number, Measuring Point, Measurement Date, and Measurement Time as text
  forceSapTextColumns(ws2, cleanHeaders);
  const wb2 = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb2, ws2, "Sheet1");
  
  const plantCode = (docDetails.selectedPlants && docDetails.selectedPlants.length === 1 ? docDetails.selectedPlants[0] : (docDetails.plant || 'ALL')).toLowerCase();
  const cleanDate = (docDetails.date || '').split('T')[0];
  const parts = cleanDate.split('-');
  const dateStr = parts.length === 3 ? `${parts[2]}${parts[1]}${parts[0].slice(-2)}` : format(new Date(), 'ddMMyy');
  const fileName = `hm${plantCode}-${dateStr}.xlsx`;
  
  writeSapWorkbook(wb2, fileName);
  return wb2;
}

/**
 * Export SAP accumulated: 1 row per equipment, total summed hours from day 1 up to selected date.
 */
export function exportAccumulatedToSAP(headers, originalData, equipments, dailyLogsMap, docDetails, masterMapParam) {
  const masterMap = masterMapParam || docDetails?.masterMap || null;
  const safeHeaders = (Array.isArray(headers) && headers.length > 0) ? headers : DEFAULT_SAP_HEADERS;
  const cleanHeaders = safeHeaders.map(h => typeof h === 'string' ? h.replace(/\r/g, '') : h);
  const wsData = [cleanHeaders];
  const safeOriginalData = Array.isArray(originalData) ? originalData : [];

  const startDate = docDetails.startDate || docDetails.date;
  const endDate = docDetails.endDate || docDetails.date;
  const accDurations = {};
  const eqNotes = {};
  const loggedEquipmentsMap = {};

  const { eqToParentEqNum } = buildParentChildMaps(equipments);

  // STEP 1: Aggregate HM per parent eq num across the date range
  const parentHmMap = {}; // { [parentEqNum]: totalHours }
  Object.entries(dailyLogsMap || {}).forEach(([dateStr, logs]) => {
    if (dateStr < startDate || dateStr > endDate) return;
    (logs || []).forEach(log => {
      const logEqNum = String(log.indukEqNum || log.induk_eq_num || '').trim();
      if (!logEqNum) return;
      if (docDetails.selectedEqs && docDetails.selectedEqs.length > 0 && !docDetails.selectedEqs.includes(logEqNum)) return;
      if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
        const logPlant = String(log.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
        const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
        if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
      }
      const pEqNum = eqToParentEqNum[logEqNum] || logEqNum;
      const durationHours = (log.durationMinutes || 0) / 60;
      parentHmMap[pEqNum] = (parentHmMap[pEqNum] || 0) + durationHours;
      loggedEquipmentsMap[pEqNum] = log;
    });
  });

  // STEP 2: Resolve HM per template row: parent and all sub-equipments get parentHmMap[pEqNum]
  (equipments || []).forEach(eq => {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    if (!eqKey) return;
    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    accDurations[eqKey] = parentHmMap[pEqNum] || 0;
  });

  const dateParts = endDate.split('-');
  const sapDate = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : endDate;
  const sapTime = formatSapTime(docDetails.time);

  const dateIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Date') || h.toLowerCase().includes('date')));
  const timeIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Time') || h.toLowerCase().includes('time')));
  const readingIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Counter Reading') || h.toLowerCase().includes('reading')));
  const readByIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Read By') || h.toLowerCase().includes('read by')));
  const measuringPtIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measuring point') || h.toLowerCase().includes('meas. point') || h.toLowerCase().includes('measuring pt')));
  const diffIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.startsWith('Difference') || h.includes('(1 char)')));
  let shortTextIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.toLowerCase().includes('short text'));
  if (shortTextIdx === -1) shortTextIdx = 10;

  // STEP 1.5: Build Parent & Sub Measuring Point Map
  const parentMpMap = {};
  (equipments || []).forEach(eq => {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    if (!eqKey) return;
    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    const rowIdx = eq.rowIndex;

    let mp = '';
    if (masterMap && (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint)) {
      mp = masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint;
    } else if (rowIdx !== undefined && safeOriginalData[rowIdx] && measuringPtIdx !== -1) {
      mp = String(safeOriginalData[rowIdx][measuringPtIdx] || '').trim();
    } else if (eq.measuringPoint || eq.measuring_point) {
      mp = String(eq.measuringPoint || eq.measuring_point).trim();
    }

    if (mp) {
      if (!parentMpMap[pEqNum] || eqKey === pEqNum) {
        parentMpMap[pEqNum] = mp;
      }
      if (!parentMpMap[eqKey]) {
        parentMpMap[eqKey] = mp;
      }
    }
  });

  const processedRowIndices = new Set();
  const exportedEqKeys = new Set();
  const eqColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Equipment Number') || h.toLowerCase().includes('equipment')));
  const descColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Equipment Description') || h.toLowerCase().includes('description')));

  (equipments || []).forEach((eq) => {
    const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
    if (!eqKey) return;
    const eqKeyNorm = eqKey.replace(/^0+/, '');
    if (EXCLUDED_SAP_EQS.has(eqKey) || EXCLUDED_SAP_EQS.has(eqKeyNorm)) return;

    // DEFENSE-IN-DEPTH: Ensure equipment strictly belongs to selected export plants
    if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
      const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
      const eqPlant = getEquipmentPlant(eq, masterMap, '');
      if (!eqPlant || !selPlants.includes(eqPlant)) return;
    }

    const rowIdx = eq.rowIndex;
    if (rowIdx !== undefined && safeOriginalData[rowIdx] && processedRowIndices.has(rowIdx)) return;
    if (rowIdx !== undefined && safeOriginalData[rowIdx]) processedRowIndices.add(rowIdx);
    if (exportedEqKeys.has(eqKey)) return;
    exportedEqKeys.add(eqKey);

    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    const total = accDurations[eqKey] || 0;

    let rowData;
    if (rowIdx !== undefined && safeOriginalData[rowIdx]) {
      rowData = [...safeOriginalData[rowIdx]];
    } else {
      rowData = new Array(cleanHeaders.length).fill('');
      if (eqColIdx !== -1) rowData[eqColIdx] = eqKey;
      if (descColIdx !== -1) rowData[descColIdx] = eq.description || eq.induk || eqKey;
    }

    const maxColIdx = Math.max(dateIdx, timeIdx, readingIdx, readByIdx, shortTextIdx, measuringPtIdx, diffIdx, eqColIdx, descColIdx);
    while (rowData.length <= maxColIdx) rowData.push('');

    let readingStr = total.toString();
    if (!Number.isInteger(total)) readingStr = total.toFixed(2);
    readingStr = readingStr.replace('.', ',');

    if (eqColIdx !== -1 && !rowData[eqColIdx]) rowData[eqColIdx] = eqKey;
    if (descColIdx !== -1 && !rowData[descColIdx]) rowData[descColIdx] = eq.description || eq.induk || eqKey;
    if (dateIdx !== -1) rowData[dateIdx] = sapDate;
    if (timeIdx !== -1) rowData[timeIdx] = sapTime;
    if (readingIdx !== -1) rowData[readingIdx] = readingStr;
    const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
    if (readByIdx !== -1) rowData[readByIdx] = readByVal;
    if (diffIdx !== -1) rowData[diffIdx] = 'x';

    // Ensure measuring point column is 100% fully populated for all parent & sub-equipments
    if (measuringPtIdx !== -1) {
      const origMp = (rowIdx !== undefined && safeOriginalData[rowIdx]) ? String(safeOriginalData[rowIdx][measuringPtIdx] || '').trim() : '';
      const masterMp = masterMap ? (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint) : '';
      const finalMp = masterMp || origMp || parentMpMap[eqKey] || parentMpMap[pEqNum] || eq.measuringPoint || '';
      rowData[measuringPtIdx] = finalMp;
    }

    const plantCodeStr = getEquipmentPlant(eq, masterMap, docDetails.selectedPlants?.[0] || docDetails.plant || null); // FIX #4: Jangan hardcode '5F01' [2026-11-06]
    let note = `HM Mesin ${plantCodeStr || 'R5'} tgl ${sapDate}`; // FIX #4: null-safe
    if (note.length > 30) note = note.substring(0, 30);
    if (shortTextIdx !== -1) rowData[shortTextIdx] = note;
    for (let c = 0; c < rowData.length; c++) {
      if (typeof rowData[c] === 'string' && rowData[c].toLowerCase().includes('import gsheet')) {
        rowData[c] = note;
      }
    }

    wsData.push(rowData);
  });

  // FALLBACK: Include logged equipments missing from originalData template
  Object.keys(loggedEquipmentsMap).forEach(eqKey => {
    if (exportedEqKeys.has(eqKey)) return;
    const eqKeyNorm = eqKey.replace(/^0+/, '');
    if (EXCLUDED_SAP_EQS.has(eqKey) || EXCLUDED_SAP_EQS.has(eqKeyNorm)) return;

    const log = loggedEquipmentsMap[eqKey];
    if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
      const logPlant = String(log?.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
      const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
      if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
    }

    exportedEqKeys.add(eqKey);

    const total = accDurations[eqKey] || 0;
    const logHasNotes = log && (log.notes || log.catatan);
    if (total <= 0 && !logHasNotes) return;

    const pEqNum = eqToParentEqNum[eqKey] || eqKey;
    const newRow = new Array(cleanHeaders.length).fill('');

    const eqColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Number'));
    const descColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Description'));

    if (eqColIdx !== -1) newRow[eqColIdx] = eqKey;
    if (descColIdx !== -1) newRow[descColIdx] = log.indukDesc || log.induk_desc || eqKey;
    if (dateIdx !== -1) newRow[dateIdx] = sapDate;
    if (timeIdx !== -1) newRow[timeIdx] = sapTime;

    let readingStr = total.toString();
    if (!Number.isInteger(total)) readingStr = total.toFixed(2);
    readingStr = readingStr.replace('.', ',');
    if (readingIdx !== -1) newRow[readingIdx] = readingStr;

    const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
    if (readByIdx !== -1) newRow[readByIdx] = readByVal;
    if (diffIdx !== -1) newRow[diffIdx] = 'x';

    if (measuringPtIdx !== -1) {
      const masterMp = masterMap ? (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint) : '';
      const finalMp = masterMp || parentMpMap[eqKey] || parentMpMap[pEqNum] || log.measuringPoint || log.measuring_point || '';
      newRow[measuringPtIdx] = finalMp;
    }

    const plantCodeStr = getEquipmentPlant(log, masterMap, docDetails.selectedPlants?.[0] || docDetails.plant || null); // FIX #4: Jangan hardcode '5F01' [2026-11-06]
    const userNotes = (log?.notes || log?.catatan || '').trim();
    let note = userNotes ? userNotes : `HM Mesin ${plantCodeStr || 'R5'} tgl ${sapDate}`; // FIX #4: null-safe
    if (note.length > 30) note = note.substring(0, 30);
    if (shortTextIdx !== -1) newRow[shortTextIdx] = note;

    wsData.push(newRow);
  });

  // Renumber No. Urut
  for (let i = 1; i < wsData.length; i++) {
    if (wsData[i] && wsData[i].length > 0) wsData[i][0] = i;
  }
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  forceSapTextColumns(ws, cleanHeaders);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

  const plantCode = (docDetails.selectedPlants && docDetails.selectedPlants.length === 1 ? docDetails.selectedPlants[0] : (docDetails.plant || 'ALL')).toLowerCase();
  const cleanStart = (startDate || '').split('T')[0].split('-');
  const cleanEnd = (endDate || '').split('T')[0].split('-');
  const dateStrStart = cleanStart.length === 3 ? `${cleanStart[2]}${cleanStart[1]}${cleanStart[0].slice(-2)}` : format(new Date(startDate), 'ddMMyy');
  const dateStrEnd = cleanEnd.length === 3 ? `${cleanEnd[2]}${cleanEnd[1]}${cleanEnd[0].slice(-2)}` : format(new Date(endDate), 'ddMMyy');
  const fileName = `hm${plantCode}-akum_${dateStrStart}-${dateStrEnd}.xlsx`;
  writeSapWorkbook(wb, fileName);
  return wb;
}

/**
 * Export SAP per-date up to the selected date (one row per date per equipment, not summed).
 */
export function exportCumulativeToSAP(headers, originalData, equipments, dailyLogsMap, docDetails, masterMapParam) {
  const masterMap = masterMapParam || docDetails?.masterMap || null;
  const safeHeaders = (Array.isArray(headers) && headers.length > 0) ? headers : DEFAULT_SAP_HEADERS;
  // Strip \r from headers to prevent double \r\r\n corruption
  const cleanHeaders = safeHeaders.map(h => typeof h === 'string' ? h.replace(/\r/g, '') : h);
  const wsData = [cleanHeaders];
  const safeOriginalData = Array.isArray(originalData) ? originalData : [];

  const startDate = docDetails.startDate || docDetails.date;
  const endDate = docDetails.endDate || docDetails.date; // format 'yyyy-MM-dd'
  const sapTime = formatSapTime(docDetails.time);

  const dateIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Date') || h.toLowerCase().includes('date')));
  const timeIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measurement Time') || h.toLowerCase().includes('time')));
  const readingIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Counter Reading') || h.toLowerCase().includes('reading')));
  const readByIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Read By') || h.toLowerCase().includes('read by')));
  const measuringPtIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Measuring point') || h.toLowerCase().includes('meas. point') || h.toLowerCase().includes('measuring pt')));
  const diffIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.startsWith('Difference') || h.includes('(1 char)')));
  let shortTextIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.toLowerCase().includes('short text'));
  if (shortTextIdx === -1) shortTextIdx = 10;

  const eqColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Equipment Number') || h.toLowerCase().includes('equipment')));
  const descColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && (h.includes('Equipment Description') || h.toLowerCase().includes('description')));

  // Iterate each date in sorted order, up to and including selected date
  const dates = (startDate === endDate) ? [endDate] : Object.keys(dailyLogsMap || {}).sort();

  dates.forEach(dateStr => {
    if (dateStr < startDate || dateStr > endDate) return; // only within range

    const logsForDate = (dailyLogsMap && dailyLogsMap[dateStr]) || [];

    const dailyDurations = {};
    const loggedEquipmentsMap = {};

    const { eqToParentEqNum } = buildParentChildMaps(equipments);

    // STEP 1: Aggregate HM for this date to Parent EqNum
    const parentHmMap = {};
    logsForDate.forEach(log => {
      const logEqNum = String(log.indukEqNum || log.induk_eq_num || '').trim();
      if (!logEqNum) return;
      if (docDetails.selectedEqs && docDetails.selectedEqs.length > 0 && !docDetails.selectedEqs.includes(logEqNum)) return;
      if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
        const logPlant = String(log.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
        const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
        if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
      }
      const pEqNum = eqToParentEqNum[logEqNum] || logEqNum;
      const durationHours = (log.durationMinutes || 0) / 60;
      parentHmMap[pEqNum] = (parentHmMap[pEqNum] || 0) + durationHours;
      loggedEquipmentsMap[pEqNum] = log;
    });

    // STEP 2: Resolve HM per template row for this date
    (equipments || []).forEach(eq => {
      const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
      if (!eqKey) return;
      const pEqNum = eqToParentEqNum[eqKey] || eqKey;
      dailyDurations[eqKey] = parentHmMap[pEqNum] || 0;
    });

    const dateParts = dateStr.split('-');
    const sapDate = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : dateStr;

    const processedRowIndices = new Set();
    const exportedEqKeys = new Set();

    // STEP 1.5: Build Parent & Sub Measuring Point Map
    const parentMpMap = {};
    (equipments || []).forEach(eq => {
      const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
      if (!eqKey) return;
      const pEqNum = eqToParentEqNum[eqKey] || eqKey;
      const rowIdx = eq.rowIndex;

      let mp = '';
      if (masterMap && (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint)) {
        mp = masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint;
      } else if (rowIdx !== undefined && safeOriginalData[rowIdx] && measuringPtIdx !== -1) {
        mp = String(safeOriginalData[rowIdx][measuringPtIdx] || '').trim();
      } else if (eq.measuringPoint || eq.measuring_point) {
        mp = String(eq.measuringPoint || eq.measuring_point).trim();
      }

      if (mp) {
        if (!parentMpMap[pEqNum] || eqKey === pEqNum) {
          parentMpMap[pEqNum] = mp;
        }
        if (!parentMpMap[eqKey]) {
          parentMpMap[eqKey] = mp;
        }
      }
    });

    (equipments || []).forEach((eq) => {
      const eqKey = String(eq.eqNum || eq.eq_num || '').trim();
      if (!eqKey) return;
      const eqKeyNorm = eqKey.replace(/^0+/, '');
      if (EXCLUDED_SAP_EQS.has(eqKey) || EXCLUDED_SAP_EQS.has(eqKeyNorm)) return;

    // DEFENSE-IN-DEPTH: Ensure equipment strictly belongs to selected export plants
    if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
      const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
      const eqPlant = getEquipmentPlant(eq, masterMap, '');
      if (!eqPlant || !selPlants.includes(eqPlant)) return;
    }

      const rowIdx = eq.rowIndex;
      if (rowIdx !== undefined && safeOriginalData[rowIdx] && processedRowIndices.has(rowIdx)) return;
      if (rowIdx !== undefined && safeOriginalData[rowIdx]) processedRowIndices.add(rowIdx);
      if (exportedEqKeys.has(eqKey)) return;
      exportedEqKeys.add(eqKey);

      const pEqNum = eqToParentEqNum[eqKey] || eqKey;
      const duration = dailyDurations[eqKey] || 0;

      let rowData;
      if (rowIdx !== undefined && safeOriginalData[rowIdx]) {
        rowData = [...safeOriginalData[rowIdx]];
      } else {
        rowData = new Array(cleanHeaders.length).fill('');
        if (eqColIdx !== -1) rowData[eqColIdx] = eqKey;
        if (descColIdx !== -1) rowData[descColIdx] = eq.description || eq.induk || eqKey;
      }

      const maxColIdx = Math.max(dateIdx, timeIdx, readingIdx, readByIdx, shortTextIdx, measuringPtIdx, diffIdx, eqColIdx, descColIdx);
      while (rowData.length <= maxColIdx) rowData.push('');

      let readingStr = duration.toString();
      if (!Number.isInteger(duration)) readingStr = duration.toFixed(2);
      readingStr = readingStr.replace('.', ',');

      if (eqColIdx !== -1 && !rowData[eqColIdx]) rowData[eqColIdx] = eqKey;
      if (descColIdx !== -1 && !rowData[descColIdx]) rowData[descColIdx] = eq.description || eq.induk || eqKey;
      if (dateIdx !== -1) rowData[dateIdx] = sapDate;
      if (timeIdx !== -1) rowData[timeIdx] = sapTime;
      if (readingIdx !== -1) rowData[readingIdx] = readingStr;
      const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
      if (readByIdx !== -1) rowData[readByIdx] = readByVal;
    if (diffIdx !== -1) rowData[diffIdx] = 'x';
      
      // Ensure measuring point column is 100% fully populated for all parent & sub-equipments
      if (measuringPtIdx !== -1) {
        const origMp = (rowIdx !== undefined && safeOriginalData[rowIdx]) ? String(safeOriginalData[rowIdx][measuringPtIdx] || '').trim() : '';
        const masterMp = masterMap ? (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint) : '';
        const finalMp = masterMp || origMp || parentMpMap[eqKey] || parentMpMap[pEqNum] || eq.measuringPoint || '';
        rowData[measuringPtIdx] = finalMp;
      }

      const plantCodeStr = getEquipmentPlant(eq, masterMap, docDetails.selectedPlants?.[0] || docDetails.plant || null); // FIX #4: Jangan hardcode '5F01' [2026-11-06]
      const note = `HM Mesin ${plantCodeStr || 'R5'} tgl ${sapDate}`; // FIX #4: null-safe plant code
      if (shortTextIdx !== -1) rowData[shortTextIdx] = note;
      for (let c = 0; c < rowData.length; c++) {
        if (typeof rowData[c] === 'string' && (rowData[c].toLowerCase().includes('import') || rowData[c].toLowerCase().includes('ik17') || rowData[c].toLowerCase().includes('ib sd'))) {
          rowData[c] = note;
        }
      }

      wsData.push(rowData);
    });

    // FALLBACK: Include logged equipments missing from template originalData
    Object.keys(loggedEquipmentsMap).forEach(eqKey => {
      if (exportedEqKeys.has(eqKey)) return;
      const eqKeyNorm = eqKey.replace(/^0+/, '');
      if (EXCLUDED_SAP_EQS.has(eqKey) || EXCLUDED_SAP_EQS.has(eqKeyNorm)) return;

      const log = loggedEquipmentsMap[eqKey];
      if (docDetails.selectedPlants && docDetails.selectedPlants.length > 0) {
        const logPlant = String(log?.plant || getEquipmentPlant(log, masterMap, '') || '').trim().toUpperCase();
        const selPlants = docDetails.selectedPlants.map(p => String(p).trim().toUpperCase());
        if (!logPlant || !selPlants.includes(logPlant)) return; // STRICT plant isolation
      }

      exportedEqKeys.add(eqKey);

      const duration = dailyDurations[eqKey] || 0;
      if (duration <= 0) return;

      const pEqNum = eqToParentEqNum[eqKey] || eqKey;
      const newRow = new Array(cleanHeaders.length).fill('');

      const eqColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Number'));
      const descColIdx = cleanHeaders.findIndex(h => typeof h === 'string' && h.includes('Equipment Description'));

      if (eqColIdx !== -1) newRow[eqColIdx] = eqKey;
      if (descColIdx !== -1) newRow[descColIdx] = log.indukDesc || log.induk_desc || eqKey;
      if (dateIdx !== -1) newRow[dateIdx] = sapDate;
      if (timeIdx !== -1) newRow[timeIdx] = sapTime;

      let readingStr = duration.toString();
      if (!Number.isInteger(duration)) readingStr = duration.toFixed(2);
      readingStr = readingStr.replace('.', ',');
      if (readingIdx !== -1) newRow[readingIdx] = readingStr;

      const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
      if (readByIdx !== -1) newRow[readByIdx] = readByVal;
    if (diffIdx !== -1) newRow[diffIdx] = 'x';

      if (measuringPtIdx !== -1) {
        const masterMp = masterMap ? (masterMap.get(eqKey)?.measuringPoint || masterMap.get(eqKey.replace(/^0+/, ''))?.measuringPoint) : '';
        const finalMp = masterMp || parentMpMap[eqKey] || parentMpMap[pEqNum] || log.measuringPoint || log.measuring_point || '';
        newRow[measuringPtIdx] = finalMp;
      }

      const plantCodeStr = getEquipmentPlant(log, masterMap, docDetails.selectedPlants?.[0] || docDetails.plant || null); // FIX #4: Jangan hardcode '5F01' [2026-11-06]
      let note = `HM Mesin ${plantCodeStr || 'R5'} tgl ${sapDate}`; // FIX #4: null-safe
      if (note.length > 30) note = note.substring(0, 30);
      if (shortTextIdx !== -1) newRow[shortTextIdx] = note;

      wsData.push(newRow);
    });
  });

  // Renumber No. Urut
  for (let i = 1; i < wsData.length; i++) {
    if (wsData[i] && wsData[i].length > 0) wsData[i][0] = i;
  }
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  forceSapTextColumns(ws, cleanHeaders);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');

  const plantCode = (docDetails.selectedPlants && docDetails.selectedPlants.length === 1 ? docDetails.selectedPlants[0] : (docDetails.plant || 'ALL')).toLowerCase();
  const cleanStart = (startDate || '').split('T')[0].split('-');
  const cleanEnd = (endDate || '').split('T')[0].split('-');
  const dateStrStart = cleanStart.length === 3 ? `${cleanStart[2]}${cleanStart[1]}${cleanStart[0].slice(-2)}` : format(new Date(startDate), 'ddMMyy');
  const dateStrEnd = cleanEnd.length === 3 ? `${cleanEnd[2]}${cleanEnd[1]}${cleanEnd[0].slice(-2)}` : format(new Date(endDate), 'ddMMyy');
  const fileName = `hm${plantCode}-kumulatif_${dateStrStart}-${dateStrEnd}.xlsx`;
  writeSapWorkbook(wb, fileName);
  return wb;
}

export function exportMonthlyToSAP(headers, originalData, equipments, logsMap, docDetails, masterMapParam) {
  const masterMap = masterMapParam || docDetails?.masterMap || null;
  // Strip \r from headers to prevent double \r\r\n corruption
  const cleanHeaders = headers.map(h => typeof h === 'string' ? h.replace(/\r/g, '') : h);
  const wsData = [cleanHeaders];
  
  const dateIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Measurement Date'));
  const timeIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Measurement Time'));
  const readingIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Counter Reading'));
  const readByIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Read By'));
  const shortTextIdx = headers.findIndex(h => typeof h === 'string' && h.includes('Short Text'));

  const dates = Object.keys(logsMap).sort();

  dates.forEach(dateStr => {
    const todaysLogs = logsMap[dateStr];
    if (!todaysLogs || todaysLogs.length === 0) return;

    const dailyDurations = {};
    const eqNotes = {}; 
    
    todaysLogs.forEach(log => {
      const durationHours = log.durationMinutes / 60;
      const actualPlant = log.plant || equipments.find(e => e.eqNum === log.indukEqNum)?.plant;
      
      equipments.forEach(eq => {
        if (eq.eqNum === log.indukEqNum || (eq.induk === log.indukDesc && eq.plant === actualPlant)) {
          dailyDurations[eq.eqNum] = (dailyDurations[eq.eqNum] || 0) + durationHours;
          if (log.notes) {
            eqNotes[eq.eqNum] = log.notes;
          }
        }
      });
    });

    const dateParts = dateStr.split('-');
    const sapDate = dateParts.length === 3 ? `${dateParts[2]}.${dateParts[1]}.${dateParts[0]}` : dateStr;
    const sapTime = formatSapTime(docDetails.time);

    equipments.forEach(eq => {
      const rowIdx = eq.rowIndex;
      const duration = dailyDurations[eq.eqNum] || 0;
      
      if ((eq.eqNum in dailyDurations) && originalData[rowIdx]) {
        const rowData = [...originalData[rowIdx]]; 
        
        const maxColIdx = Math.max(dateIdx, timeIdx, readingIdx, readByIdx, shortTextIdx);
        while (rowData.length <= maxColIdx) {
          rowData.push("");
        }
        
        if (dateIdx !== -1) rowData[dateIdx] = sapDate;
        if (timeIdx !== -1) rowData[timeIdx] = sapTime;
        if (readingIdx !== -1) rowData[readingIdx] = String(duration).replace('.', ',');
        const readByVal = (docDetails.readBy && docDetails.readBy.trim() ? docDetails.readBy.trim() : 'ADMIN').substring(0, 12);
        if (readByIdx !== -1) rowData[readByIdx] = readByVal;
        
        if (shortTextIdx !== -1) {
          const plantStr = eq.plant ? ` ${eq.plant}` : '';
          let note = `HM Mesin${plantStr} tgl ${sapDate}`;
          if (note.length > 30) note = note.substring(0, 30);
          rowData[shortTextIdx] = note;
        }
        
        wsData.push(rowData);
      }
    });
  });

  // Renumber 'No. Urut' column (always column 0) starting from 1
  for (let i = 1; i < wsData.length; i++) {
    if (wsData[i] && wsData[i].length > 0) wsData[i][0] = i;
  }

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  forceSapTextColumns(ws, cleanHeaders);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  
  const plantCode = (docDetails.plant || 'ALL').toLowerCase();
  const timeStr = formatSapTime(docDetails.time).replace(/:/g, '');
  const dateStrStart = docDetails.startDate ? format(new Date(docDetails.startDate), 'ddMMyy') : 'start';
  const dateStrEnd = docDetails.endDate ? format(new Date(docDetails.endDate), 'ddMMyy') : 'end';
  const fileName = `hm${plantCode}-perhari_${dateStrStart}-${dateStrEnd}_${timeStr}.xlsx`;
  
  writeSapWorkbook(wb, fileName);
  return wb;
}

/**
 * Parse Hierarchy Reference Excel (data mesin pabrik.xlsx or hasil_grouping_mesin_cleaned.xlsx)
 */
export async function parseHierarchyReference(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        
        const jsonObjects = XLSX.utils.sheet_to_json(firstSheet);
        const mapping = {}; // child -> { induk, sInduk, type }
        const order = [];

        if (jsonObjects.length > 0 && jsonObjects[0]['Alat Induk'] && jsonObjects[0]['Nama Alat']) {
          // Explicit 3-level mapping format found!
          jsonObjects.forEach(row => {
            const induk = String(row['Alat Induk'] || '').trim();
            const sInduk = String(row['Sub Induk'] || '').trim();
            const child = String(row['Nama Alat'] || '').trim();
            const type = String(row['Kategori (Induk/S-Induk/Sub)'] || '').trim();
            
            if (induk && child) {
              mapping[child] = {
                induk: induk,
                sInduk: sInduk === 'nan' || sInduk === 'undefined' || !sInduk ? null : sInduk,
                type: type
              };
              if (!order.includes(induk)) {
                order.push(induk);
              }
            }
          });
          resolve({ mapping, order });
          return;
        }

        // Fallback to old heuristic logic (single column list) - keeping this for backward compatibility
        const jsonData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
        let currentHeader = null;
        let startIdx = 0;
        if (jsonData[0] && typeof jsonData[0][0] === 'string' && jsonData[0][0].includes('Equipment Description')) {
           startIdx = 1;
        }

        for (let i = startIdx; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || row.length === 0 || !row[0]) continue;
          
          const eqName = String(row[0]).trim();
          
          let nextEqName = null;
          for (let j = i + 1; j < jsonData.length; j++) {
            if (jsonData[j] && jsonData[j].length > 0 && jsonData[j][0]) {
              nextEqName = String(jsonData[j][0]).trim();
              break;
            }
          }
          
          if (nextEqName && nextEqName.includes(eqName)) {
            currentHeader = eqName;
            mapping[eqName] = { induk: currentHeader, sInduk: null, type: 'Induk' };
            if (!order.includes(currentHeader)) order.push(currentHeader);
          } else {
            if (currentHeader && eqName.includes(currentHeader)) {
              mapping[eqName] = { induk: currentHeader, sInduk: null, type: 'Sub' };
            } else {
              currentHeader = eqName;
              mapping[eqName] = { induk: currentHeader, sInduk: null, type: 'Induk' };
              if (!order.includes(currentHeader)) order.push(currentHeader);
            }
          }
        }
        
        resolve({ mapping, order });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}
