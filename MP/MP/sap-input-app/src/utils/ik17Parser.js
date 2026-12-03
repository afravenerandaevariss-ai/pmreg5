import * as XLSX from 'xlsx';

/**
 * Parse raw Excel numeric values as well as Indonesian/European ("55.578,00")
 * and US ("55,578.00") formatted numeric strings.
 */
export function parseSapNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (value === null || value === undefined) return 0;

  let s = String(value).trim();
  if (!s) return 0;

  // Remove spaces and unit suffixes if accidentally concatenated
  s = s.replace(/\s+/g, '').replace(/[^0-9.,-]/g, '');
  if (!s || s === '-') return 0;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  if (hasComma && hasDot) {
    // Whichever separator appears last is the decimal separator
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaCount = (s.match(/,/g) || []).length;
    if (commaCount > 1) {
      s = s.replace(/,/g, '');
    } else {
      const afterComma = s.split(',')[1] || '';
      // Treat single comma with 1-2 decimal digits (or 0,00) as decimal comma
      s = afterComma.length === 3 && !s.startsWith('0,') ? s.replace(',', '') : s.replace(',', '.');
    }
  } else if (hasDot) {
    const dotCount = (s.match(/\./g) || []).length;
    if (dotCount > 1 || /^-?\d{1,3}(\.\d{3})+$/.test(s)) {
      // Indonesian thousands separator without decimal part (e.g. "55.578")
      s = s.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(s);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Parse Excel serial dates, JS Date instances, DD/MM/YYYY, DD.MM.YYYY,
 * DD-MM-YYYY, and YYYY-MM-DD into ISO 'YYYY-MM-DD'.
 */
export function parseSapDate(value) {
  if (value === null || value === undefined || value === '') return '';

  if (typeof value === 'number' && Number.isFinite(value) && value > 20000 && value < 80000) {
    // Excel epoch starts 1899-12-30 (accounts for Excel's 1900 leap-year bug for serial > 59)
    const days = Math.floor(value);
    const utc = new Date(Date.UTC(1899, 11, 30) + days * 86400000);
    if (!Number.isNaN(utc.getTime())) {
      const y = utc.getUTCFullYear();
      const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
      const d = String(utc.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const s = String(value).trim();
  if (!s) return '';

  // ISO YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD.MM.YYYY or DD-MM-YYYY (4-digit year)
  const dmy4 = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (dmy4) {
    const p1 = parseInt(dmy4[1], 10);
    const p2 = parseInt(dmy4[2], 10);
    // Standard SAP IK17 Indonesian date is DD/MM/YYYY; swap only if p2 > 12
    const day = p2 > 12 ? p2 : p1;
    const month = p2 > 12 ? p1 : p2;
    return `${dmy4[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // 2-digit year fallback (DD/MM/YY or MM/DD/YY)
  const dmy2 = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2})$/);
  if (dmy2) {
    const p1 = parseInt(dmy2[1], 10);
    const p2 = parseInt(dmy2[2], 10);
    const year = `20${dmy2[3]}`;
    const day = p2 > 12 ? p2 : p1;
    const month = p2 > 12 ? p1 : p2;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  return '';
}

/**
 * Parse SAP Time strings ('08:12:21', '08:12') or Excel fractional day numbers into 'HH:MM:SS'.
 */
export function parseSapTime(value) {
  if (value === null || value === undefined || value === '') return '00:00:00';

  if (typeof value === 'number' && Number.isFinite(value)) {
    const fraction = value % 1;
    const totalSeconds = Math.round(fraction * 86400);
    const h = Math.floor(totalSeconds / 3600) % 24;
    const m = Math.floor((totalSeconds % 3600) / 60);
    const sec = totalSeconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  const s = String(value).trim();
  const match = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}:${(match[3] || '00').padStart(2, '0')}`;
  }
  return '00:00:00';
}

export function extractPlantFromText(text) {
  if (!text) return '';
  const m = String(text).toUpperCase().match(/\b(5[A-Z]\d{2})\b/);
  return m ? m[1] : '';
}

export function normalizeEqNum(eq) {
  return String(eq ?? '').trim();
}

export function makeIK17DedupKey(row) {
  const doc = String(row.doc || '').trim();
  if (doc) return `doc:${doc}`;
  return `edt:${row.eq}|${row.date}|${row.time}`;
}

function findColumnIndex(headers, candidates, fallbackIdx) {
  const normalized = headers.map((h) => String(h || '').toLowerCase().trim());
  for (const cand of candidates) {
    const exact = normalized.indexOf(cand);
    if (exact !== -1) return exact;
  }
  for (const cand of candidates) {
    const partial = normalized.findIndex((h) => h.includes(cand));
    if (partial !== -1) return partial;
  }
  return fallbackIdx;
}

/**
 * Parse an SAP IK17 .xlsx ArrayBuffer into monthly grouped, deduplicated rows.
 */
export function parseIK17Workbook(arrayBuffer) {
  const data = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
  const workbook = XLSX.read(data, { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' });

  if (!rows || rows.length < 2) {
    throw new Error('File Excel IK17 kosong atau tidak memiliki baris data.');
  }

  // Locate header row within first 5 rows
  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(5, rows.length); r++) {
    const joined = rows[r].map((c) => String(c || '').toLowerCase()).join('|');
    if (joined.includes('equipment') || joined.includes('measdocument') || joined.includes('totctrrdg')) {
      headerRowIdx = r;
      break;
    }
  }

  const headers = rows[headerRowIdx];
  const col = {
    createdBy: findColumnIndex(headers, ['created by'], 0),
    measDoc: findColumnIndex(headers, ['measdocument', 'meas document', 'document'], 1),
    measPoint: findColumnIndex(headers, ['measuring point', 'meas point'], 2),
    date: findColumnIndex(headers, ['date'], 3),
    time: findColumnIndex(headers, ['time'], 4),
    eq: findColumnIndex(headers, ['equipment'], 5),
    desc: findColumnIndex(headers, ['description'], 6),
    diff: findColumnIndex(headers, ['difference'], 7),
    charUnit: findColumnIndex(headers, ['charactunit'], 8),
    totCtr: findColumnIndex(headers, ['meas/totctrrdg', 'totctrrdg', 'total counter'], 9),
    docUnit: findColumnIndex(headers, ['docmeasunit'], 10),
    text: findColumnIndex(headers, ['text'], 11),
  };

  const rowsByMonth = new Map();
  let totalParsedRows = 0;
  let skippedNonHmRows = 0;
  let skippedInvalidRows = 0;
  let minDate = '';
  let maxDate = '';
  const eqSet = new Set();

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length === 0) continue;

    const eq = normalizeEqNum(r[col.eq]);
    const dateStr = parseSapDate(r[col.date]);
    if (!eq || !dateStr) {
      skippedInvalidRows++;
      continue;
    }

    const docUnit = String(r[col.docUnit] || r[col.charUnit] || '').trim().toUpperCase();
    if (docUnit && docUnit !== 'HM') {
      skippedNonHmRows++;
      continue;
    }

    const timeStr = parseSapTime(r[col.time]);
    const docStr = String(r[col.measDoc] || '').trim();
    const mpStr = String(r[col.measPoint] || '').trim();
    const cbStr = String(r[col.createdBy] || '').trim();
    const diffVal = parseSapNumber(r[col.diff]);
    const totVal = parseSapNumber(r[col.totCtr]);
    const textStr = String(r[col.text] || '').trim();
    const plantCode = extractPlantFromText(textStr);

    const yearMonth = dateStr.slice(0, 7);
    if (!rowsByMonth.has(yearMonth)) {
      rowsByMonth.set(yearMonth, new Map());
    }

    const entry = {
      doc: docStr,
      date: dateStr,
      time: timeStr,
      eq,
      diff: diffVal,
      tot: totVal,
      plant: plantCode,
      mp: mpStr,
      cb: cbStr,
      text: textStr,
    };

    const monthMap = rowsByMonth.get(yearMonth);
    monthMap.set(makeIK17DedupKey(entry), entry);

    totalParsedRows++;
    eqSet.add(eq);
    if (!minDate || dateStr < minDate) minDate = dateStr;
    if (!maxDate || dateStr > maxDate) maxDate = dateStr;
  }

  if (totalParsedRows === 0) {
    throw new Error('Tidak ditemukan baris pencatatan HM yang valid pada file IK17.');
  }

  const monthsDetected = Array.from(rowsByMonth.keys()).sort();
  const groupedByMonth = {};
  for (const ym of monthsDetected) {
    groupedByMonth[ym] = Array.from(rowsByMonth.get(ym).values());
  }

  return {
    rowsByMonth: groupedByMonth,
    monthsDetected,
    totalParsedRows,
    uniqueEquipmentsCount: eqSet.size,
    skippedNonHmRows,
    skippedInvalidRows,
    minDate,
    maxDate,
  };
}

/**
 * Compare two IK17 readings to determine which is newer (latest Date -> latest Time -> highest MeasDocument).
 */
export function isNewerReading(candidate, current) {
  if (!current) return true;
  if (candidate.date !== current.date) return candidate.date > current.date;
  if (candidate.time !== current.time) return candidate.time > current.time;
  const candDoc = parseInt(String(candidate.doc || '0').replace(/\D/g, ''), 10) || 0;
  const currDoc = parseInt(String(current.doc || '0').replace(/\D/g, ''), 10) || 0;
  return candDoc >= currDoc;
}

/**
 * Merge existing deduplicated rows for a single month with incoming rows,
 * returning deduplicated compact rows and per-equipment monthly summaries.
 */
export function mergeAndSummarizeMonthRows(existingCompactRows, incomingRows) {
  const dedupMap = new Map();
  let duplicateSkipped = 0;

  if (Array.isArray(existingCompactRows)) {
    for (const r of existingCompactRows) {
      // Support both tuple format [doc, date, time, eq, diff, tot, plant, mp, cb, text] and object format
      const obj = Array.isArray(r)
        ? { doc: r[0], date: r[1], time: r[2], eq: r[3], diff: Number(r[4]) || 0, tot: Number(r[5]) || 0, plant: r[6] || '', mp: r[7] || '', cb: r[8] || '', text: r[9] || '' }
        : r;
      if (obj && obj.eq && obj.date) {
        dedupMap.set(makeIK17DedupKey(obj), obj);
      }
    }
  }

  const existingCount = dedupMap.size;
  let newInserted = 0;

  for (const row of incomingRows || []) {
    const key = makeIK17DedupKey(row);
    if (dedupMap.has(key)) {
      duplicateSkipped++;
    } else {
      newInserted++;
    }
    // Update with incoming row if identical key (allows corrected readings on same MeasDocument)
    dedupMap.set(key, row);
  }

  const mergedObjects = Array.from(dedupMap.values());
  const byEq = new Map();

  for (const r of mergedObjects) {
    const prev = byEq.get(r.eq);
    if (!prev) {
      byEq.set(r.eq, {
        eq: r.eq,
        plant: r.plant || '',
        mp: r.mp || '',
        cb: r.cb || '',
        latestDate: r.date,
        latestTime: r.time,
        latestDoc: r.doc,
        totalHm: r.tot,
        monthDiffHm: r.diff,
        readingsCount: 1,
        lastText: r.text || '',
      });
    } else {
      prev.monthDiffHm = Math.round((prev.monthDiffHm + r.diff) * 100) / 100;
      prev.readingsCount += 1;
      if (!prev.plant && r.plant) prev.plant = r.plant;
      if (isNewerReading(r, { date: prev.latestDate, time: prev.latestTime, doc: prev.latestDoc })) {
        prev.latestDate = r.date;
        prev.latestTime = r.time;
        prev.latestDoc = r.doc;
        prev.totalHm = r.tot;
        if (r.text) prev.lastText = r.text;
        if (r.mp) prev.mp = r.mp;
        if (r.cb) prev.cb = r.cb;
      }
    }
  }

  // Compact 10-tuple preserves full SAP IK17 audit columns per row
  // [doc, date, time, eq, diff, tot, plant, mp, cb, text].
  const compactRows = mergedObjects.map((r) => [
    r.doc || '',
    r.date,
    r.time,
    r.eq,
    r.diff,
    r.tot,
    r.plant || '',
    r.mp || '',
    r.cb || '',
    r.text || '',
  ]);

  const summaries = Array.from(byEq.values()).sort((a, b) => a.eq.localeCompare(b.eq));

  return {
    compactRows,
    summaries,
    stats: {
      existingCount,
      newInserted,
      duplicateSkipped,
      totalRows: compactRows.length,
      eqCount: summaries.length,
    },
  };
}

/**
 * Given monthly summary lists up to targetYearMonth (sorted ascending by month),
 * resolve each equipment's latest cumulative HM up to targetYearMonth and monthly diff in targetYearMonth.
 */
export function buildCumulativeMonitoringDataset(monthlySummariesByYm, targetYearMonth) {
  const monthsAsc = Object.keys(monthlySummariesByYm || {})
    .filter((ym) => !targetYearMonth || ym <= targetYearMonth)
    .sort();

  const eqMap = new Map();

  for (const ym of monthsAsc) {
    const list = monthlySummariesByYm[ym] || [];
    for (const s of list) {
      const existing = eqMap.get(s.eq);
      const isTargetMonth = ym === targetYearMonth;
      if (!existing) {
        eqMap.set(s.eq, {
          ...s,
          sourceMonth: ym,
          monthDiffHm: isTargetMonth ? s.monthDiffHm : 0,
          readingsInTargetMonth: isTargetMonth ? s.readingsCount : 0,
        });
      } else {
        if (isTargetMonth) {
          existing.monthDiffHm = s.monthDiffHm;
          existing.readingsInTargetMonth = s.readingsCount;
        }
        if (
          isNewerReading(
            { date: s.latestDate, time: s.latestTime, doc: s.latestDoc },
            { date: existing.latestDate, time: existing.latestTime, doc: existing.latestDoc }
          )
        ) {
          existing.latestDate = s.latestDate;
          existing.latestTime = s.latestTime;
          existing.latestDoc = s.latestDoc;
          existing.totalHm = s.totalHm;
          existing.lastText = s.lastText || existing.lastText;
          existing.plant = s.plant || existing.plant;
          existing.mp = s.mp || existing.mp;
          existing.cb = s.cb || existing.cb;
          existing.sourceMonth = ym;
        }
      }
    }
  }

  return Array.from(eqMap.values());
}
