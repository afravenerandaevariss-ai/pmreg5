import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase } from '../lib/supabase';
import * as XLSX from 'xlsx';
import {
  cleanText,
  saveParsedExcelChunked,
  loadParsedExcelChunked,
} from '../utils/woStorage';
import { Search, Filter, FileSpreadsheet, RefreshCw, Layers, DollarSign, X, Info, AlertTriangle, CheckCircle, Printer, ChevronDown, ChevronUp, Copy, ArrowUpDown, Upload } from 'lucide-react';

export default function WorkOrderMonitoringView({ currentUser }) {
  const [data, setData] = useState([]);
  const [zvtabData, setZvtabData] = useState({});
  const [export046Data, setExport046Data] = useState({});
  const [datasetMeta, setDatasetMeta] = useState({ iw39: null, zvtab: null, '046exp': null });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadingLabel, setUploadingLabel] = useState('');
  const [error, setError] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Filters state
  const isAdmin = currentUser && (
    currentUser.role === 'Admin' || 
    currentUser.role === 'Regional' || 
    currentUser.role?.toUpperCase() === 'ADMIN' || 
    currentUser.role?.toUpperCase() === 'REGIONAL' || 
    currentUser.role?.toUpperCase() === 'DEV' ||
    ['1', '2', '3'].includes(String(currentUser.role_id))
  );

  const [selectedPlant, setSelectedPlant] = useState(
    !isAdmin && currentUser?.plant ? currentUser.plant : ''
  );
  
  useEffect(() => {
    if (!isAdmin && currentUser?.plant) {
      setSelectedPlant(currentUser.plant);
    }
  }, [isAdmin, currentUser]);

  const currentMonthNum = (new Date().getMonth() + 1).toString();
  const [selectedType, setSelectedType] = useState('');
  const [selectedStatus, setSelectedStatus] = useState(['REL']);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef(null);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthNum);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateSortOrder, setDateSortOrder] = useState(null); // 'asc' | 'desc' | null
  const [isHeaderExpanded, setIsHeaderExpanded] = useState(true);
  const isHeaderOpen = isHeaderExpanded || uploading || Boolean(uploadError) || Boolean(successMsg);

  const formatSavedAt = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Selected WO for Detail Modal
  const [selectedWoDetail, setSelectedWoDetail] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [iw39Settled, zvtabSettled, expSettled] = await Promise.allSettled([
        loadParsedExcelChunked(supabase, 'iw39'),
        loadParsedExcelChunked(supabase, 'zvtab'),
        loadParsedExcelChunked(supabase, '046exp'),
      ]);

      const warnings = [];

      if (iw39Settled.status === 'fulfilled') {
        const iw39Res = iw39Settled.value;
        setData(Array.isArray(iw39Res.data) ? iw39Res.data : []);
        setDatasetMeta(prev => ({ ...prev, iw39: iw39Res.meta }));
        if (iw39Res.warning) warnings.push(iw39Res.warning);
      } else {
        throw iw39Settled.reason;
      }

      if (zvtabSettled.status === 'fulfilled') {
        const zvtabRes = zvtabSettled.value;
        setZvtabData(zvtabRes.data && typeof zvtabRes.data === 'object' ? zvtabRes.data : {});
        setDatasetMeta(prev => ({ ...prev, zvtab: zvtabRes.meta }));
        if (zvtabRes.warning) warnings.push(zvtabRes.warning);
      } else {
        warnings.push(`ZVTAB gagal dimuat: ${zvtabSettled.reason?.message || 'error tidak diketahui'}`);
      }

      if (expSettled.status === 'fulfilled') {
        const expRes = expSettled.value;
        setExport046Data(expRes.data && typeof expRes.data === 'object' ? expRes.data : {});
        setDatasetMeta(prev => ({ ...prev, '046exp': expRes.meta }));
        if (expRes.warning) warnings.push(expRes.warning);
      } else {
        warnings.push(`046EXP gagal dimuat: ${expSettled.reason?.message || 'error tidak diketahui'}`);
      }

      if (warnings.length > 0) {
        setUploadError(warnings.join(' | '));
      }
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };


  const parseIw39Sheet = (sheet) => {
    const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!rawRows || rawRows.length === 0) return [];

    // Headerless SAP Basis exports support (e.g., 1108 iw39 Worksheet in Basis.xlsx)
    // Order number in Col 8, Order Type in Col 1, Ref Date in Col 3, Status in Col 4, etc.
    const headerlessResults = [];
    for (let r = 0; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (!row || !Array.isArray(row) || row.length < 9) continue;

      const orderCandidate8 = String(row[8] || '').trim();
      const orderCandidate0 = String(row[0] || '').trim();
      let orderVal = '';
      let isBasisExport = false;

      if (/^\d{8,12}$/.test(orderCandidate8)) {
        orderVal = orderCandidate8;
        isBasisExport = true;
      } else if (/^\d{8,12}$/.test(orderCandidate0) && !isNaN(parseFloat(String(row[9] || '')))) {
        orderVal = orderCandidate0;
        isBasisExport = true;
      }

      if (isBasisExport) {
        const parseNum = (v) => typeof v === 'number' ? v : (parseFloat(String(v || '0').replace(/[^0-9.-]/g, '')) || 0);
        const parseDate = (v) => {
          if (typeof v === 'number') {
            const d = XLSX.SSF.parse_date_code(v);
            if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
          }
          return String(v || '');
        };

        headerlessResults.push({
          'Order': orderVal,
          'Order Type': String(row[1] || '').trim(),
          'Reference Date': parseDate(row[3]),
          'System status': String(row[4] || '').trim(),
          'Cost Center': String(row[5] || '').trim(),
          'Equipment': String(row[13] || '').trim(),
          'Description': String(row[14] || '').trim(),
          'Description_2': String(row[29] || row[28] || '').trim(),
          'TotalPlnndCosts': parseNum(row[9]),
          'Total act.costs': parseNum(row[10]),
          'Plant': String(row[2] || row[12] || '').trim(),
          'Planning Plant': String(row[12] || row[2] || '').trim()
        });
      }
    }

    let headerRowIdx = -1;
    for (let r = 0; r < Math.min(rawRows.length, 25); r++) {
      const row = rawRows[r];
      if (Array.isArray(row)) {
        const hasMatch = row.some(cell => {
          const c = String(cell || '').trim().toLowerCase();
          return c === 'order' || c === 'order type' || c === 'equipment' || c === 'cost center' || c === 'system status' || c === 'planning plant';
        });
        if (hasMatch) {
          headerRowIdx = r;
          break;
        }
      }
    }

    if (headerRowIdx !== -1) {
      const headers = rawRows[headerRowIdx].map(h => cleanText(h));
      
      const findColIdx = (patterns, excludePatterns = []) => {
        for (const p of patterns) {
          const idx = headers.findIndex(h => {
            const clean = h.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (excludePatterns.some(ex => ex.test(clean))) return false;
            return p.test(clean);
          });
          if (idx !== -1) return idx;
        }
        return -1;
      };

      const idxOrder = findColIdx(
        [/^order$/, /^noorder$/, /^wonumber$/, /^wono$/, /^ordernumber$/, /^orderno$/, /order$/],
        [/superiororder/, /suborder/, /salesorder/, /purchaseorder/, /reforder/, /wbsord/]
      );
      const idxType = findColIdx([/^ordertype$/, /ordertype$/, /^type$/, /^tipe$/]);
      const idxRefDate = findColIdx([/^referencedate$/, /referencedate$/, /^refdate$/, /^tanggal$/, /^createdon$/, /^basstartdate$/]);
      const idxSysStatus = findColIdx([/^systemstatus$/, /systemstatus$/, /^status$/]);
      const idxCostCenter = findColIdx([/^costcenter$/, /costcenter$/, /^costctr$/]);
      const idxEquipment = findColIdx([/^equipment$/, /equipment$/, /^equip$/, /^noequipment$/]);
      const idxDesc = findColIdx([/^description$/, /^desceq$/, /^deskripsi$/, /^orderdescription$/]);
      let idxDesc2 = findColIdx([/^description2$/, /^keterangan$/, /^longtext$/, /^ketwo$/]);
      if (idxDesc2 === -1 && idxDesc !== -1) {
        for (let hIdx = headers.length - 1; hIdx > idxDesc; hIdx--) {
          const clean = headers[hIdx].toLowerCase().replace(/[^a-z0-9]/g, '');
          if (clean === 'description' || clean === 'deskripsi') {
            idxDesc2 = hIdx;
            break;
          }
        }
      }
      const idxPlnCost = findColIdx([/totalplnndcosts/, /totalplannedcosts/, /plannedcost/, /plncost/]);
      const idxActCost = findColIdx([/totalactcosts/, /totalactualcosts/, /actualcost/, /actcost/]);
      const idxPlant = findColIdx([/^plant$/, /^planningplant$/, /planningplant$/, /^maintplant$/, /^unit$/]);

      const result = [];
      for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
        const row = rawRows[r];
        if (!row || row.length === 0) continue;
        
        const orderVal = idxOrder !== -1 ? cleanText(row[idxOrder]) : '';
        if (!orderVal || orderVal.toLowerCase() === 'order') continue;

        const parseNum = (val) => {
          if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
          if (!val) return 0;
          const cleaned = String(val).replace(/[^0-9.-]/g, '');
          return parseFloat(cleaned) || 0;
        };

        result.push({
          'Order': orderVal,
          'Order Type': idxType !== -1 ? cleanText(row[idxType]) : '',
          'Reference Date': idxRefDate !== -1 ? (typeof row[idxRefDate] === 'number' ? row[idxRefDate] : cleanText(row[idxRefDate])) : '',
          'System status': idxSysStatus !== -1 ? cleanText(row[idxSysStatus]) : '',
          'Cost Center': idxCostCenter !== -1 ? cleanText(row[idxCostCenter]) : '',
          'Equipment': idxEquipment !== -1 ? cleanText(row[idxEquipment]) : '',
          'Description': idxDesc !== -1 ? cleanText(row[idxDesc]) : '',
          'Description_2': idxDesc2 !== -1 ? cleanText(row[idxDesc2]) : '',
          'TotalPlnndCosts': idxPlnCost !== -1 ? parseNum(row[idxPlnCost]) : 0,
          'Total act.costs': idxActCost !== -1 ? parseNum(row[idxActCost]) : 0,
          'Plant': idxPlant !== -1 ? cleanText(row[idxPlant]) : '',
          'Planning Plant': idxPlant !== -1 ? cleanText(row[idxPlant]) : ''
        });
      }

      if (result.length > 0) return result;
    }

    if (headerlessResults.length > 0) {
      return headerlessResults;
    }

    // Fallback: standard sheet_to_json with fuzzy key matching
    const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    return jsonRows.map(item => {
      const getKey = (...keys) => {
        for (const k of keys) {
          if (item[k] !== undefined && item[k] !== '') return item[k];
        }
        for (const itemKey of Object.keys(item)) {
          const cleanKey = itemKey.toLowerCase().replace(/[^a-z0-9]/g, '');
          for (const k of keys) {
            const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (cleanKey === cleanK) return item[itemKey];
          }
        }
        return '';
      };

      const parseNum = (val) => {
        if (typeof val === 'number') return val;
        if (!val) return 0;
        const cleaned = String(val).replace(/[^0-9.-]/g, '');
        return parseFloat(cleaned) || 0;
      };

      return {
        'Order': String(getKey('Order', 'Order No', 'WO No', 'No Order') || '').trim(),
        'Order Type': String(getKey('Order Type', 'Type', 'OrderType', 'Tipe') || '').trim(),
        'Reference Date': getKey('Reference Date', 'Ref Date', 'Tanggal', 'Created On'),
        'System status': String(getKey('System status', 'System Status', 'Status') || '').trim(),
        'Cost Center': String(getKey('Cost Center', 'CostCenter', 'Cost Ctr') || '').trim(),
        'Equipment': String(getKey('Equipment', 'Equip', 'No Equipment') || '').trim(),
        'Description': String(getKey('Description', 'Desc EQ', 'Deskripsi') || '').trim(),
        'Description_2': String(getKey('Description_2', 'Description 2', 'Keterangan', 'Ket WO') || '').trim(),
        'TotalPlnndCosts': parseNum(getKey('TotalPlnndCosts', 'Total planned costs', 'Planned Costs', 'Pln Cost')),
        'Total act.costs': parseNum(getKey('Total act.costs', 'Total actual costs', 'Actual Costs', 'Act Cost')),
        'Plant': String(getKey('Plant', 'Planning Plant', 'Unit') || '').trim(),
        'Planning Plant': String(getKey('Planning Plant', 'Plant', 'Unit') || '').trim()
      };
    }).filter(row => row['Order']);
  };

  const parseZvtabSheet = (sheet) => {
    const rawData = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!rawData || rawData.length === 0) return {};

    // Try header-based lookup first so layout changes do not silently produce an empty map.
    let headerRowIdx = -1;
    let idxOrder = -1;
    let idxPo = -1;

    for (let r = 0; r < Math.min(rawData.length, 20); r++) {
      const row = rawData[r];
      if (!Array.isArray(row)) continue;
      const cleaned = row.map(c => cleanText(c).toLowerCase().replace(/[^a-z0-9]/g, ''));
      const foundOrder = cleaned.findIndex(c =>
        ['order', 'noorder', 'orderno', 'ordernumber', 'wo', 'wono', 'aufnr', 'pmorder', 'maintorder'].includes(c)
      );
      const foundPo = cleaned.findIndex(c =>
        ['po', 'ponumber', 'pono', 'nopo', 'purchasingdocument', 'purchdoc', 'purchaseorder', 'ebeln'].includes(c)
      );
      if (foundOrder !== -1 && foundPo !== -1) {
        headerRowIdx = r;
        idxOrder = foundOrder;
        idxPo = foundPo;
        break;
      }
    }

    const result = {};
    if (headerRowIdx !== -1) {
      for (let i = headerRowIdx + 1; i < rawData.length; i++) {
        const row = rawData[i];
        if (!Array.isArray(row) || row.length === 0) continue;
        const order = cleanText(row[idxOrder]);
        const po = cleanText(row[idxPo]);
        if (order && po) result[order] = po;
      }
      return result;
    }

    // Legacy fixed-column SAP ZVTAB fallback (Col BF = Order, Col AM = PO)
    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      if (!Array.isArray(row) || row.length === 0) continue;
      const isWideSapExport = row.length > 57;
      const order = cleanText(isWideSapExport ? row[57] : row[0]);
      const po = cleanText(isWideSapExport ? row[38] : row[1]);
      if (order && po) result[order] = po;
    }
    return result;
  };

  const parseExport046Sheet = (sheet) => {
    const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!rawRows || rawRows.length === 0) return {};

    let headerRowIdx = -1;
    let idxPo = -1;
    let idxPr = -1;
    let idxSes = -1;
    let idxMir7 = -1;

    for (let r = 0; r < Math.min(rawRows.length, 25); r++) {
      const row = rawRows[r];
      if (!Array.isArray(row)) continue;
      const cleaned = row.map(c => cleanText(c).toLowerCase().replace(/[^a-z0-9]/g, ''));
      const foundPo = cleaned.findIndex(c =>
        ['ponumber', 'po', 'pono', 'nopo', 'purchasingdocument', 'purchdoc', 'ebeln'].includes(c)
      );
      if (foundPo !== -1) {
        headerRowIdx = r;
        idxPo = foundPo;
        idxPr = cleaned.findIndex(c => ['pr', 'prnumber', 'prno', 'nopr', 'purchaserequisition', 'banfn'].includes(c));
        idxSes = cleaned.findIndex(c => ['sesdoc', 'ses', 'sesno', 'sesnumber', 'entrysheet', 'lblni'].includes(c));
        idxMir7 = cleaned.findIndex(c => ['invoicedoc', 'mir7', 'invoice', 'invoiceno', 'belnr'].includes(c));
        break;
      }
    }

    const result = {};
    if (headerRowIdx !== -1) {
      for (let i = headerRowIdx + 1; i < rawRows.length; i++) {
        const row = rawRows[i];
        if (!Array.isArray(row) || row.length === 0) continue;
        const po = cleanText(row[idxPo]);
        if (!po) continue;
        result[po] = {
          pr: idxPr !== -1 ? cleanText(row[idxPr]) : '',
          ses: idxSes !== -1 ? cleanText(row[idxSes]) : '',
          mir7: idxMir7 !== -1 ? cleanText(row[idxMir7]) : ''
        };
      }
      if (Object.keys(result).length > 0) return result;
    }

    // Fallback for fixed 5-row banner layout
    const rawData = XLSX.utils.sheet_to_json(sheet, { range: 5 });
    for (const row of rawData) {
      const po = cleanText(row['PO Number'] || row['PO']);
      if (po) {
        result[po] = {
          pr: cleanText(row['PR']),
          ses: cleanText(row['Ses Doc'] || row['SES']),
          mir7: cleanText(row['Invoice Doc'] || row['MIR7'])
        };
      }
    }
    return result;
  };

  const parseFileInBrowser = async (fileBlob, type) => {
    const arrayBuffer = await fileBlob.arrayBuffer();
    const wb = XLSX.read(arrayBuffer, { type: 'array' });

    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      if (!sheet) continue;

      if (type === 'iw39') {
        const parsed = parseIw39Sheet(sheet);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } else if (type === 'zvtab') {
        const parsed = parseZvtabSheet(sheet);
        if (Object.keys(parsed).length > 0) return parsed;
      } else if (type === '046exp') {
        const parsed = parseExport046Sheet(sheet);
        if (Object.keys(parsed).length > 0) return parsed;
      }
    }
    return type === 'iw39' ? [] : {};
  };

  const saveUploadedFile = async (fileBlob, type) => {
    try {
      setUploadProgress(10);
      const clientParsed = await parseFileInBrowser(fileBlob, type);

      const count = Array.isArray(clientParsed)
        ? clientParsed.length
        : clientParsed && typeof clientParsed === 'object'
          ? Object.keys(clientParsed).length
          : 0;

      if (count === 0) {
        if (type === 'iw39') {
          throw new Error("Tidak ada baris Work Order valid yang ditemukan di file IW39 (kolom 'Order' tidak terdeteksi). Data lama tetap aman.");
        }
        if (type === 'zvtab') {
          throw new Error('Tidak ada pasangan Order dan PO yang ditemukan di file ZVTAB. Data lama tetap aman.');
        }
        throw new Error('Tidak ada data PO / PR / SES / MIR7 yang ditemukan di file 046EXP. Data lama tetap aman.');
      }

      setUploadProgress(20);
      return await saveParsedExcelChunked(supabase, type, clientParsed, {
        fileName: fileBlob.name || '',
        uploadedBy: currentUser?.name || '',
        uploadedByNik: currentUser?.nik || '',
        onProgress: setUploadProgress,
      });
    } finally {
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadingLabel(`Menyimpan ${file.name} (IW39)...`);
    setUploadError(null);
    setSuccessMsg(null);
    try {
      const { data: savedData, meta } = await saveUploadedFile(file, 'iw39');
      setData(savedData);
      setDatasetMeta(prev => ({ ...prev, iw39: meta }));
      setSuccessMsg(`Data IW39 (${meta.fileName || file.name}) tersimpan permanen ke database (${meta.totalItems.toLocaleString('id-ID')} Work Order).`);
      setTimeout(() => setSuccessMsg(null), 8000);
    } catch (err) {
      console.error('[IW39 upload failed]', err);
      setUploadError(`Gagal menyimpan IW39: ${err.message || 'Pastikan format file Excel (XLSX).'}`);
    } finally {
      setUploading(false);
      setUploadingLabel('');
      e.target.value = '';
    }
  };

  const handleZvtabUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadingLabel(`Menyimpan ${file.name} (ZVTAB)...`);
    setUploadError(null);
    setSuccessMsg(null);
    try {
      const { data: savedData, meta } = await saveUploadedFile(file, 'zvtab');
      setZvtabData(savedData);
      setDatasetMeta(prev => ({ ...prev, zvtab: meta }));
      setSuccessMsg(`Data ZVTAB (${meta.fileName || file.name}) tersimpan permanen ke database (${meta.totalItems.toLocaleString('id-ID')} relasi Order-PO).`);
      setTimeout(() => setSuccessMsg(null), 8000);
    } catch (err) {
      console.error('[ZVTAB upload failed]', err);
      setUploadError(`Gagal menyimpan ZVTAB: ${err.message || 'Pastikan format file Excel (XLSX).'}`);
    } finally {
      setUploading(false);
      setUploadingLabel('');
      e.target.value = '';
    }
  };

  const handleExport046Upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadingLabel(`Menyimpan ${file.name} (046EXP)...`);
    setUploadError(null);
    setSuccessMsg(null);
    try {
      const { data: savedData, meta } = await saveUploadedFile(file, '046exp');
      setExport046Data(savedData);
      setDatasetMeta(prev => ({ ...prev, '046exp': meta }));
      setSuccessMsg(`Data 046EXP (${meta.fileName || file.name}) tersimpan permanen ke database (${meta.totalItems.toLocaleString('id-ID')} dokumen PO).`);
      setTimeout(() => setSuccessMsg(null), 8000);
    } catch (err) {
      console.error('[046EXP upload failed]', err);
      setUploadError(`Gagal menyimpan 046EXP: ${err.message || 'Pastikan format file Excel (XLSX).'}`);
    } finally {
      setUploading(false);
      setUploadingLabel('');
      e.target.value = '';
    }
  };

  const handlePrint = () => {
    window.print();
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target)) {
        setIsStatusDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!uploading) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [uploading]);

  useEffect(() => {
    if (!selectedWoDetail) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedWoDetail(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedWoDetail]);

  const [copiedOrders, setCopiedOrders] = useState(false);

  const handleCopyOrders = () => {
    const orders = filteredData.map(item => String(item['Order'] || '').trim()).filter(Boolean);
    if (orders.length > 0) {
      navigator.clipboard.writeText(orders.join('\n')).then(() => {
        setCopiedOrders(true);
        setTimeout(() => setCopiedOrders(false), 2000);
      }).catch(err => {
        console.error("Failed to copy:", err);
      });
    }
  };

  const parseDateToObj = (serial) => {
    if (!serial) return null;
    if (typeof serial === 'number') {
      return new Date((serial - 25569) * 86400 * 1000);
    }
    if (typeof serial === 'string') {
      const s = serial.trim();
      if (!s) return null;
      // Numeric serial string e.g. "46055"
      if (/^\d{5}$/.test(s)) {
        const num = Number(s);
        return new Date((num - 25569) * 86400 * 1000);
      }
      // YYYYMMDD string e.g. "20260826"
      if (/^\d{8}$/.test(s)) {
        const y = parseInt(s.substring(0, 4), 10);
        const m = parseInt(s.substring(4, 6), 10) - 1;
        const d = parseInt(s.substring(6, 8), 10);
        return new Date(y, m, d);
      }
      // YYYY-MM-DD or DD-MM-YYYY
      if (s.includes('-')) {
        const parts = s.split('-');
        if (parts.length >= 3) {
          if (parts[0].length === 4) {
            return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          }
          if (parts[2].length === 4) {
            return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
          }
        }
      }
      // DD.MM.YYYY or YYYY.MM.DD (SAP dot-separated dates)
      if (s.includes('.')) {
        const parts = s.split('.');
        if (parts.length >= 3) {
          if (parts[2].length === 4) {
            return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
          }
          if (parts[0].length === 4) {
            return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          }
        }
      }
      // DD/MM/YYYY or MM/DD/YYYY
      if (s.includes('/')) {
        const parts = s.split('/');
        if (parts.length >= 3) {
          if (parts[2].length === 4) {
            return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
          }
        }
      }
      const d = new Date(s);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  };

  const convertExcelDate = (serial) => {
    const d = parseDateToObj(serial);
    if (!d || isNaN(d.getTime())) return serial ? String(serial) : '-';
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getExcelMonth = (serial) => {
    const d = parseDateToObj(serial);
    if (!d || isNaN(d.getTime())) return null;
    return d.getMonth() + 1; // 1-indexed (1-12)
  };

  const getRawDateTimestamp = (serial) => {
    const d = parseDateToObj(serial);
    if (!d || isNaN(d.getTime())) return 0;
    return d.getTime();
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(num);
  };

  // Filter options
  const uniquePlants = useMemo(() => {
    if (!isAdmin && currentUser?.plant) {
      return [currentUser.plant];
    }
    const plants = data.map(item => item['Plant'] || item['Planning Plant']).filter(Boolean);
    return [...new Set(plants)].sort();
  }, [data, isAdmin, currentUser]);

  const uniqueTypes = useMemo(() => {
    const types = data.map(item => item['Order Type']).filter(Boolean);
    return [...new Set(types)].sort();
  }, [data]);

  const uniqueStatuses = useMemo(() => {
    const statuses = new Set();
    data.forEach(item => {
      const statusStr = item['System status'] || '';
      const firstToken = statusStr.trim().split(/\s+/)[0].toUpperCase();
      if (firstToken && ['REL', 'TECO', 'CLSD', 'CRTD'].includes(firstToken)) {
        statuses.add(firstToken);
      }
    });
    // Return in fixed order: REL, TECO, CRTD, CLSD (hanya yang ada di data)
    return ['REL', 'TECO', 'CRTD', 'CLSD'].filter(s => statuses.has(s));
  }, [data]);

  const indonesianMonths = [
    { val: '1', label: 'Januari' },
    { val: '2', label: 'Februari' },
    { val: '3', label: 'Maret' },
    { val: '4', label: 'April' },
    { val: '5', label: 'Mei' },
    { val: '6', label: 'Juni' },
    { val: '7', label: 'Juli' },
    { val: '8', label: 'Agustus' },
    { val: '9', label: 'September' },
    { val: '10', label: 'Oktober' },
    { val: '11', label: 'November' },
    { val: '12', label: 'Desember' }
  ];

  // Filtered data
  const filteredData = useMemo(() => {
    const joinedData = data.map(item => {
      const order = String(item['Order'] || '').trim();
      const po = zvtabData[order] || '';
      const exportData = export046Data[po] || { pr: '', ses: '', mir7: '' };
      return {
        ...item,
        PO: po,
        PR: exportData.pr,
        SES: exportData.ses,
        MIR7: exportData.mir7
      };
    });

    let filtered = joinedData.filter(item => {
      const plantVal = String(item['Plant'] || item['Planning Plant'] || '').toLowerCase();
      const typeVal = String(item['Order Type'] || '').toLowerCase();
      const statusVal = String(item['System status'] || '');
      const orderVal = String(item['Order'] || '').toLowerCase();
      const ccVal = String(item['Cost Center'] || '').toLowerCase();
      const eqVal = String(item['Equipment'] || '').toLowerCase();
      const descVal = String(item['Description'] || '').toLowerCase();
      const desc2Val = String(item['Description_2'] || '').toLowerCase();

      const effectivePlant = (!isAdmin && currentUser?.plant && currentUser.plant !== 'ALL' && currentUser.plant !== '5R00')
        ? currentUser.plant
        : selectedPlant;
      const matchesPlant = !effectivePlant || plantVal === effectivePlant.toLowerCase();
      const matchesType = !selectedType || typeVal === selectedType.toLowerCase();
      
      const firstStatusToken = statusVal.trim().split(/\s+/)[0].toUpperCase();
      const matchesStatus = selectedStatus.length === 0 
        ? false 
        : selectedStatus.some(status => firstStatusToken.startsWith(status));
      
      const matchesMonth = !selectedMonth || getExcelMonth(item['Reference Date']) === Number(selectedMonth);
      
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch = !query || 
        orderVal.includes(query) ||
        ccVal.includes(query) ||
        eqVal.includes(query) ||
        descVal.includes(query) ||
        desc2Val.includes(query);

      return matchesPlant && matchesType && matchesStatus && matchesMonth && matchesSearch;
    });

    if (dateSortOrder) {
      filtered.sort((a, b) => {
        const timeA = getRawDateTimestamp(a['Reference Date']);
        const timeB = getRawDateTimestamp(b['Reference Date']);
        if (dateSortOrder === 'asc') return timeA - timeB;
        return timeB - timeA;
      });
    }

    return filtered;
  }, [data, zvtabData, export046Data, selectedPlant, selectedType, selectedStatus, selectedMonth, searchQuery, dateSortOrder]);

  // Calculations
  const totals = useMemo(() => {
    let planned = 0;
    let actual = 0;
    filteredData.forEach(item => {
      planned += Number(item['TotalPlnndCosts'] || 0);
      actual += Number(item['Total act.costs'] || 0);
    });
    return {
      planned,
      actual,
      count: filteredData.length
    };
  }, [filteredData]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 bg-white rounded-3xl border border-slate-200 shadow-sm m-8 gap-4">
        <RefreshCw className="animate-spin text-[#064e3b]" size={40} />
        <p className="text-sm font-semibold text-slate-500">Memuat Data Work Order (IW39) dari Database...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center bg-white rounded-3xl border border-red-200 m-8 space-y-4 shadow-sm">
        <AlertTriangle className="text-red-500 mx-auto" size={48} />
        <h3 className="text-lg font-bold text-slate-800">Gagal Memuat Laporan IW39</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">{error}</p>
        <button 
          onClick={fetchData}
          className="bg-[#064e3b] hover:bg-[#065f46] focus:bg-[#065f46] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-sm transition-colors duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#064e3b]"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="-mx-3 -my-3 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8 bg-transparent h-[calc(100vh-64px)] overflow-y-auto print:p-0 print:m-0 print:overflow-visible print:h-auto">
      <div className="p-4 sm:p-10 font-sans text-slate-800 space-y-6 print:p-0 print:m-0 print:space-y-0">
      <style type="text/css">
        {`
          @media print {
            @page {
              size: A4 landscape;
              margin: 5mm 6mm;
            }
            html, body, #root, #root > div, main {
              width: 100% !important;
              max-width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              box-shadow: none !important;
              overflow: visible !important;
              display: block !important;
            }
            body * {
              visibility: hidden !important;
            }
            #wo-print-area, #wo-print-area * {
              visibility: visible !important;
            }
            #wo-print-area {
              position: relative !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: 100% !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              box-sizing: border-box !important;
            }
            #wo-print-area table {
              width: 100% !important;
              max-width: 100% !important;
              table-layout: fixed !important;
              zoom: 0.78 !important;
              margin: 0 auto !important;
            }
            #wo-print-area th {
              word-break: break-word !important;
              overflow-wrap: break-word !important;
              padding: 5px 3px !important;
              font-size: 8px !important;
              line-height: 1.2 !important;
              border: 1px solid #000000 !important;
              color: #000000 !important;
            }
            #wo-print-area td {
              word-break: break-word !important;
              overflow-wrap: break-word !important;
              padding: 4px 3px !important;
              font-size: 7.5px !important;
              line-height: 1.2 !important;
              border: 1px solid #000000 !important;
              color: #000000 !important;
            }
            tr {
              page-break-inside: avoid !important;
              break-inside: avoid !important;
            }
            thead {
              display: table-header-group !important;
            }
            .print-header-box {
              padding-top: 16px !important;
              padding-bottom: 14px !important;
              text-align: center !important;
            }
          }
        `}
      </style>
      
      {/* Top Header & Admin Upload Container (never unmounts file inputs on mouse leave) */}
      <div className="print:hidden space-y-3">
        {!isHeaderOpen && (
          <button
            type="button"
            onClick={() => setIsHeaderExpanded(true)}
            aria-expanded={false}
            className="w-full text-left bg-white text-slate-800 px-4 py-3 rounded-2xl cursor-pointer flex items-center justify-between group border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#064e3b] shrink-0">
                <FileSpreadsheet size={18} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold tracking-tight text-slate-900 truncate">
                  Laporan Realisasi Work Order (IW39)
                </h2>
                <p className="text-xs text-slate-600 font-mono truncate">
                  IW39: {data.length > 0 ? `${data.length.toLocaleString('id-ID')} WO` : 'Kosong'}
                  {datasetMeta.iw39?.savedAt ? ` (${formatSavedAt(datasetMeta.iw39.savedAt)})` : ''}
                  {' | '}ZVTAB: {Object.keys(zvtabData).length > 0 ? `${Object.keys(zvtabData).length.toLocaleString('id-ID')} PO` : 'Kosong'}
                  {' | '}046EXP: {Object.keys(export046Data).length > 0 ? `${Object.keys(export046Data).length.toLocaleString('id-ID')} Doc` : 'Kosong'}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 group-hover:bg-slate-200 px-3 py-2 rounded-xl shrink-0">
              Buka Panel
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </button>
        )}

        {/* Always-visible feedback banners so upload status and errors are never hidden */}
        {uploading && (
          <div role="status" aria-live="polite" className="bg-blue-50 border border-blue-200 text-blue-900 px-4 py-4 rounded-2xl flex flex-col gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <RefreshCw className="animate-spin text-blue-700 shrink-0" size={20} aria-hidden="true" />
              <div className="flex flex-col">
                <span className="font-bold text-sm">{uploadingLabel || 'Sedang menyimpan data ke database...'}</span>
                <span className="text-xs text-blue-800">Mohon tunggu hingga penyimpanan selesai sebelum refresh halaman ({uploadProgress}%).</span>
              </div>
            </div>
            {uploadProgress > 0 && (
              <div className="w-full bg-blue-200 rounded-full h-2.5">
                <div className="bg-blue-700 h-2.5 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
              </div>
            )}
          </div>
        )}

        {successMsg && (
          <div role="status" aria-live="polite" className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-4 py-3 rounded-2xl flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle size={18} className="text-[#064e3b] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm font-bold leading-snug">{successMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="text-emerald-800 hover:text-emerald-950 p-1 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
              aria-label="Tutup pesan sukses"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {uploadError && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-900 px-4 py-3 rounded-2xl flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs font-semibold leading-relaxed">{uploadError}</p>
            </div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-red-700 hover:text-red-900 p-1 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              aria-label="Tutup pesan error"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Keep expanded panel & file inputs mounted in DOM (hidden via CSS when collapsed) so OS file pickers are never dropped */}
        <div className={isHeaderOpen ? 'space-y-4' : 'hidden'}>
          {/* Header Main Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <FileSpreadsheet className="text-[#064e3b] shrink-0" aria-hidden="true" />
                  <span>Laporan Realisasi Work Order (IW39)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setIsHeaderExpanded(false)}
                  aria-expanded={true}
                  disabled={uploading}
                  className="text-xs px-3 py-1.5 min-h-[36px] rounded-xl font-semibold flex items-center gap-1.5 border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
                >
                  <ChevronUp size={14} aria-hidden="true" />
                  Sembunyikan Panel
                </button>
              </div>
              <p className="text-slate-600 text-sm mt-1">
                Data pemeliharaan aset, realisasi pengerjaan, dan monitoring biaya aktual vs planned langsung dari SAP PM.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={fetchData}
                disabled={uploading || loading}
                className="flex items-center gap-2 text-xs font-bold bg-white text-slate-700 px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
                Muat Ulang DB
              </button>
              <button
                type="button"
                onClick={handleCopyOrders}
                className="flex items-center gap-2 text-xs font-bold bg-slate-100 text-slate-800 px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-slate-200 hover:bg-slate-200 cursor-pointer transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
              >
                {copiedOrders ? <><CheckCircle size={15} className="text-[#064e3b]" aria-hidden="true" /> Disalin</> : <><Copy size={15} aria-hidden="true" /> Salin No. Order</>}
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-2 text-xs font-bold bg-white text-slate-800 px-3.5 py-2.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#064e3b]"
              >
                <Printer size={15} aria-hidden="true" /> Cetak Laporan
              </button>
            </div>
          </div>

          {/* Upload Section (Admin Area) */}
          {isAdmin && (
            <div className="bg-white p-6 rounded-3xl border border-emerald-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#064e3b] flex items-center gap-2">
                    <Layers size={16} aria-hidden="true" /> Update Data Laporan IW39 (Admin Area)
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Upload file <strong className="font-mono text-slate-800">IW39</strong>, <strong className="font-mono text-slate-800">ZVTAB</strong>, dan <strong className="font-mono text-slate-800">046EXP</strong> (.xlsx/.xls). Data tersimpan permanen di database bersama untuk seluruh user.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    id: 'wo-upload-iw39',
                    label: 'IW39',
                    unitLabel: 'WO',
                    count: data.length,
                    meta: datasetMeta.iw39,
                    onChange: handleFileUpload,
                  },
                  {
                    id: 'wo-upload-zvtab',
                    label: 'ZVTAB',
                    unitLabel: 'PO',
                    count: Object.keys(zvtabData).length,
                    meta: datasetMeta.zvtab,
                    onChange: handleZvtabUpload,
                  },
                  {
                    id: 'wo-upload-046exp',
                    label: '046EXP',
                    unitLabel: 'Doc',
                    count: Object.keys(export046Data).length,
                    meta: datasetMeta['046exp'],
                    onChange: handleExport046Upload,
                  },
                ].map((slot) => {
                  const hasData = slot.count > 0;
                  const savedTime = slot.meta?.savedAt ? formatSavedAt(slot.meta.savedAt) : '';
                  return (
                    <div
                      key={slot.id}
                      className="flex flex-col justify-between gap-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">{slot.label}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold border ${
                              hasData
                                ? 'bg-emerald-50 text-[#064e3b] border-emerald-200'
                                : 'bg-white text-slate-600 border-slate-200'
                            }`}
                          >
                            {hasData ? `${slot.count.toLocaleString('id-ID')} ${slot.unitLabel}` : 'Kosong'}
                          </span>
                        </div>
                        <p
                          className="text-[11px] text-slate-600 truncate"
                          title={slot.meta?.fileName || (hasData ? 'Data tersimpan di database' : 'Belum ada file diupload')}
                        >
                          {slot.meta?.fileName
                            ? slot.meta.fileName
                            : hasData
                              ? 'Data aktif di database'
                              : 'Belum ada file diupload'}
                        </p>
                        {(savedTime || slot.meta?.uploadedBy) && (
                          <p className="text-[11px] text-slate-600 truncate" title={`${savedTime}${slot.meta?.uploadedBy ? ` oleh ${slot.meta.uploadedBy}` : ''}`}>
                            {savedTime}
                            {slot.meta?.uploadedBy ? ` oleh ${slot.meta.uploadedBy}` : ''}
                          </p>
                        )}
                      </div>

                      <label
                        htmlFor={slot.id}
                        className={`inline-flex items-center justify-center gap-2 w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl text-xs font-bold transition-colors duration-200 focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-[#064e3b] ${
                          uploading
                            ? 'bg-slate-200 text-slate-600 cursor-not-allowed'
                            : 'bg-[#064e3b] hover:bg-[#065f46] text-white cursor-pointer'
                        }`}
                      >
                        <Upload size={14} aria-hidden="true" />
                        <span>{hasData ? `Ganti File ${slot.label}` : `Upload ${slot.label}`}</span>
                        <input
                          id={slot.id}
                          type="file"
                          accept=".xlsx,.xls"
                          disabled={uploading}
                          onChange={slot.onChange}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summary totals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:hidden">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-emerald-50 text-[#064e3b] rounded-2xl border border-emerald-100/80 shrink-0">
            <Layers size={24} aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Total Work Order</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5 tracking-tight font-mono">{totals.count} <span className="text-xs text-slate-600 font-bold font-sans">WO</span></h3>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-sky-50 text-sky-700 rounded-2xl border border-sky-100 shrink-0">
            <DollarSign size={24} aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Total Planned Cost (Budget)</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5 tracking-tight font-mono">{formatCurrency(totals.planned)}</h3>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="p-3.5 bg-amber-50 text-amber-800 rounded-2xl border border-amber-100 shrink-0">
            <DollarSign size={24} aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Total Actual Cost (Realisasi)</p>
              {totals.planned > 0 && (
                <span className="text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full font-mono">
                  {((totals.actual / totals.planned) * 100).toFixed(1)}%
                </span>
              )}
            </div>
            <h3 className="text-2xl font-black text-[#064e3b] mt-0.5 tracking-tight font-mono">{formatCurrency(totals.actual)}</h3>
          </div>
        </div>
      </div>

      {/* Table & Filters Card */}
      <div id="wo-print-area" className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col print:border-none print:shadow-none print:rounded-none print:overflow-visible">
        {/* Filters bar */}
        <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex flex-wrap gap-4 items-center justify-between print:hidden">
          <div className="flex flex-wrap gap-3 items-center flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs group">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#064e3b] transition-colors duration-200 ease-out" />
              <input
                type="text"
                placeholder="Cari Order, Equipment, Deskripsi..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] outline-none text-slate-700 font-medium transition-all duration-200"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Filter size={14} className="text-slate-500" />
              
              {/* Filter Plant */}
              <select
                value={selectedPlant}
                onChange={(e) => setSelectedPlant(e.target.value)}
                disabled={!isAdmin}
                className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs text-slate-700 font-semibold focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] focus:outline-none hover:border-slate-300 transition-colors duration-200 ease-out cursor-pointer disabled:bg-slate-100 disabled:cursor-not-allowed"
              >
                {isAdmin && <option value="">Semua Unit (Plant)</option>}
                {uniquePlants.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>

              {/* Filter Order Type */}
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs text-slate-700 font-semibold focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] focus:outline-none hover:border-slate-300 transition-colors duration-200 ease-out cursor-pointer"
              >
                <option value="">Semua Tipe WO</option>
                {uniqueTypes.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              {/* Filter System Status */}
              <div className="relative" ref={statusDropdownRef}>
                {(() => {
                  const isAllStatusesSelected = uniqueStatuses.length > 0 && selectedStatus.length === uniqueStatuses.length;
                  return (
                    <>
                      <button 
                        onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
                        className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs text-slate-700 font-semibold focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] focus:outline-none hover:border-slate-300 transition-colors duration-200 ease-out flex items-center justify-between min-w-[170px]"
                      >
                        <span className="truncate">
                          {isAllStatusesSelected
                            ? "Semua Status" 
                            : selectedStatus.length === 0 
                              ? "Pilih Status" 
                              : selectedStatus.length === 1 
                                ? selectedStatus[0] 
                                : `${selectedStatus.length} Status Terpilih`}
                        </span>
                        <ChevronDown size={14} className="ml-2 text-slate-400" />
                      </button>

                      {isStatusDropdownOpen && (
                        <div className="absolute z-50 mt-2 w-full min-w-[185px] bg-white border border-slate-200 rounded-xl shadow-lg py-2">
                          <div className="max-h-60 overflow-auto">
                            {/* Option: Pilih Semua Status */}
                            <label className="flex items-center px-4 py-2 hover:bg-slate-50 cursor-pointer text-xs font-bold text-slate-800 transition-colors duration-200 border-b border-slate-100 pb-2 mb-1">
                              <input
                                type="checkbox"
                                checked={isAllStatusesSelected}
                                ref={el => {
                                  if (el) {
                                    el.indeterminate = selectedStatus.length > 0 && selectedStatus.length < uniqueStatuses.length;
                                  }
                                }}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedStatus([...uniqueStatuses]);
                                  } else {
                                    setSelectedStatus([]);
                                  }
                                }}
                                className="mr-3 rounded border-slate-300 text-[#064e3b] focus:ring-[#064e3b] h-4 w-4 cursor-pointer"
                              />
                              <span>Pilih Semua Status</span>
                            </label>

                            {uniqueStatuses.map(s => {
                              const isSelected = selectedStatus.includes(s);
                              return (
                                <label key={s} className="flex items-center px-4 py-2 hover:bg-slate-50 cursor-pointer text-xs transition-colors duration-200">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => {
                                      if (isSelected) {
                                        setSelectedStatus(prev => prev.filter(item => item !== s));
                                      } else {
                                        setSelectedStatus(prev => [...prev, s]);
                                      }
                                    }}
                                    className="mr-3 rounded border-slate-300 text-[#064e3b] focus:ring-[#064e3b] h-4 w-4 cursor-pointer"
                                  />
                                  <span className="text-slate-700 font-medium">{s}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Filter Month */}
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-white border border-slate-200 px-3 py-2 rounded-xl text-xs text-slate-700 font-semibold focus:ring-2 focus:ring-[#064e3b]/20 focus:border-[#064e3b] focus:outline-none hover:border-slate-300 transition-colors duration-200 ease-out cursor-pointer"
              >
                <option value="">Semua Bulan</option>
                {indonesianMonths.map(m => (
                  <option key={m.val} value={m.val}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-xs text-slate-500 font-semibold">
            Menampilkan {filteredData.length.toLocaleString('id-ID')} dari {data.length.toLocaleString('id-ID')} baris data
          </div>
        </div>

        {/* Print Only Header */}
        <div className="hidden print:block print-header-box">
          <h2 className="text-base font-black uppercase tracking-widest text-black">
            MONITORING WORK ORDER
          </h2>
          {selectedPlant && (
            <p className="text-[10px] font-bold uppercase tracking-wider text-black mt-0.5">
              UNIT / PLANT: {selectedPlant}
            </p>
          )}
        </div>

        {/* Table Content */}
        <div className="print:overflow-visible print:max-h-none">
          <table className="w-full text-left text-xs text-slate-700 border-collapse print:text-black print:border-collapse print:w-full print:table-fixed">
            <colgroup className="hidden print:table-column-group">
              <col style={{ width: '3%' }} />
              <col style={{ width: '7%' }} />
              <col style={{ width: '4%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '6%' }} />
              <col style={{ width: '7.5%' }} />
              <col style={{ width: '7.5%' }} />
            </colgroup>
            <thead className="text-[11px] font-black uppercase tracking-wider font-sans print:static print:shadow-none">
              <tr className="bg-[#064e3b] text-white">
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">NO</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">NO ORDER</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">TIPE</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 cursor-pointer hover:bg-[#065f46] transition-colors print:bg-white print:text-black"
                    onClick={() => setDateSortOrder(prev => prev === 'asc' ? 'desc' : prev === 'desc' ? null : 'asc')}>
                  <div className="flex items-center justify-center gap-1">
                    TANGGAL
                    <ArrowUpDown size={14} className={`text-emerald-200 ${dateSortOrder ? 'text-white' : ''}`} />
                  </div>
                </th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">STATUS</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">COST CENTER</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">EQUIP</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">DESC EQ</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">KET WO</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">PO</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">PR</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">SES</th>
                <th className="text-center sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 print:static print:px-1 print:py-1.5 print:bg-white print:text-black">MIR7</th>
                <th className="sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 text-center print:static print:px-1 print:py-1.5 print:bg-white print:text-black">PLN COST</th>
                <th className="sticky top-0 z-40 bg-[#064e3b] text-white border-b border-emerald-900 shadow-xs px-3 py-3.5 text-center print:static print:px-1 print:py-1.5 print:bg-white print:text-black">ACT COST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-[11px]">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan="15" className="px-6 py-20 text-center bg-white/50">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="p-4 bg-slate-100 rounded-full text-slate-400">
                        <Search size={32} />
                      </div>
                      <h4 className="text-sm font-bold text-slate-700">Tidak ada Work Order ditemukan</h4>
                      {data.length > 0 ? (
                        <>
                          <p className="text-xs text-slate-500 max-w-sm">
                            Terdapat {data.length.toLocaleString('id-ID')} data Work Order tersimpan di database, tetapi tidak cocok dengan filter aktif (Bulan/Status/Unit).
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMonth('');
                              setSelectedType('');
                              setSearchQuery('');
                              if (isAdmin) setSelectedPlant('');
                              if (uniqueStatuses.length > 0) setSelectedStatus([...uniqueStatuses]);
                            }}
                            className="bg-[#064e3b] hover:bg-[#065f46] text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-sm transition-colors duration-200 ease-out"
                          >
                            Tampilkan Semua Data ({data.length.toLocaleString('id-ID')})
                          </button>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 max-w-sm">Belum ada data Work Order tersimpan di database. Silakan upload file IW39 pada panel Admin Area di atas.</p>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredData.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50 transition-colors duration-200 ease-out">
                    <td className="px-3 py-2 text-center text-slate-400 font-mono text-[11px] font-bold print:px-1 print:py-1 print:text-[7.5px]">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 print:px-1 print:py-1 text-slate-900 font-mono font-bold text-center print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">
                      <button 
                        onClick={() => setSelectedWoDetail(item)}
                        className="text-[#064e3b] hover:text-[#065f46] hover:underline focus:outline-none focus:ring-2 focus:ring-[#064e3b]/30 rounded px-1 transition-colors duration-200 ease-out font-mono font-bold text-center print:text-black print:p-0 print:m-0 print:no-underline print:text-[7.5px]"
                      >
                        {item['Order'] || '-'}
                      </button>
                    </td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 print:text-[7.5px] print:text-center print:whitespace-nowrap print:overflow-hidden">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold print:bg-transparent print:border-none print:text-black print:p-0 print:text-[7.5px] ${
                        item['Order Type'] === 'PM01' ? 'bg-red-50 text-red-700 border border-red-100' :
                        item['Order Type'] === 'PM02' ? 'bg-green-50 text-green-700 border border-green-100' :
                        'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {item['Order Type'] || '-'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono text-slate-500 print:text-black print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{convertExcelDate(item['Reference Date'])}</td>
                    <td className="px-3 py-2 print:px-1 print:py-1 max-w-[120px] truncate print:max-w-none print:whitespace-normal print:break-words print:text-[7px] print:leading-tight" title={item['System status']}>{item['System status'] || '-'}</td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono text-slate-500 print:text-black print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{item['Cost Center'] || '-'}</td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono print:text-black print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{item['Equipment'] || '-'}</td>
                    <td className="px-3 py-2 print:px-1 print:py-1 text-slate-600 truncate max-w-[120px] print:max-w-none print:whitespace-normal print:break-words print:text-[7px] print:leading-tight print:text-black" title={item['Description']}>{item['Description'] || '-'}</td>
                    <td className="px-3 py-2 print:px-1 print:py-1 text-slate-600 truncate max-w-[120px] print:max-w-none print:whitespace-normal print:break-words print:text-[7px] print:leading-tight print:text-black" title={item['Description_2']}>{item['Description_2'] || '-'}</td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono text-[#064e3b] font-bold print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{item.PO || '-'}</td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono text-blue-700 font-bold print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{item.PR || '-'}</td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono text-amber-700 font-bold print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{item.SES || '-'}</td>
                    <td className="px-3 py-2 text-center print:px-1 print:py-1 font-mono text-rose-700 font-bold print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{item.MIR7 || '-'}</td>
                    <td className="px-3 py-2 print:px-1 print:py-1 text-right font-mono text-slate-500 print:text-black print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{formatCurrency(item['TotalPlnndCosts'])}</td>
                    <td className="px-3 py-2 print:px-1 print:py-1 text-right font-mono text-slate-900 font-bold print:text-black print:text-[7.5px] print:whitespace-nowrap print:overflow-hidden">{formatCurrency(item['Total act.costs'])}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Work Order Detail Modal */}
      {selectedWoDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col animate-in scale-in duration-200">
            {/* Modal Header */}
            <div className="bg-[#064e3b] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Info size={20} />
                <h3 className="font-bold text-base font-mono">Detail Work Order #{selectedWoDetail['Order']}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWoDetail(null)}
                aria-label="Tutup detail work order"
                className="text-white/90 hover:text-white hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 p-1.5 rounded-lg cursor-pointer transition-colors duration-200 ease-out"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
              {/* Prominent Keterangan WO */}
              <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl space-y-1">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Keterangan WO</p>
                <p className="text-sm font-bold text-slate-800 leading-relaxed">
                  {selectedWoDetail['Description_2'] || 'Tidak ada keterangan detail.'}
                </p>
              </div>

              {/* Data Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="space-y-3">
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">Tipe Order</span>
                    <span className="font-bold text-slate-800">{selectedWoDetail['Order Type'] || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">Tanggal Referensi</span>
                    <span className="font-bold text-slate-800">{convertExcelDate(selectedWoDetail['Reference Date'])}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">Plant / Unit</span>
                    <span className="font-bold text-slate-800">{selectedWoDetail['Plant'] || selectedWoDetail['Planning Plant'] || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">CC</span>
                    <span className="font-mono font-bold text-slate-800">{selectedWoDetail['Cost Center'] || '-'}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">ID Equipment</span>
                    <span className="font-mono font-bold text-slate-800">{selectedWoDetail['Equipment'] || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">Deskripsi Equipment</span>
                    <span className="font-bold text-slate-800">{selectedWoDetail['Description'] || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">Nomor PO</span>
                    <span className="font-mono font-bold text-[#064e3b]">{selectedWoDetail.PO || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">Nomor PR</span>
                    <span className="font-mono font-bold text-blue-700">{selectedWoDetail.PR || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">SES</span>
                    <span className="font-mono font-bold text-amber-700">{selectedWoDetail.SES || '-'}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span className="text-slate-500 font-semibold">MIR7 / Invoice</span>
                    <span className="font-mono font-bold text-rose-700">{selectedWoDetail.MIR7 || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Status Section */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status Sistem SAP</span>
                <p className="bg-emerald-50 border border-emerald-100 text-[#064e3b] px-3.5 py-2.5 rounded-xl font-mono text-[11px] leading-relaxed font-bold">
                  {selectedWoDetail['System status'] || '-'}
                </p>
              </div>

              {/* Cost Section */}
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Planned Cost (Budget)</span>
                  <p className="text-base font-black text-slate-900 mt-1">{formatCurrency(selectedWoDetail['TotalPlnndCosts'])}</p>
                </div>
                <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-100">
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Actual Cost (Realisasi)</span>
                  <p className="text-base font-black text-[#064e3b] mt-1">{formatCurrency(selectedWoDetail['Total act.costs'])}</p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button 
                onClick={() => setSelectedWoDetail(null)}
                className="bg-[#064e3b] hover:bg-[#065f46] focus:bg-[#065f46] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-colors duration-200 ease-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#064e3b]"
              >
                Tutup Detail
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
