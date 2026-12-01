import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Upload,
  Download,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Clock,
  Wrench,
  BookOpen,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Info,
  FileSpreadsheet,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  fetchDevHmIndex,
  fetchDevHmCumulativeUpToMonth,
  uploadDevHmIK17Data,
  deleteDevHmMonth,
  fetchMasterEquipment,
} from '../lib/supabaseService';
import { parseIK17Workbook } from '../utils/ik17Parser';
import {
  MAINTENANCE_NORM_CATEGORIES,
  evaluateEquipmentNorms,
} from '../data/maintenanceNorms';

const MONTH_NAMES_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function formatMonthLabel(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '-';
  const [year, monthStr] = ym.split('-');
  const mIdx = parseInt(monthStr, 10) - 1;
  return `${MONTH_NAMES_ID[mIdx] || monthStr} ${year}`;
}

function formatHm(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('id-ID', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function formatDateId(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function StatusBadge({ status, label }) {
  if (status === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-red-50 text-red-800 border border-red-200">
        <AlertCircle size={12} aria-hidden="true" />
        <span>{label || 'Jatuh Tempo'}</span>
      </span>
    );
  }
  if (status === 'approaching') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock size={12} aria-hidden="true" />
        <span>{label || 'Mendekati'}</span>
      </span>
    );
  }
  if (status === 'unmatched') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
        <Info size={12} aria-hidden="true" />
        <span>{label || 'Perlu Mapping'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
      <CheckCircle size={12} aria-hidden="true" />
      <span>{label || 'Normal'}</span>
    </span>
  );
}

export default function MachineRunningHourView({ equipments = [], currentUser }) {
  const fileInputRef = useRef(null);

  const isAdminOrDev = Boolean(
    currentUser && (
      currentUser.role === 'Admin' ||
      currentUser.role === 'Regional' ||
      ['ADMIN', 'REGIONAL', 'DEV', 'TRIAL'].includes(String(currentUser.role || '').toUpperCase()) ||
      ['1', '2', '3'].includes(String(currentUser.role_id || ''))
    )
  );
  const isViewOnly = String(currentUser?.role || '').toUpperCase() === 'TRIAL';
  const userPlant = String(currentUser?.plant || '').toUpperCase().trim();
  const isPlantRestricted = !isAdminOrDev && userPlant && userPlant !== 'ALL' && userPlant !== '5R00';

  const [hmIndex, setHmIndex] = useState({ months: [], statsByMonth: {} });
  const [selectedMonth, setSelectedMonth] = useState('');
  const [cumulativeRows, setCumulativeRows] = useState([]);
  const [monthsUsed, setMonthsUsed] = useState([]);
  const [masterEquipments, setMasterEquipments] = useState(equipments);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgressMsg, setUploadProgressMsg] = useState('');
  const [error, setError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Filters
  const [plantFilter, setPlantFilter] = useState(isPlantRestricted ? userPlant : 'ALL');
  const [costCenterFilter, setCostCenterFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [unitScopeFilter, setUnitScopeFilter] = useState('ALL'); // 'ALL' | 'INDUK' | 'SUB'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('urgency'); // 'urgency' | 'hm_desc' | 'hm_asc' | 'eq_asc'

  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 50;

  // Modals
  const [detailRow, setDetailRow] = useState(null);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');

  useEffect(() => {
    if (isPlantRestricted) {
      setPlantFilter(userPlant);
    }
  }, [isPlantRestricted, userPlant]);

  // Keep master equipments complete even if initial App.jsx prop had partial cache
  useEffect(() => {
    let active = true;
    const ensureMasterEq = async () => {
      if (Array.isArray(equipments) && equipments.length > 5000) {
        setMasterEquipments(equipments);
        return;
      }
      const { data } = await fetchMasterEquipment(false);
      if (active && Array.isArray(data) && data.length > 0) {
        setMasterEquipments(data);
      } else if (active && Array.isArray(equipments) && equipments.length > 0) {
        setMasterEquipments(equipments);
      }
    };
    ensureMasterEq();
    return () => { active = false; };
  }, [equipments]);

  const loadInitialIndexAndData = async (forceRefresh = false, preferredMonth = '') => {
    setLoading(true);
    setError('');
    try {
      const { data: idxData, error: idxErr } = await fetchDevHmIndex(forceRefresh);
      if (idxErr) {
        setError(`Gagal memuat indeks data IK17 dari database dev: ${idxErr}`);
        setLoading(false);
        return;
      }
      setHmIndex(idxData);
      const available = idxData.months || [];
      if (available.length === 0) {
        setSelectedMonth('');
        setCumulativeRows([]);
        setMonthsUsed([]);
        setLoading(false);
        return;
      }
      const targetYm = preferredMonth && available.includes(preferredMonth)
        ? preferredMonth
        : (selectedMonth && available.includes(selectedMonth) ? selectedMonth : available[available.length - 1]);
      setSelectedMonth(targetYm);

      const res = await fetchDevHmCumulativeUpToMonth(targetYm, forceRefresh);
      if (res.error) {
        setError(`Gagal memuat data kumulatif IK17 s.d. ${formatMonthLabel(targetYm)}: ${res.error}`);
      } else {
        setCumulativeRows(res.data || []);
        setMonthsUsed(res.monthsUsed || []);
      }
    } catch (e) {
      setError(`Terjadi kesalahan saat memuat data monitoring: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialIndexAndData(false);
  }, []);

  const handleMonthChange = async (nextYm) => {
    setSelectedMonth(nextYm);
    setCurrentPage(1);
    if (!nextYm) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchDevHmCumulativeUpToMonth(nextYm, false);
      if (res.error) {
        setError(`Gagal memuat data s.d. ${formatMonthLabel(nextYm)}: ${res.error}`);
      } else {
        setCumulativeRows(res.data || []);
        setMonthsUsed(res.monthsUsed || []);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Close modals on Escape key (accessibility R-26 / R-32)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (detailRow) setDetailRow(null);
        else if (showCatalogModal) setShowCatalogModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailRow, showCatalogModal]);

  // Fast lookup map for master_equipment
  const masterMap = useMemo(() => {
    const map = new Map();
    for (const eq of masterEquipments || []) {
      const rawKey = String(eq.eqNum || eq.eq_num || '').trim();
      if (!rawKey) continue;
      map.set(rawKey, eq);
      map.set(rawKey.replace(/^0+/, ''), eq);
    }
    return map;
  }, [masterEquipments]);

  // Join IK17 cumulative records with master_equipment + evaluate PDF maintenance norms
  const enrichedRows = useMemo(() => {
    return cumulativeRows.map((row) => {
      const eqKey = String(row.eq || '').trim();
      const master = masterMap.get(eqKey) || masterMap.get(eqKey.replace(/^0+/, '')) || null;
      const masterPlant = String(master?.plant || '').toUpperCase().trim();
      const validMasterPlant = masterPlant && !['UNCATEGORIZED', '-', 'UNKNOWN', 'NONE'].includes(masterPlant)
        ? masterPlant
        : '';
      const resolvedPlant = (validMasterPlant || row.plant || '').toUpperCase().trim();
      const costCenter = master?.costCenter || master?.cost_center || '';
      const description = master?.description || '';
      const induk = master?.induk || '';
      const functionalLoc = master?.functionalLoc || master?.functional_loc || '';
      const isMasterMatched = Boolean(master);

      // Identify primary parent equipment vs sub-component assembly
      const descUpper = description.toUpperCase().trim();
      const indukUpper = induk.toUpperCase().trim();
      const isPrimaryMachine = isMasterMatched && (!indukUpper || descUpper === indukUpper);

      const normEval = evaluateEquipmentNorms(row.totalHm, description, induk);

      return {
        ...row,
        plant: resolvedPlant,
        costCenter,
        description,
        induk,
        functionalLoc,
        isMasterMatched,
        isPrimaryMachine,
        normEval,
      };
    });
  }, [cumulativeRows, masterMap]);

  // Filter options derived from joined dataset
  const availablePlants = useMemo(() => {
    const set = new Set();
    enrichedRows.forEach((r) => {
      if (r.plant) set.add(r.plant);
    });
    return Array.from(set).sort();
  }, [enrichedRows]);

  const availableCostCenters = useMemo(() => {
    const set = new Set();
    enrichedRows.forEach((r) => {
      if (plantFilter !== 'ALL' && r.plant !== plantFilter) return;
      if (r.costCenter) set.add(r.costCenter);
    });
    return Array.from(set).sort();
  }, [enrichedRows, plantFilter]);

  const availableCategories = useMemo(() => {
    const set = new Set();
    enrichedRows.forEach((r) => {
      if (r.normEval?.category?.name) set.add(r.normEval.category.name);
    });
    return Array.from(set).sort();
  }, [enrichedRows]);

  // Apply filters & sorting
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedRows.filter((r) => {
      if (plantFilter !== 'ALL' && r.plant !== plantFilter) return false;
      if (costCenterFilter !== 'ALL' && r.costCenter !== costCenterFilter) return false;
      if (statusFilter !== 'ALL' && r.normEval.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL') {
        const catName = r.normEval?.category?.name || '';
        if (categoryFilter === '__UNMATCHED__' ? catName !== '' : catName !== categoryFilter) return false;
      }
      if (unitScopeFilter === 'INDUK' && !r.isPrimaryMachine) return false;
      if (unitScopeFilter === 'SUB' && r.isPrimaryMachine) return false;

      if (q) {
        const hay = `${r.eq} ${r.costCenter} ${r.description} ${r.induk} ${r.plant} ${r.normEval?.category?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const urgencyRank = { overdue: 0, approaching: 1, normal: 2, unmatched: 3 };
    return [...list].sort((a, b) => {
      if (sortBy === 'hm_desc') return (b.totalHm || 0) - (a.totalHm || 0);
      if (sortBy === 'hm_asc') return (a.totalHm || 0) - (b.totalHm || 0);
      if (sortBy === 'eq_asc') return a.eq.localeCompare(b.eq);
      // Default 'urgency'
      const rankDiff = urgencyRank[a.normEval.status] - urgencyRank[b.normEval.status];
      if (rankDiff !== 0) return rankDiff;
      return (b.totalHm || 0) - (a.totalHm || 0);
    });
  }, [enrichedRows, plantFilter, costCenterFilter, statusFilter, categoryFilter, unitScopeFilter, searchQuery, sortBy]);

  // Real summary counts (computed for current plant/scope before status filter, or full filtered view)
  const summaryStats = useMemo(() => {
    const base = enrichedRows.filter((r) => {
      if (plantFilter !== 'ALL' && r.plant !== plantFilter) return false;
      if (costCenterFilter !== 'ALL' && r.costCenter !== costCenterFilter) return false;
      if (unitScopeFilter === 'INDUK' && !r.isPrimaryMachine) return false;
      if (unitScopeFilter === 'SUB' && r.isPrimaryMachine) return false;
      return true;
    });
    return {
      total: base.length,
      overdue: base.filter((r) => r.normEval.status === 'overdue').length,
      approaching: base.filter((r) => r.normEval.status === 'approaching').length,
      normal: base.filter((r) => r.normEval.status === 'normal').length,
      unmatchedMaster: base.filter((r) => !r.isMasterMatched).length,
      unmatchedNorm: base.filter((r) => r.normEval.status === 'unmatched').length,
    };
  }, [enrichedRows, plantFilter, costCenterFilter, unitScopeFilter]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredRows.slice(start, start + rowsPerPage);
  }, [filteredRows, safePage]);

  const handleUploadIK17 = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isViewOnly) {
      setError('Akun TRIAL hanya memiliki akses lihat data dan tidak dapat mengunggah file.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    setError('');
    setFeedbackMsg('');
    setUploadProgressMsg('Membaca dan memvalidasi file Excel IK17...');

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseIK17Workbook(buffer);

      setUploadProgressMsg(
        `Menyimpan ${parsed.totalParsedRows.toLocaleString('id-ID')} baris (${parsed.uniqueEquipmentsCount.toLocaleString('id-ID')} equipment) dengan deduplikasi ke database dev...`
      );

      const res = await uploadDevHmIK17Data(parsed, file.name, currentUser?.nik || 'DEV');
      if (res.error) {
        setError(`Gagal menyimpan data IK17 ke database dev: ${res.error}`);
      } else {
        const summaryLines = (res.data?.monthResults || [])
          .map((m) => `${formatMonthLabel(m.month)}: ${m.newInserted.toLocaleString('id-ID')} baru, ${m.duplicateSkipped.toLocaleString('id-ID')} duplikat diperbarui (${m.eqCount.toLocaleString('id-ID')} EQ)`)
          .join(' | ');
        setFeedbackMsg(`Upload berhasil (${file.name}). ${summaryLines}`);
        const latestUploadedYm = parsed.monthsDetected[parsed.monthsDetected.length - 1];
        await loadInitialIndexAndData(true, latestUploadedYm);
      }
    } catch (err) {
      setError(`Gagal memproses file IK17: ${err.message}`);
    } finally {
      setUploading(false);
      setUploadProgressMsg('');
      e.target.value = '';
    }
  };

  const handleDeleteMonth = async (ym) => {
    if (!ym || isViewOnly) return;
    if (!window.confirm(`Hapus data IK17 bulan ${formatMonthLabel(ym)} dari database DEV?`)) return;
    setLoading(true);
    setError('');
    const res = await deleteDevHmMonth(ym);
    if (res.error) {
      setError(`Gagal menghapus bulan ${ym}: ${res.error}`);
      setLoading(false);
      return;
    }
    setFeedbackMsg(`Data IK17 bulan ${formatMonthLabel(ym)} telah dihapus dari database DEV.`);
    await loadInitialIndexAndData(true, '');
  };

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const monthTitle = selectedMonth ? formatMonthLabel(selectedMonth) : 'Semua Bulan';

    const exportData = filteredRows.map((r, idx) => ({
      No: idx + 1,
      'No. Equipment': r.eq,
      Plant: r.plant || '-',
      'Cost Center': r.costCenter || '-',
      'Keterangan EQ': r.description || 'Belum terdaftar di Master EQ',
      'Mesin Induk': r.induk || '-',
      [`Total Running Hour s.d. ${monthTitle} (HM)`]: Number((r.totalHm || 0).toFixed(2)),
      [`Tambahan Bulan ${monthTitle} (HM)`]: Number((r.monthDiffHm || 0).toFixed(2)),
      'Tanggal Catat Terakhir': formatDateId(r.latestDate),
      'Kategori Norma': r.normEval?.category?.name || 'Belum Termapping',
      'Status Norma': r.normEval?.statusLabel || '-',
      'Tindakan Prioritas & Threshold': (r.normEval?.primaryActions || [])
        .map((a) => `[${a.itemStatus === 'overdue' ? 'JATUH TEMPO' : a.itemStatus === 'approaching' ? 'MENDEKATI' : 'NORMAL'}] ${a.task} (${a.rangeLabel}) | Siklus ke-${a.cyclesPassed}, Sisa ${formatHm(a.remainingHm)} HM ke ${formatHm(a.nextMilestoneHm)} HM`)
        .join(' ; '),
      'Jumlah Norma Jatuh Tempo': r.normEval?.urgentCount || 0,
      'Jumlah Norma Mendekati': r.normEval?.approachingCount || 0,
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 15 },
      { wch: 8 },
      { wch: 14 },
      { wch: 38 },
      { wch: 30 },
      { wch: 24 },
      { wch: 20 },
      { wch: 16 },
      { wch: 26 },
      { wch: 16 },
      { wch: 70 },
      { wch: 14 },
      { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Monitoring HM & Norma');
    const fileYm = selectedMonth || 'all';
    XLSX.writeFile(wb, `Monitoring_HM_Norma_${plantFilter}_${fileYm}.xlsx`);
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return MAINTENANCE_NORM_CATEGORIES;
    return MAINTENANCE_NORM_CATEGORIES.filter((cat) => {
      const text = `${cat.name} ${cat.station} ${cat.facilityType} ${cat.hourNorms.map((n) => n.task).join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }, [catalogSearch]);

  const selectedMonthLabel = selectedMonth ? formatMonthLabel(selectedMonth) : 'Bulan Terpilih';

  return (
    <div className="h-full flex flex-col bg-[#f8fafc] text-slate-900 overflow-y-auto">
      <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
        {/* Header Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Monitoring Jam Jalan (HM) & Norma Pemeliharaan
              </h2>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-[#064e3b] border border-emerald-200">
                SAP IK17 + RKAP 2027 & Tekpol
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              Pemantauan kumulatif Running Hour mesin pabrik dari ekspor SAP IK17 yang dipadukan dengan Master Equipment dan norma overhaul/penggantian suku cadang.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCatalogModal(true)}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>Katalog Norma ({MAINTENANCE_NORM_CATEGORIES.length})</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-emerald-700 bg-white hover:bg-emerald-50 text-[#064e3b] disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
            >
              <Download size={15} aria-hidden="true" />
              <span>Export Excel</span>
            </button>

            {isAdminOrDev && !isViewOnly && (
              <>
                <input
                  ref={fileInputRef}
                  id="ik17-upload-input"
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleUploadIK17}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-[#064e3b] hover:bg-[#065f46] text-white disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-2 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064e3b]"
                >
                  {uploading ? <RefreshCw size={15} className="animate-spin" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                  <span>{uploading ? 'Mengunggah IK17...' : 'Upload IK17 (.xlsx)'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => loadInitialIndexAndData(true, selectedMonth)}
              disabled={loading}
              aria-label="Muat ulang data monitoring HM"
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#064e3b]"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Upload Progress / Feedback / Error Alerts */}
        {uploadProgressMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2.5" role="status">
            <RefreshCw size={16} className="animate-spin shrink-0 text-[#064e3b]" aria-hidden="true" />
            <span>{uploadProgressMsg}</span>
          </div>
        )}

        {feedbackMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-3" role="status">
            <div className="flex items-center gap-2.5">
              <CheckCircle size={16} className="shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{feedbackMsg}</span>
            </div>
            <button type="button" onClick={() => setFeedbackMsg('')} aria-label="Tutup notifikasi" className="p-1 text-emerald-800 hover:bg-emerald-100 rounded">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-xs font-medium flex items-center justify-between gap-3" role="alert">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={16} className="shrink-0 text-red-700" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => loadInitialIndexAndData(true, selectedMonth)} className="px-2.5 py-1 rounded bg-white border border-red-300 text-red-800 font-semibold hover:bg-red-100 shrink-0">
              Coba Lagi
            </button>
          </div>
        )}

        {/* Real Summary Strip (only shown when data exists) */}
        {hmIndex.months.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Equipment Terpantau
              </p>
              <p className="font-mono text-xl font-bold text-slate-900 mt-1">
                {summaryStats.total.toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {monthsUsed.length > 0 ? `Akumulasi ${monthsUsed.length} bulan s.d. ${selectedMonthLabel}` : 'Data aktif'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => { setStatusFilter(statusFilter === 'overdue' ? 'ALL' : 'overdue'); setCurrentPage(1); }}
              className={`text-left rounded-xl border px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                statusFilter === 'overdue' ? 'bg-red-50 border-red-400' : 'bg-white border-slate-200 hover:border-red-300'
              }`}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-red-800">
                Jatuh Tempo (Due/Overdue)
              </p>
              <p className="font-mono text-xl font-bold text-red-700 mt-1">
                {summaryStats.overdue.toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Klik untuk filter status jatuh tempo
              </p>
            </button>

            <button
              type="button"
              onClick={() => { setStatusFilter(statusFilter === 'approaching' ? 'ALL' : 'approaching'); setCurrentPage(1); }}
              className={`text-left rounded-xl border px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                statusFilter === 'approaching' ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
                Mendekati Norma
              </p>
              <p className="font-mono text-xl font-bold text-amber-700 mt-1">
                {summaryStats.approaching.toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Dalam jendela persiapan milestone
              </p>
            </button>

            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Normal / Belum Termapping
              </p>
              <p className="font-mono text-xl font-bold text-[#064e3b] mt-1">
                {summaryStats.normal.toLocaleString('id-ID')}
                <span className="text-xs font-semibold text-slate-600 ml-2">
                  ({summaryStats.unmatchedNorm} belum mapping)
                </span>
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Belum di Master EQ: {summaryStats.unmatchedMaster.toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <Filter size={14} className="text-[#064e3b]" aria-hidden="true" />
              <span>Filter & Pengurutan Data</span>
            </div>
            {hmIndex.months.length > 0 && selectedMonth && isAdminOrDev && !isViewOnly && (
              <button
                type="button"
                onClick={() => handleDeleteMonth(selectedMonth)}
                className="text-[11px] font-semibold text-red-700 hover:text-red-900 hover:bg-red-50 px-2.5 py-1 rounded inline-flex items-center gap-1"
              >
                <Trash2 size={12} aria-hidden="true" />
                <span>Hapus Data Bulan {selectedMonthLabel}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label htmlFor="hm-filter-month" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Bulan / Tahun (s.d.)
              </label>
              <select
                id="hm-filter-month"
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                disabled={hmIndex.months.length === 0}
                className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus:outline-none"
              >
                {hmIndex.months.length === 0 ? (
                  <option value="">Belum ada data IK17</option>
                ) : (
                  hmIndex.months.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatMonthLabel(ym)} ({(hmIndex.statsByMonth?.[ym]?.eqCount || 0).toLocaleString('id-ID')} EQ)
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="hm-filter-plant" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Plant
              </label>
              <select
                id="hm-filter-plant"
                value={plantFilter}
                disabled={isPlantRestricted}
                onChange={(e) => {
                  setPlantFilter(e.target.value);
                  setCostCenterFilter('ALL');
                  setCurrentPage(1);
                }}
                className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus:outline-none disabled:opacity-70"
              >
                {!isPlantRestricted && <option value="ALL">Semua Plant</option>}
                {availablePlants.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hm-filter-cc" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Cost Center
              </label>
              <select
                id="hm-filter-cc"
                value={costCenterFilter}
                onChange={(e) => { setCostCenterFilter(e.target.value); setCurrentPage(1); }}
                className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus:outline-none"
              >
                <option value="ALL">Semua Cost Center</option>
                {availableCostCenters.map((cc) => (
                  <option key={cc} value={cc}>{cc}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hm-filter-status" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Status Norma
              </label>
              <select
                id="hm-filter-status"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus:outline-none"
              >
                <option value="ALL">Semua Status</option>
                <option value="overdue">Jatuh Tempo (Due/Overdue)</option>
                <option value="approaching">Mendekati Norma</option>
                <option value="normal">Normal</option>
                <option value="unmatched">Perlu Mapping Manual</option>
              </select>
            </div>

            <div>
              <label htmlFor="hm-filter-category" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Kategori Mesin
              </label>
              <select
                id="hm-filter-category"
                value={categoryFilter}
                onChange={(e) => { setCategoryFilter(e.target.value); setCurrentPage(1); }}
                className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus:outline-none"
              >
                <option value="ALL">Semua Kategori</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
                <option value="__UNMATCHED__">Belum Termapping</option>
              </select>
            </div>

            <div>
              <label htmlFor="hm-filter-search" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Cari Equipment / Deskripsi
              </label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                <input
                  id="hm-filter-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  placeholder="No. EQ, deskripsi, CC..."
                  className="w-full min-h-[40px] pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-500 focus:bg-white focus:border-[#064e3b] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600">Lingkup Unit:</span>
              {[
                { id: 'ALL', label: 'Semua Equipment' },
                { id: 'INDUK', label: 'Mesin Induk Utama' },
                { id: 'SUB', label: 'Sub-Komponen (Motor/Gearbox/Pompa/Panel)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => { setUnitScopeFilter(opt.id); setCurrentPage(1); }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                    unitScopeFilter === opt.id
                      ? 'bg-[#064e3b] text-white border-[#064e3b]'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="hm-sort-select" className="text-[11px] font-semibold text-slate-600">
                Urutkan:
              </label>
              <select
                id="hm-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-md text-slate-800 focus:border-[#064e3b] focus:outline-none"
              >
                <option value="urgency">Prioritas Tindakan (Jatuh Tempo dulu)</option>
                <option value="hm_desc">Total HM Tertinggi</option>
                <option value="hm_asc">Total HM Terendah</option>
                <option value="eq_asc">No. Equipment (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Content Area: Loading / Empty / Data Table */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center text-center space-y-3">
            <RefreshCw size={28} className="animate-spin text-[#064e3b]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Memuat Data Jam Jalan (HM) & Norma...</h3>
              <p className="text-xs text-slate-600 mt-1">Mengambil data kumulatif IK17 dan mencocokkan dengan Master Equipment devpmreg5.</p>
            </div>
          </div>
        ) : hmIndex.months.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#064e3b]">
              <FileSpreadsheet size={24} aria-hidden="true" />
            </div>
            <div className="max-w-md space-y-1">
              <h3 className="text-base font-bold text-slate-900">Belum Ada Data SAP IK17 di Database DEV</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Unggah file ekspor SAP IK17 (.xlsx) bulanan untuk mulai memantau total running hour per mesin dan rekomendasi pemeliharaan sesuai norma RKAP 2027 & Tekpol.
              </p>
            </div>
            {isAdminOrDev && !isViewOnly && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#064e3b] hover:bg-[#065f46] text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <Upload size={15} aria-hidden="true" />
                <span>Upload File IK17 (.xlsx)</span>
              </button>
            )}
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Tidak Ada Equipment yang Cocok dengan Filter</h3>
            <p className="text-xs text-slate-600">
              Coba ubah filter Plant, Cost Center, Status Norma, atau kata kunci pencarian.
            </p>
            <button
              type="button"
              onClick={() => {
                if (!isPlantRestricted) setPlantFilter('ALL');
                setCostCenterFilter('ALL');
                setStatusFilter('ALL');
                setCategoryFilter('ALL');
                setUnitScopeFilter('ALL');
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
            >
              Reset Semua Filter
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            {/* Table Meta Header */}
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
              <div>
                Menampilkan <span className="font-mono font-bold text-slate-900">{paginatedRows.length}</span> dari{' '}
                <span className="font-mono font-bold text-slate-900">{filteredRows.length.toLocaleString('id-ID')}</span> equipment
                <span className="text-slate-600"> (Kumulatif s.d. {selectedMonthLabel})</span>
              </div>
              <div className="text-[11px] text-slate-600">
                Jendela status: <span className="font-semibold text-red-700">Jatuh Tempo</span> = melewati milestone (&le;12% siklus / maks 500 HM) atau melampaui umur aset;{' '}
                <span className="font-semibold text-amber-800">Mendekati</span> = &le;15% siklus sebelum milestone berikutnya.
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto max-h-[65vh]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-white border-b border-slate-200 shadow-2xs">
                  <tr className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    <th className="py-3 px-3 w-12 text-center">No</th>
                    <th className="py-3 px-3 w-36">No. Equipment</th>
                    <th className="py-3 px-3 w-32">Cost Center</th>
                    <th className="py-3 px-3 min-w-[230px]">Keterangan EQ</th>
                    <th className="py-3 px-3 w-48 text-right">Total Running Hour s.d. {selectedMonthLabel}</th>
                    <th className="py-3 px-3 min-w-[380px]">Norma & Rekomendasi Tindakan (Action Required by HM)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {paginatedRows.map((row, idx) => {
                    const rowNumber = (safePage - 1) * rowsPerPage + idx + 1;
                    const ev = row.normEval;
                    return (
                      <tr key={row.eq} className="hover:bg-slate-50/80 align-top">
                        <td className="py-3 px-3 text-center font-mono text-slate-600">
                          {rowNumber}
                        </td>

                        <td className="py-3 px-3">
                          <div className="font-mono font-bold text-slate-900">{row.eq}</div>
                          {row.plant && (
                            <span className="inline-block mt-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              {row.plant}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono font-semibold text-slate-800">
                          {row.costCenter || <span className="text-slate-500 italic">-</span>}
                        </td>

                        <td className="py-3 px-3">
                          {row.isMasterMatched ? (
                            <>
                              <div className="font-semibold text-slate-900 leading-snug">
                                {row.description}
                              </div>
                              {row.induk && row.induk.toUpperCase() !== row.description.toUpperCase() && (
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                  Induk: {row.induk}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                              <AlertCircle size={12} aria-hidden="true" />
                              <span>Belum terdaftar di Master EQ</span>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right">
                          <div className="font-mono text-sm font-bold text-slate-900">
                            {formatHm(row.totalHm)} HM
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Tgl catat: {formatDateId(row.latestDate)}
                          </div>
                          {row.monthDiffHm > 0 && (
                            <div className="font-mono text-[11px] font-semibold text-emerald-700 mt-0.5">
                              +{formatHm(row.monthDiffHm)} HM bulan ini
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge status={ev.status} label={ev.statusLabel} />
                              {ev.category ? (
                                <span className="text-[11px] font-bold text-[#064e3b] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                  {ev.category.name}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-600">
                                  {ev.reason}
                                </span>
                              )}
                            </div>

                            {ev.category && (
                              <button
                                type="button"
                                onClick={() => setDetailRow(row)}
                                className="text-[11px] font-semibold text-[#064e3b] hover:underline focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                              >
                                Detail Norma ({ev.evaluatedNorms.length})
                              </button>
                            )}
                          </div>

                          {ev.primaryActions.length > 0 && (
                            <ul className="space-y-1">
                              {ev.primaryActions.map((act) => (
                                <li
                                  key={act.id}
                                  className={`px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug ${
                                    act.itemStatus === 'overdue'
                                      ? 'bg-red-50/70 border-red-200 text-red-950'
                                      : act.itemStatus === 'approaching'
                                      ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                                      : 'bg-slate-50 border-slate-200 text-slate-800'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold">{act.task}</span>
                                    <span className="font-mono font-bold shrink-0">
                                      setiap {act.rangeLabel}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-700 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono">
                                    <span>Siklus ke-{act.cyclesPassed}</span>
                                    <span>Posisi: {formatHm(act.hoursInCycle)} / {formatHm(act.intervalHm)} HM ({act.progressPct}%)</span>
                                    <span>Sisa: {formatHm(act.remainingHm)} HM ke {formatHm(act.nextMilestoneHm)} HM</span>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Reflow Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-200">
              {paginatedRows.map((row) => {
                const ev = row.normEval;
                return (
                  <div key={row.eq} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">{row.eq}</span>
                          {row.plant && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              {row.plant}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-900 mt-0.5">
                          {row.isMasterMatched ? row.description : 'Belum terdaftar di Master EQ'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">
                          CC: {row.costCenter || '-'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-bold text-slate-900">
                          {formatHm(row.totalHm)} HM
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {formatDateId(row.latestDate)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={ev.status} label={ev.statusLabel} />
                        {ev.category && (
                          <span className="text-[11px] font-bold text-[#064e3b] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            {ev.category.name}
                          </span>
                        )}
                      </div>
                      {ev.category && (
                        <button
                          type="button"
                          onClick={() => setDetailRow(row)}
                          className="min-h-[36px] px-2.5 py-1 rounded border border-emerald-700 text-[11px] font-semibold text-[#064e3b]"
                        >
                          Detail Norma ({ev.evaluatedNorms.length})
                        </button>
                      )}
                    </div>

                    {ev.primaryActions.length > 0 && (
                      <div className="space-y-1.5">
                        {ev.primaryActions.slice(0, 2).map((act) => (
                          <div key={act.id} className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
                            <div className="font-semibold text-slate-900">{act.task} ({act.rangeLabel})</div>
                            <div className="font-mono text-[10px] text-slate-700 mt-0.5">
                              Siklus ke-{act.cyclesPassed} | Sisa {formatHm(act.remainingHm)} HM ke {formatHm(act.nextMilestoneHm)} HM
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-700 font-medium">
                  Halaman <span className="font-mono font-bold">{safePage}</span> dari <span className="font-mono font-bold">{totalPages}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Halaman sebelumnya"
                    className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 inline-flex items-center justify-center"
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Halaman berikutnya"
                    className="min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 inline-flex items-center justify-center"
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: Equipment Norm Detail */}
      {detailRow && (
        <div
          className="fixed inset-0 z-[200] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="norm-detail-title"
          onClick={() => setDetailRow(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#064e3b] text-white">
                    {detailRow.eq}
                  </span>
                  {detailRow.plant && (
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                      {detailRow.plant}
                    </span>
                  )}
                  <StatusBadge status={detailRow.normEval.status} label={detailRow.normEval.statusLabel} />
                </div>
                <h3 id="norm-detail-title" className="text-base font-bold text-slate-900 mt-1.5">
                  {detailRow.description || 'Equipment Belum Terdaftar di Master EQ'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Cost Center: <span className="font-mono font-semibold text-slate-800">{detailRow.costCenter || '-'}</span> | Total Kumulatif:{' '}
                  <span className="font-mono font-bold text-slate-900">{formatHm(detailRow.totalHm)} HM</span> (per {formatDateId(detailRow.latestDate)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                aria-label="Tutup detail norma"
                className="min-h-[40px] min-w-[40px] p-2 rounded-lg text-slate-600 hover:bg-slate-200 inline-flex items-center justify-center"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-6">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-700 flex items-center gap-1.5">
                    <Wrench size={14} className="text-[#064e3b]" aria-hidden="true" />
                    <span>Norma Jam Jalan ({detailRow.normEval.category?.name})</span>
                  </h4>
                  <span className="text-[11px] text-slate-600">
                    {detailRow.normEval.reason}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {detailRow.normEval.evaluatedNorms.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border ${
                        item.itemStatus === 'overdue'
                          ? 'bg-red-50/60 border-red-200'
                          : item.itemStatus === 'approaching'
                          ? 'bg-amber-50/60 border-amber-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-xs text-slate-900">{item.task}</div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            Norma: {item.rangeLabel}
                          </span>
                          <StatusBadge
                            status={item.itemStatus}
                            label={item.itemStatus === 'overdue' ? 'Jatuh Tempo' : item.itemStatus === 'approaching' ? 'Mendekati' : 'Normal'}
                          />
                        </div>
                      </div>

                      <div className="mt-2 w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full ${
                            item.itemStatus === 'overdue'
                              ? 'bg-red-600'
                              : item.itemStatus === 'approaching'
                              ? 'bg-amber-500'
                              : 'bg-[#10b981]'
                          }`}
                          style={{ width: `${item.progressPct}%` }}
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 font-mono">
                        <span>
                          Siklus ke-{item.cyclesPassed} | Milestone terakhir: {formatHm(item.lastMilestoneHm)} HM | Berikutnya: {formatHm(item.nextMilestoneHm)} HM
                        </span>
                        <span className="font-semibold">
                          Sisa: {formatHm(item.remainingHm)} HM ({item.source})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {detailRow.normEval.category?.periodicTasks?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-700 mb-3">
                    Jadwal Pemeliharaan Preventif Periodik ({detailRow.normEval.category.name})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detailRow.normEval.category.periodicTasks.map((pt) => (
                      <div key={pt.frequency} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="font-mono text-[11px] font-bold uppercase text-[#064e3b] mb-1.5">
                          {pt.frequency}
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800">
                          {pt.tasks.map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reference Maintenance Norms Catalog */}
      {showCatalogModal && (
        <div
          className="fixed inset-0 z-[200] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="norm-catalog-title"
          onClick={() => setShowCatalogModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
              <div>
                <h3 id="norm-catalog-title" className="text-base font-bold text-slate-900">
                  Katalog Norma Pemeliharaan Mesin (RKAP 2027 & Norma Tekpol)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Prioritas standar menggunakan NORMA & FISIK RKAP 2027, dilengkapi rincian umur pakai & PM periodik dari Norma Tekpol.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                aria-label="Tutup katalog norma"
                className="min-h-[40px] min-w-[40px] p-2 rounded-lg text-slate-600 hover:bg-slate-200 inline-flex items-center justify-center"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-200">
              <label htmlFor="catalog-search-input" className="sr-only">Cari mesin atau komponen</label>
              <input
                id="catalog-search-input"
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Cari kategori mesin atau komponen (misal: Screw Press, Turbin, Rotor Bar, Bearing)..."
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus:outline-none"
              />
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {filteredCatalog.map((cat) => (
                <div key={cat.id} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-slate-900">{cat.name}</span>
                      <span className="ml-2 text-xs text-slate-600">({cat.station} - {cat.facilityType})</span>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[#064e3b] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      {cat.hourNorms.length} Norma HM
                    </span>
                  </div>
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {cat.hourNorms.map((n) => (
                      <div key={n.id} className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900">{n.task}</div>
                          <div className="text-[10px] text-slate-600 mt-0.5">{n.source} ({n.costType})</div>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#064e3b] shrink-0">
                          {n.minHm && n.maxHm ? `${n.minHm.toLocaleString('id-ID')}-${n.maxHm.toLocaleString('id-ID')} HM` : `${n.intervalHm.toLocaleString('id-ID')} HM`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
