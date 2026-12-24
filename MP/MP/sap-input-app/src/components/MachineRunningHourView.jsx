import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Upload,
  Download,
  Search,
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
  SlidersHorizontal,
  ArrowUpRight,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  fetchDevHmIndex,
  fetchDevHmCumulativeUpToMonth,
  fetchDevHmEquipmentIK17Rows,
  uploadDevHmIK17Data,
  deleteDevHmMonth,
  fetchMasterEquipment,
} from '../lib/supabaseService';
import { parseIK17Workbook } from '../utils/ik17Parser';
import { evaluateEquipmentNorms } from '../data/maintenanceNorms';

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
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-red-50 text-red-800 border border-red-200 shrink-0">
        <AlertCircle size={12} aria-hidden="true" />
        <span>{label || 'Jatuh Tempo'}</span>
      </span>
    );
  }
  if (status === 'approaching') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-300 shrink-0">
        <Clock size={12} aria-hidden="true" />
        <span>{label || 'Mendekati'}</span>
      </span>
    );
  }
  if (status === 'unmatched') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-300 shrink-0">
        <Info size={12} aria-hidden="true" />
        <span>{label || 'Perlu Mapping'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
      <CheckCircle size={12} aria-hidden="true" />
      <span>{label || 'Normal'}</span>
    </span>
  );
}

function getRowAccentBorder(status) {
  if (status === 'overdue') return 'border-l-[3px] border-l-red-600';
  if (status === 'approaching') return 'border-l-[3px] border-l-amber-500';
  if (status === 'normal') return 'border-l-[3px] border-l-emerald-600';
  return 'border-l-[3px] border-l-slate-300';
}

function getProgressBarColor(status) {
  if (status === 'overdue') return 'bg-red-600';
  if (status === 'approaching') return 'bg-amber-500';
  return 'bg-emerald-600';
}

export default function MachineRunningHourView({
  equipments = [],
  currentUser,
  onOpenNormaReference,
}) {
  const fileInputRef = useRef(null);

  const isDevRole = String(currentUser?.role || '').toUpperCase() === 'DEV';
  const isAdminOrDev = Boolean(
    currentUser && (
      currentUser.role === 'Admin' ||
      currentUser.role === 'Regional' ||
      ['ADMIN', 'REGIONAL', 'DEV', 'TRIAL'].includes(String(currentUser.role || '').toUpperCase()) ||
      ['1', '2', '3'].includes(String(currentUser.role_id || ''))
    )
  );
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

  // Filters & view preferences
  const [plantFilter, setPlantFilter] = useState(isPlantRestricted ? userPlant : 'ALL');
  const [costCenterFilter, setCostCenterFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [unitScopeFilter, setUnitScopeFilter] = useState('ALL'); // 'ALL' | 'INDUK' | 'SUB'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('urgency'); // 'urgency' | 'hm_desc' | 'hm_asc' | 'eq_asc'
  const [rowDensity, setRowDensity] = useState('compact'); // 'compact' | 'detailed'

  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 50;

  // Slide-over Detail Drawer
  const [detailRow, setDetailRow] = useState(null);
  const [drawerTab, setDrawerTab] = useState('norma'); // 'ik17' | 'norma'
  const [drawerNormFilter, setDrawerNormFilter] = useState('all'); // 'all' | 'overdue' | 'approaching' | 'normal'

  // IK17 Detail State inside Drawer
  const [ik17DetailLoading, setIk17DetailLoading] = useState(false);
  const [ik17DetailError, setIk17DetailError] = useState('');
  const [ik17DetailData, setIk17DetailData] = useState(null);
  const [ik17MonthFilter, setIk17MonthFilter] = useState('ALL');
  const [ik17Search, setIk17Search] = useState('');

  useEffect(() => {
    if (isPlantRestricted) {
      setPlantFilter(userPlant);
    }
  }, [isPlantRestricted, userPlant]);

  // Keep master equipments complete even if initial App.jsx prop had partial cache
  useEffect(() => {
    let active = true;
    const ensureMasterEq = async () => {
      if (Array.isArray(equipments) && equipments.length > 5000 && equipments.some((e) => e.costCenter || e.cost_center)) {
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
        setError(`Gagal memuat indeks data IK17 dari database: ${idxErr}`);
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

  // Close detail drawer on Escape key (R-26 / R-32)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && detailRow) {
        setDetailRow(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailRow]);

  const loadEquipmentIK17 = async (eqNum, forceRefresh = false) => {
    if (!eqNum) return;
    setIk17DetailLoading(true);
    setIk17DetailError('');
    try {
      const res = await fetchDevHmEquipmentIK17Rows(eqNum, selectedMonth, forceRefresh);
      if (res.error) {
        setIk17DetailError(`Gagal memuat detail file IK17: ${res.error}`);
        setIk17DetailData(null);
      } else {
        setIk17DetailData(res.data);
      }
    } catch (e) {
      setIk17DetailError(`Terjadi kesalahan saat membaca file IK17: ${e.message}`);
      setIk17DetailData(null);
    } finally {
      setIk17DetailLoading(false);
    }
  };

  useEffect(() => {
    if (!detailRow || drawerTab !== 'ik17') return;
    loadEquipmentIK17(detailRow.eq, false);
  }, [detailRow, drawerTab, selectedMonth]);

  const openDetailDrawer = (row, initialTab = 'norma') => {
    setDetailRow(row);
    setDrawerTab(initialTab);
    setDrawerNormFilter('all');
    setIk17MonthFilter('ALL');
    setIk17Search('');
    setIk17DetailError('');
    if (initialTab !== 'ik17') {
      setIk17DetailData(null);
    }
  };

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

  // Join IK17 cumulative records with master_equipment + evaluate maintenance norms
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

  // Scope counts matching active plant, CC, status, category, and search filters
  const scopeCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let all = 0;
    let induk = 0;
    let sub = 0;
    enrichedRows.forEach((r) => {
      if (plantFilter !== 'ALL' && r.plant !== plantFilter) return;
      if (costCenterFilter !== 'ALL' && r.costCenter !== costCenterFilter) return;
      if (statusFilter !== 'ALL' && r.normEval.status !== statusFilter) return;
      if (categoryFilter !== 'ALL') {
        const catName = r.normEval?.category?.name || '';
        if (categoryFilter === '__UNMATCHED__' ? catName !== '' : catName !== categoryFilter) return;
      }
      if (q) {
        const hay = `${r.eq} ${r.costCenter} ${r.description} ${r.induk} ${r.plant} ${r.normEval?.category?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      all += 1;
      if (r.isPrimaryMachine) induk += 1;
      else sub += 1;
    });
    return { all, induk, sub };
  }, [enrichedRows, plantFilter, costCenterFilter, statusFilter, categoryFilter, searchQuery]);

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
      const rankDiff = urgencyRank[a.normEval.status] - urgencyRank[b.normEval.status];
      if (rankDiff !== 0) return rankDiff;
      return (b.totalHm || 0) - (a.totalHm || 0);
    });
  }, [enrichedRows, plantFilter, costCenterFilter, statusFilter, categoryFilter, unitScopeFilter, searchQuery, sortBy]);

  // Real summary counts (computed for current plant/cc/scope before status filter)
  const summaryStats = useMemo(() => {
    const base = enrichedRows.filter((r) => {
      if (plantFilter !== 'ALL' && r.plant !== plantFilter) return false;
      if (costCenterFilter !== 'ALL' && r.costCenter !== costCenterFilter) return false;
      if (unitScopeFilter === 'INDUK' && !r.isPrimaryMachine) return false;
      if (unitScopeFilter === 'SUB' && r.isPrimaryMachine) return false;
      return true;
    });
    const total = base.length;
    const overdue = base.filter((r) => r.normEval.status === 'overdue').length;
    const approaching = base.filter((r) => r.normEval.status === 'approaching').length;
    const normal = base.filter((r) => r.normEval.status === 'normal').length;
    const unmatchedNorm = base.filter((r) => r.normEval.status === 'unmatched').length;
    const unmatchedMaster = base.filter((r) => !r.isMasterMatched).length;
    const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return {
      total,
      overdue,
      approaching,
      normal,
      unmatchedNorm,
      unmatchedMaster,
      overduePct: pct(overdue),
      approachingPct: pct(approaching),
      normalPct: pct(normal),
      unmatchedPct: pct(unmatchedNorm),
    };
  }, [enrichedRows, plantFilter, costCenterFilter, unitScopeFilter]);

  const hasActiveFilter = Boolean(
    (!isPlantRestricted && plantFilter !== 'ALL') ||
    costCenterFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    unitScopeFilter !== 'ALL' ||
    searchQuery.trim() !== ''
  );

  const resetAllFilters = () => {
    if (!isPlantRestricted) setPlantFilter('ALL');
    setCostCenterFilter('ALL');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setUnitScopeFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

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
    if (!isDevRole) {
      setError('Hanya akun dengan role DEV yang dapat mengunggah file IK17.');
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
        `Menyimpan ${parsed.totalParsedRows.toLocaleString('id-ID')} baris (${parsed.uniqueEquipmentsCount.toLocaleString('id-ID')} equipment) dengan deduplikasi ke database...`
      );

      const res = await uploadDevHmIK17Data(parsed, file.name, currentUser?.nik || 'DEV');
      if (res.error) {
        setError(`Gagal menyimpan data IK17 ke database: ${res.error}`);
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
    if (!ym || !isDevRole) return;
    if (!window.confirm(`Hapus data IK17 bulan ${formatMonthLabel(ym)} dari database?`)) return;
    setLoading(true);
    setError('');
    const res = await deleteDevHmMonth(ym);
    if (res.error) {
      setError(`Gagal menghapus bulan ${ym}: ${res.error}`);
      setLoading(false);
      return;
    }
    setFeedbackMsg(`Data IK17 bulan ${formatMonthLabel(ym)} telah dihapus dari database.`);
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

  const selectedMonthLabel = selectedMonth ? formatMonthLabel(selectedMonth) : 'Bulan Terpilih';

  const drawerNorms = useMemo(() => {
    if (!detailRow?.normEval?.evaluatedNorms) return [];
    if (drawerNormFilter === 'all') return detailRow.normEval.evaluatedNorms;
    return detailRow.normEval.evaluatedNorms.filter((n) => n.itemStatus === drawerNormFilter);
  }, [detailRow, drawerNormFilter]);

  const filteredIk17Rows = useMemo(() => {
    const allRows = ik17DetailData?.rows || [];
    const q = ik17Search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (ik17MonthFilter !== 'ALL' && r.month !== ik17MonthFilter) return false;
      if (q) {
        const hay = `${r.cb || ''} ${r.doc || ''} ${r.mp || ''} ${r.date} ${formatDateId(r.date)} ${r.time} ${r.eq || ''} ${r.text || ''} ${r.sourceFile} ${r.plant}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ik17DetailData, ik17MonthFilter, ik17Search]);

  const handleExportEquipmentIK17 = () => {
    if (!detailRow || filteredIk17Rows.length === 0) return;
    const rowsToExport = filteredIk17Rows.map((r, idx) => ({
      No: idx + 1,
      'Created by': r.cb || '-',
      MeasDocument: r.doc || '-',
      'Measuring point': r.mp || '-',
      Date: formatDateId(r.date),
      Time: r.time || '-',
      Equipment: r.eq || detailRow.eq,
      Description: detailRow.description || '-',
      'Difference (HM)': Number((Number(r.diff) || 0).toFixed(2)),
      'Meas/TotCtrRdg (HM)': Number((Number(r.tot) || 0).toFixed(2)),
      Text: r.text || '-',
      'Sumber File IK17': r.sourceFile || '-',
    }));
    const ws = XLSX.utils.json_to_sheet(rowsToExport);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 14 },
      { wch: 15 },
      { wch: 17 },
      { wch: 13 },
      { wch: 10 },
      { wch: 15 },
      { wch: 32 },
      { wch: 16 },
      { wch: 19 },
      { wch: 34 },
      { wch: 28 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Detail IK17');
    XLSX.writeFile(wb, `IK17_${detailRow.eq}_${selectedMonth || 'all'}.xlsx`);
  };

  return (
    <div className="min-h-full flex flex-col bg-[#f8fafc] text-slate-900">
      <div className="px-3.5 sm:px-6 py-3.5 sm:py-5 space-y-3.5 sm:space-y-4 max-w-[1600px] w-full mx-auto">
        {/* Compact Command Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[clamp(1.0625rem,1.9vw,1.25rem)] font-bold text-slate-900 tracking-tight leading-snug">
                Monitoring Jam Jalan (HM) &amp; Norma Pemeliharaan
              </h2>
              {hmIndex.months.length > 0 && (
                <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#064e3b] border border-emerald-200 tabular-nums">
                  Akumulasi {monthsUsed.length} bln s.d. {selectedMonthLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Evaluasi kumulatif SAP IK17 terhadap standar overhaul dan umur pakai suku cadang RKAP 2027 &amp; Norma Tekpol.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenNormaReference && (
              <button
                type="button"
                onClick={() => onOpenNormaReference({ subTab: 'katalog-hm', search: '' })}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                <BookOpen size={14} aria-hidden="true" className="text-[#064e3b]" />
                <span>Referensi Norma</span>
                <ArrowUpRight size={13} aria-hidden="true" className="text-slate-500" />
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-800/30 bg-white hover:bg-emerald-50 text-[#064e3b] disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
            >
              <Download size={14} aria-hidden="true" />
              <span>Export Excel</span>
            </button>

            {isDevRole && (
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
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#064e3b] hover:bg-[#065f46] text-white disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064e3b]"
                >
                  {uploading ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />}
                  <span>{uploading ? 'Mengunggah IK17...' : 'Upload IK17 (.xlsx)'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => loadInitialIndexAndData(true, selectedMonth)}
              disabled={loading}
              aria-label="Muat ulang data monitoring HM"
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] p-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#064e3b]"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Upload Progress / Feedback / Error Alerts */}
        {uploadProgressMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2.5" role="status">
            <RefreshCw size={15} className="animate-spin shrink-0 text-[#064e3b]" aria-hidden="true" />
            <span>{uploadProgressMsg}</span>
          </div>
        )}

        {feedbackMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-3" role="status">
            <div className="flex items-center gap-2.5">
              <CheckCircle size={15} className="shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{feedbackMsg}</span>
            </div>
            <button type="button" onClick={() => setFeedbackMsg('')} aria-label="Tutup notifikasi" className="p-1 text-emerald-800 hover:bg-emerald-100 rounded">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-3" role="alert">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={15} className="shrink-0 text-red-700" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => loadInitialIndexAndData(true, selectedMonth)} className="px-2.5 py-1 rounded bg-white border border-red-300 text-red-800 font-semibold hover:bg-red-100 shrink-0">
              Coba Lagi
            </button>
          </div>
        )}

        {/* Asymmetric Action-First Priority Triage Strip */}
        {hmIndex.months.length > 0 && (
          <section aria-label="Ringkasan prioritas status norma" className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              {/* Primary Action Zone: Jatuh Tempo */}
              <button
                type="button"
                onClick={() => { setStatusFilter(statusFilter === 'overdue' ? 'ALL' : 'overdue'); setCurrentPage(1); }}
                aria-pressed={statusFilter === 'overdue'}
                className={`lg:col-span-3 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#064e3b] ${
                  statusFilter === 'overdue' ? 'bg-red-50/90' : 'hover:bg-red-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-red-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" aria-hidden="true" />
                    Jatuh Tempo
                  </span>
                  <span className="font-mono text-[11px] font-bold text-red-800 tabular-nums">
                    {summaryStats.overduePct}%
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-[clamp(1.125rem,2.4vw,1.5rem)] font-bold text-red-700 tabular-nums">
                    {summaryStats.overdue.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[11px] text-slate-600">perlu tindakan</span>
                </div>
              </button>

              {/* Primary Action Zone: Mendekati Norma */}
              <button
                type="button"
                onClick={() => { setStatusFilter(statusFilter === 'approaching' ? 'ALL' : 'approaching'); setCurrentPage(1); }}
                aria-pressed={statusFilter === 'approaching'}
                className={`lg:col-span-3 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#064e3b] ${
                  statusFilter === 'approaching' ? 'bg-amber-50/90' : 'hover:bg-amber-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                    Mendekati Norma
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-900 tabular-nums">
                    {summaryStats.approachingPct}%
                  </span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-[clamp(1.125rem,2.4vw,1.5rem)] font-bold text-amber-800 tabular-nums">
                    {summaryStats.approaching.toLocaleString('id-ID')}
                  </span>
                  <span className="text-[11px] text-slate-600">persiapan milestone</span>
                </div>
              </button>

              {/* Secondary Zone: Normal */}
              <button
                type="button"
                onClick={() => { setStatusFilter(statusFilter === 'normal' ? 'ALL' : 'normal'); setCurrentPage(1); }}
                aria-pressed={statusFilter === 'normal'}
                className={`lg:col-span-2 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#064e3b] ${
                  statusFilter === 'normal' ? 'bg-emerald-50/90' : 'hover:bg-emerald-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
                    Normal
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
                    {summaryStats.normalPct}%
                  </span>
                </div>
                <div className="mt-1 font-mono text-[clamp(1.0625rem,2vw,1.25rem)] font-bold text-[#064e3b] tabular-nums">
                  {summaryStats.normal.toLocaleString('id-ID')}
                </div>
              </button>

              {/* Secondary Zone: Perlu Mapping */}
              <button
                type="button"
                onClick={() => { setStatusFilter(statusFilter === 'unmatched' ? 'ALL' : 'unmatched'); setCurrentPage(1); }}
                aria-pressed={statusFilter === 'unmatched'}
                className={`lg:col-span-2 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#064e3b] ${
                  statusFilter === 'unmatched' ? 'bg-slate-100' : 'hover:bg-slate-50'
                }`}
              >
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  Perlu Mapping
                </span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-[clamp(1.0625rem,2vw,1.25rem)] font-bold text-slate-800 tabular-nums">
                    {summaryStats.unmatchedNorm.toLocaleString('id-ID')}
                  </span>
                  {summaryStats.unmatchedMaster > 0 && (
                    <span className="text-[10px] text-slate-600">
                      ({summaryStats.unmatchedMaster} non-master)
                    </span>
                  )}
                </div>
              </button>

              {/* Total Monitored Baseline */}
              <button
                type="button"
                onClick={() => { setStatusFilter('ALL'); setCurrentPage(1); }}
                aria-pressed={statusFilter === 'ALL'}
                className={`col-span-2 lg:col-span-2 px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#064e3b] ${
                  statusFilter === 'ALL' ? 'bg-slate-50/90' : 'hover:bg-slate-50'
                }`}
              >
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  Total Terpantau
                </span>
                <div className="mt-1 font-mono text-[clamp(1.0625rem,2vw,1.25rem)] font-bold text-slate-900 tabular-nums">
                  {summaryStats.total.toLocaleString('id-ID')}
                </div>
              </button>
            </div>

            {/* Proportional Distribution Bar */}
            {summaryStats.total > 0 && (
              <div className="h-1.5 w-full bg-slate-100 flex overflow-hidden" aria-hidden="true">
                {summaryStats.overdue > 0 && (
                  <div className="bg-red-600 h-full" style={{ width: `${(summaryStats.overdue / summaryStats.total) * 100}%` }} />
                )}
                {summaryStats.approaching > 0 && (
                  <div className="bg-amber-500 h-full" style={{ width: `${(summaryStats.approaching / summaryStats.total) * 100}%` }} />
                )}
                {summaryStats.normal > 0 && (
                  <div className="bg-emerald-600 h-full" style={{ width: `${(summaryStats.normal / summaryStats.total) * 100}%` }} />
                )}
                {summaryStats.unmatchedNorm > 0 && (
                  <div className="bg-slate-400 h-full" style={{ width: `${(summaryStats.unmatchedNorm / summaryStats.total) * 100}%` }} />
                )}
              </div>
            )}
          </section>
        )}

        {/* Unified Filter & Table Workspace */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Compact Filter Toolbar */}
          <div className="p-3.5 sm:p-4 border-b border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div>
                <label htmlFor="hm-filter-month" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Periode (s.d.)
                </label>
                <select
                  id="hm-filter-month"
                  value={selectedMonth}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  disabled={hmIndex.months.length === 0}
                  className="w-full min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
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
                  className="w-full min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b] disabled:opacity-70"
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
                  className="w-full min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  <option value="ALL">Semua Cost Center</option>
                  {availableCostCenters.map((cc) => (
                    <option key={cc} value={cc}>{cc}</option>
                  ))}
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
                  className="w-full min-h-[40px] sm:min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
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
                  <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input
                    id="hm-filter-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                    placeholder="No. EQ, nama mesin, CC..."
                    className="w-full min-h-[40px] sm:min-h-[36px] pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-500 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                      aria-label="Hapus pencarian equipment"
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded text-slate-600 hover:bg-slate-200"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Utility Row: Scope, Density, Sort, Reset & Delete */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200" role="group" aria-label="Filter lingkup unit">
                  {[
                    { id: 'ALL', label: 'Semua', count: scopeCounts.all },
                    { id: 'INDUK', label: 'Mesin Induk', count: scopeCounts.induk },
                    { id: 'SUB', label: 'Sub-Komponen', count: scopeCounts.sub },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => { setUnitScopeFilter(opt.id); setCurrentPage(1); }}
                      className={`min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                        unitScopeFilter === opt.id
                          ? 'bg-[#064e3b] text-white shadow-2xs'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className={`ml-1 font-mono text-[10px] tabular-nums ${unitScopeFilter === opt.id ? 'text-emerald-100' : 'text-slate-600'}`}>
                        ({opt.count.toLocaleString('id-ID')})
                      </span>
                    </button>
                  ))}
                </div>

                <div className="hidden md:inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200" role="group" aria-label="Kerapatan tampilan baris">
                  <button
                    type="button"
                    onClick={() => setRowDensity('compact')}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                      rowDensity === 'compact'
                        ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ringkas
                  </button>
                  <button
                    type="button"
                    onClick={() => setRowDensity('detailed')}
                    className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                      rowDensity === 'detailed'
                        ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Lengkap
                  </button>
                </div>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                  >
                    Reset Filter
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal size={13} className="text-slate-600" aria-hidden="true" />
                  <label htmlFor="hm-sort-select" className="text-[11px] font-semibold text-slate-600">
                    Urutkan:
                  </label>
                  <select
                    id="hm-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="min-h-[36px] sm:min-h-[32px] px-2.5 py-1 text-xs font-semibold bg-slate-50 border border-slate-300 rounded-md text-slate-800 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                  >
                    <option value="urgency">Prioritas Tindakan (Jatuh Tempo dulu)</option>
                    <option value="hm_desc">Total HM Tertinggi</option>
                    <option value="hm_asc">Total HM Terendah</option>
                    <option value="eq_asc">No. Equipment (A-Z)</option>
                  </select>
                </div>

                {hmIndex.months.length > 0 && selectedMonth && isDevRole && (
                  <button
                    type="button"
                    onClick={() => handleDeleteMonth(selectedMonth)}
                    className="min-h-[36px] sm:min-h-[32px] text-[11px] font-semibold text-red-700 hover:text-red-900 hover:bg-red-50 px-2.5 py-1 rounded-md inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    <span>Hapus {selectedMonthLabel}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Data Area: Loading / Empty / Table */}
          {loading ? (
            <div className="p-12 flex flex-col items-center justify-center text-center space-y-3">
              <RefreshCw size={26} className="animate-spin text-[#064e3b]" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Memuat Data Jam Jalan (HM) &amp; Norma...</h2>
                <p className="text-xs text-slate-600 mt-1">Mengambil data kumulatif IK17 dan mencocokkan dengan Master Equipment.</p>
              </div>
            </div>
          ) : hmIndex.months.length === 0 ? (
            <div className="p-10 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#064e3b]">
                <FileSpreadsheet size={24} aria-hidden="true" />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="text-base font-bold text-slate-900">Belum Ada Data SAP IK17</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Unggah file ekspor SAP IK17 (.xlsx) bulanan untuk mulai memantau total running hour per mesin dan rekomendasi pemeliharaan sesuai norma RKAP 2027 &amp; Tekpol.
                </p>
              </div>
              {isDevRole && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#064e3b] hover:bg-[#065f46] text-white text-xs font-semibold inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  <Upload size={15} aria-hidden="true" />
                  <span>Upload File IK17 (.xlsx)</span>
                </button>
              )}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Tidak Ada Equipment yang Cocok dengan Filter</h2>
              <p className="text-xs text-slate-600">
                Coba ubah filter Plant, Cost Center, Status Norma, Lingkup Unit, atau kata kunci pencarian.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                Reset Semua Filter
              </button>
            </div>
          ) : (
            <>
              {/* Table Meta Info Bar */}
              <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                <div>
                  Menampilkan <span className="font-mono font-bold text-slate-900 tabular-nums">{paginatedRows.length}</span> dari{' '}
                  <span className="font-mono font-bold text-slate-900 tabular-nums">{filteredRows.length.toLocaleString('id-ID')}</span> equipment
                </div>
                <div className="text-[11px] text-slate-600">
                  <span className="font-semibold text-red-700">Jatuh Tempo</span>: melewati milestone (&le;12% / maks 500 HM) atau melampaui umur aset &bull;{' '}
                  <span className="font-semibold text-amber-800">Mendekati</span>: &le;15% sebelum milestone berikutnya.
                </div>
              </div>

              {/* Desktop Scannable Flat Table (Single Scroll Surface) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-white border-b border-slate-200">
                    <tr className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                      <th className="py-2.5 pl-3 pr-2 w-12 text-right font-bold">No</th>
                      <th className="py-2.5 px-3 w-40 text-left font-bold">Equipment / CC</th>
                      <th className="py-2.5 px-3 min-w-[220px] text-left font-bold">Mesin &amp; Kategori</th>
                      <th className="py-2.5 px-3 w-44 text-right font-bold">Total HM s.d. {selectedMonthLabel}</th>
                      <th className="py-2.5 px-3 min-w-[360px] text-left font-bold">Status &amp; Tindakan Prioritas</th>
                      <th className="py-2.5 pl-2 pr-4 w-28 text-right font-bold">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {paginatedRows.map((row, idx) => {
                      const rowNumber = (safePage - 1) * rowsPerPage + idx + 1;
                      const ev = row.normEval;
                      const topAction = ev.primaryActions?.[0] || null;
                      const extraUrgent = Math.max(0, (ev.urgentCount || 0) - (topAction?.itemStatus === 'overdue' ? 1 : 0));
                      const extraApproaching = Math.max(0, (ev.approachingCount || 0) - (topAction?.itemStatus === 'approaching' ? 1 : 0));

                      return (
                        <tr
                          key={row.eq}
                          className={`hover:bg-slate-50/90 transition-colors align-top ${getRowAccentBorder(ev.status)}`}
                        >
                          <td className="py-3 pl-3 pr-2 text-right font-mono text-[11px] text-slate-600 tabular-nums">
                            {rowNumber}
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openDetailDrawer(row, 'ik17')}
                                title={`Lihat detail file IK17 untuk EQ ${row.eq}`}
                                aria-label={`Lihat detail file IK17 equipment ${row.eq}`}
                                className="inline-flex items-center gap-1 font-mono font-bold text-[#064e3b] hover:text-[#047857] hover:underline decoration-emerald-700/60 underline-offset-2 tabular-nums focus-visible:outline-2 focus-visible:outline-[#064e3b] rounded"
                              >
                                <FileSpreadsheet size={12} aria-hidden="true" className="text-emerald-700 shrink-0" />
                                <span>{row.eq}</span>
                              </button>
                              {row.plant && (
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  {row.plant}
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-600 mt-0.5 tabular-nums">
                              {row.costCenter || '-'}
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            {row.isMasterMatched ? (
                              <>
                                <div className="font-semibold text-slate-900 leading-snug">
                                  {row.description}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                                  {ev.category ? (
                                    <span className="text-[11px] font-semibold text-[#064e3b]">
                                      {ev.category.name}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-slate-600">
                                      {ev.reason}
                                    </span>
                                  )}
                                  {row.induk && row.induk.toUpperCase() !== row.description.toUpperCase() && (
                                    <span className="text-[11px] text-slate-600">
                                      &bull; Induk: {row.induk}
                                    </span>
                                  )}
                                </div>
                              </>
                            ) : (
                              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                                <AlertCircle size={12} aria-hidden="true" />
                                <span>Belum terdaftar di Master EQ</span>
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 text-right">
                            <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                              {formatHm(row.totalHm)} HM
                            </div>
                            <div className="flex items-center justify-end gap-2 text-[11px] mt-0.5">
                              <span className="text-slate-600 tabular-nums">{formatDateId(row.latestDate)}</span>
                              {row.monthDiffHm > 0 && (
                                <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                                  +{formatHm(row.monthDiffHm)}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={ev.status} label={ev.statusLabel} />
                              {extraUrgent > 0 && (
                                <span className="font-mono text-[10px] font-bold text-red-800">
                                  +{extraUrgent} jatuh tempo lain
                                </span>
                              )}
                              {extraUrgent === 0 && extraApproaching > 0 && (
                                <span className="font-mono text-[10px] font-bold text-amber-800">
                                  +{extraApproaching} mendekati lain
                                </span>
                              )}
                            </div>

                            {/* Compact Mode: single ultra-scannable priority row */}
                            {rowDensity === 'compact' && topAction && (
                              <div className="mt-1.5 space-y-1">
                                <div className="flex items-baseline justify-between gap-3">
                                  <span className="font-semibold text-slate-900 truncate" title={topAction.task}>
                                    {topAction.task}
                                  </span>
                                  <span className="font-mono text-[11px] font-bold text-slate-700 shrink-0 tabular-nums">
                                    setiap {topAction.rangeLabel}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <div className="w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden shrink-0">
                                    <div
                                      className={`h-full ${getProgressBarColor(topAction.itemStatus)}`}
                                      style={{ width: `${Math.min(100, Math.max(4, topAction.progressPct))}%` }}
                                    />
                                  </div>
                                  <span className="font-mono text-[10px] text-slate-600 tabular-nums">
                                    Siklus ke-{topAction.cyclesPassed} &bull; Sisa {formatHm(topAction.remainingHm)} HM ke {formatHm(topAction.nextMilestoneHm)} HM ({topAction.progressPct}%)
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Detailed Mode: flat divider list of up to 3 priority actions (no nested cards) */}
                            {rowDensity === 'detailed' && ev.primaryActions.length > 0 && (
                              <ul className="mt-2 divide-y divide-slate-100 border-t border-slate-100">
                                {ev.primaryActions.map((act) => (
                                  <li key={act.id} className="py-1.5 space-y-1">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <span className="font-semibold text-slate-900 flex items-center gap-1.5 min-w-0">
                                        <span
                                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${getProgressBarColor(act.itemStatus)}`}
                                          aria-hidden="true"
                                        />
                                        <span className="truncate">{act.task}</span>
                                      </span>
                                      <span className="font-mono text-[10px] font-bold text-slate-700 shrink-0 tabular-nums">
                                        setiap {act.rangeLabel}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2.5 pl-3">
                                      <div className="w-20 h-1.5 rounded-full bg-slate-200 overflow-hidden shrink-0">
                                        <div
                                          className={`h-full ${getProgressBarColor(act.itemStatus)}`}
                                          style={{ width: `${Math.min(100, Math.max(4, act.progressPct))}%` }}
                                        />
                                      </div>
                                      <span className="font-mono text-[10px] text-slate-600 tabular-nums">
                                        Siklus ke-{act.cyclesPassed} &bull; Posisi {formatHm(act.hoursInCycle)}/{formatHm(act.intervalHm)} HM ({act.progressPct}%) &bull; Sisa {formatHm(act.remainingHm)} HM
                                      </span>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>

                          <td className="py-3 pl-2 pr-4 text-right">
                            {ev.category ? (
                              <button
                                type="button"
                                onClick={() => openDetailDrawer(row, 'norma')}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:border-[#064e3b] hover:bg-emerald-50 text-[11px] font-semibold text-slate-800 hover:text-[#064e3b] inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                              >
                                <span>Norma ({ev.evaluatedNorms.length})</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openDetailDrawer(row, 'ik17')}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:border-[#064e3b] hover:bg-emerald-50 text-[11px] font-semibold text-slate-700 hover:text-[#064e3b] inline-flex items-center gap-1 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                              >
                                <span>IK17</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Reflow List (< md) */}
              <div className="md:hidden divide-y divide-slate-200">
                {paginatedRows.map((row) => {
                  const ev = row.normEval;
                  const topAction = ev.primaryActions?.[0] || null;
                  return (
                    <div key={row.eq} className={`p-3.5 sm:p-4 space-y-2.5 ${getRowAccentBorder(ev.status)}`}>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => openDetailDrawer(row, 'ik17')}
                              aria-label={`Lihat detail file IK17 equipment ${row.eq}`}
                              className="inline-flex items-center gap-1 min-h-[44px] px-1 -ml-1 font-mono text-sm font-bold text-[#064e3b] underline decoration-emerald-700/50 underline-offset-2 tabular-nums focus-visible:outline-2 focus-visible:outline-[#064e3b] rounded"
                            >
                              <FileSpreadsheet size={13} aria-hidden="true" className="text-emerald-700 shrink-0" />
                              <span>{row.eq}</span>
                            </button>
                            {row.plant && (
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                {row.plant}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-slate-900 mt-0.5 leading-snug break-words">
                            {row.isMasterMatched ? row.description : 'Belum terdaftar di Master EQ'}
                          </p>
                          <p className="font-mono text-[11px] text-slate-600 break-words">
                            CC: {row.costCenter || '-'} {ev.category ? `| ${ev.category.name}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatHm(row.totalHm)} HM
                          </div>
                          <div className="text-[11px] text-slate-600 tabular-nums">
                            {formatDateId(row.latestDate)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={ev.status} label={ev.statusLabel} />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openDetailDrawer(row, 'ik17')}
                            className="min-h-[44px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                          >
                            File IK17
                          </button>
                          {ev.category && (
                            <button
                              type="button"
                              onClick={() => openDetailDrawer(row, 'norma')}
                              className="min-h-[44px] px-3 py-1.5 rounded-lg border border-emerald-800/40 bg-emerald-50/50 text-xs font-semibold text-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                            >
                              Norma ({ev.evaluatedNorms.length})
                            </button>
                          )}
                        </div>
                      </div>

                      {topAction && (
                        <div className="pt-2 border-t border-slate-100 space-y-1">
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-900">{topAction.task}</span>
                            <span className="font-mono text-[11px] font-bold text-slate-700 shrink-0">
                              {topAction.rangeLabel}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-full ${getProgressBarColor(topAction.itemStatus)}`}
                              style={{ width: `${Math.min(100, Math.max(4, topAction.progressPct))}%` }}
                            />
                          </div>
                          <div className="font-mono text-[10px] text-slate-600 tabular-nums">
                            Siklus ke-{topAction.cyclesPassed} &bull; Sisa {formatHm(topAction.remainingHm)} HM ke {formatHm(topAction.nextMilestoneHm)} HM
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pagination Footer */}
              {totalPages > 1 && (
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-700 font-medium tabular-nums">
                    Halaman <span className="font-mono font-bold">{safePage}</span> dari <span className="font-mono font-bold">{totalPages}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      aria-label="Halaman sebelumnya"
                      className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Halaman berikutnya"
                      className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right Slide-Over Drawer: Equipment IK17 File Detail & Norm Progress */}
      {detailRow && (
        <div
          className="fixed inset-0 z-[200] bg-slate-900/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="norm-detail-title"
          onClick={() => setDetailRow(null)}
        >
          <div
            className="bg-white w-full sm:max-w-5xl h-[100dvh] shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-3.5 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#064e3b] text-white tabular-nums">
                    {detailRow.eq}
                  </span>
                  {detailRow.plant && (
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                      {detailRow.plant}
                    </span>
                  )}
                  <StatusBadge status={detailRow.normEval.status} label={detailRow.normEval.statusLabel} />
                </div>
                <h2 id="norm-detail-title" className="text-base font-bold text-slate-900 mt-1.5 leading-snug">
                  {detailRow.description || 'Equipment Belum Terdaftar di Master EQ'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
                  CC: <strong className="text-slate-900">{detailRow.costCenter || '-'}</strong> | Kumulatif:{' '}
                  <strong className="text-slate-900">{formatHm(detailRow.totalHm)} HM</strong> (per {formatDateId(detailRow.latestDate)})
                  {detailRow.mp ? ` | MP: ${detailRow.mp}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailRow(null)}
                aria-label="Tutup panel detail equipment"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] p-2 rounded-lg text-slate-600 hover:bg-slate-200 inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Drawer Mode Switcher: File IK17 vs Evaluasi Norma */}
            <div className="px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div
                role="tablist"
                aria-label="Tab detail equipment"
                className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'ik17'}
                  onClick={() => setDrawerTab('ik17')}
                  className={`min-h-[38px] sm:min-h-[34px] px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                    drawerTab === 'ik17'
                      ? 'bg-[#064e3b] text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <FileSpreadsheet size={14} aria-hidden="true" />
                  <span>Detail File IK17</span>
                  {ik17DetailData?.stats?.totalRecords > 0 && (
                    <span className={`font-mono text-[10px] px-1.5 py-0.2 rounded tabular-nums ${drawerTab === 'ik17' ? 'bg-white/20 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>
                      {ik17DetailData.stats.totalRecords}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={drawerTab === 'norma'}
                  onClick={() => setDrawerTab('norma')}
                  className={`min-h-[38px] sm:min-h-[34px] px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                    drawerTab === 'norma'
                      ? 'bg-[#064e3b] text-white shadow-2xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <Wrench size={14} aria-hidden="true" />
                  <span>Evaluasi Norma</span>
                  {detailRow.normEval.evaluatedNorms.length > 0 && (
                    <span className={`font-mono text-[10px] px-1.5 py-0.2 rounded tabular-nums ${drawerTab === 'norma' ? 'bg-white/20 text-white' : 'bg-white text-slate-700 border border-slate-200'}`}>
                      {detailRow.normEval.evaluatedNorms.length}
                    </span>
                  )}
                </button>
              </div>

              {drawerTab === 'ik17' && (
                <button
                  type="button"
                  onClick={handleExportEquipmentIK17}
                  disabled={filteredIk17Rows.length === 0 || ik17DetailLoading}
                  className="min-h-[38px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-emerald-800/30 bg-white hover:bg-emerald-50 disabled:opacity-50 text-[#064e3b] text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Export IK17 (.xlsx)</span>
                </button>
              )}

              {drawerTab === 'norma' && detailRow.normEval.category && (
                <span className="text-[11px] text-slate-600">
                  Kategori: <strong className="text-[#064e3b]">{detailRow.normEval.category.name}</strong>
                </span>
              )}
            </div>

            {/* DRAWER TAB 1: DETAIL FILE IK17 */}
            {drawerTab === 'ik17' && (
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {ik17DetailLoading ? (
                  <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
                    <RefreshCw size={24} className="animate-spin text-[#064e3b]" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-bold text-slate-900">Memuat Baris File IK17...</p>
                      <p className="text-xs text-slate-600 mt-1">Mengambil riwayat pencatatan SAP IK17 untuk EQ {detailRow.eq}.</p>
                    </div>
                  </div>
                ) : ik17DetailError ? (
                  <div className="p-5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs space-y-3" role="alert">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                      <div>
                        <p className="font-bold">Gagal Memuat Detail File IK17</p>
                        <p className="mt-0.5">{ik17DetailError}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadEquipmentIK17(detailRow.eq, true)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white border border-red-300 text-red-800 font-semibold hover:bg-red-100"
                    >
                      Coba Lagi
                    </button>
                  </div>
                ) : !ik17DetailData || ik17DetailData.rows.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <p className="text-sm font-bold text-slate-900">Tidak Ada Baris File IK17 untuk Equipment Ini</p>
                    <p className="text-xs text-slate-600">
                      Belum ditemukan dokumen pengukuran IK17 pada periode s.d. {selectedMonthLabel}.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Sumber File IK17 List */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                          <FileSpreadsheet size={13} className="text-[#064e3b]" aria-hidden="true" />
                          <span>Sumber File IK17 ({ik17DetailData.sourceFiles.length} file)</span>
                        </span>
                        {detailRow.cb && (
                          <span className="font-mono text-[10px] text-slate-600">
                            Created By: <strong className="text-slate-900">{detailRow.cb}</strong>
                          </span>
                        )}
                      </div>
                      <ul className="divide-y divide-slate-200 text-xs">
                        {ik17DetailData.sourceFiles.map((sf) => (
                          <li key={sf.month} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-white/70">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 break-all">{sf.fileName}</div>
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                Periode {formatMonthLabel(sf.month)}
                                {sf.uploadedBy ? ` | Diunggah oleh ${sf.uploadedBy}` : ''}
                              </div>
                            </div>
                            <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                              <div className="font-bold text-[#064e3b]">
                                {sf.rowCountForEq} baris ({sf.monthDiffSum >= 0 ? '+' : ''}{formatHm(sf.monthDiffSum)} HM)
                              </div>
                              <div className="text-[10px] text-slate-600">
                                Akhir bulan: {formatHm(sf.latestTot)} HM
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Real Summary Metrics Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
                      <div className="p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-slate-600">Total Baris IK17</span>
                        <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          {ik17DetailData.stats.totalRecords.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-slate-600">Total Diff (HM)</span>
                        <span className="font-mono text-base font-bold text-[#064e3b] tabular-nums">
                          +{formatHm(ik17DetailData.stats.totalDiffSum)} HM
                        </span>
                      </div>
                      <div className="p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-slate-600">Rentang Counter</span>
                        <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                          {formatHm(ik17DetailData.stats.minTot)} &rarr; {formatHm(ik17DetailData.stats.maxTot)}
                        </span>
                      </div>
                      <div className="p-3">
                        <span className="block font-mono text-[10px] font-bold uppercase text-slate-600">Rentang Tanggal</span>
                        <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                          {formatDateId(ik17DetailData.stats.minDate)} - {formatDateId(ik17DetailData.stats.maxDate)}
                        </span>
                      </div>
                    </div>

                    {detailRow.lastText && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                        <span className="font-mono text-[10px] font-bold uppercase text-slate-600 mr-2">Catatan IK17 Terakhir:</span>
                        <span className="font-medium text-slate-900">{detailRow.lastText}</span>
                      </div>
                    )}

                    {/* Filter Bar for IK17 Rows */}
                    <div className="flex flex-wrap items-center gap-2">
                      {ik17DetailData.sourceFiles.length > 1 && (
                        <>
                          <label htmlFor="ik17-drawer-month" className="sr-only">Filter bulan IK17</label>
                          <select
                            id="ik17-drawer-month"
                            value={ik17MonthFilter}
                            onChange={(e) => setIk17MonthFilter(e.target.value)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                          >
                            <option value="ALL">Semua Bulan ({ik17DetailData.sourceFiles.length})</option>
                            {ik17DetailData.sourceFiles.map((sf) => (
                              <option key={sf.month} value={sf.month}>
                                {formatMonthLabel(sf.month)} ({sf.rowCountForEq})
                              </option>
                            ))}
                          </select>
                        </>
                      )}

                      <div className="relative flex-1 min-w-[200px]">
                        <label htmlFor="ik17-drawer-search" className="sr-only">Cari MeasDocument atau tanggal</label>
                        <Search size={13} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                          id="ik17-drawer-search"
                          type="text"
                          value={ik17Search}
                          onChange={(e) => setIk17Search(e.target.value)}
                          placeholder="Cari Created by, MeasDocument, Measuring point, Date, Equipment, Text..."
                          className="w-full min-h-[38px] pl-8 pr-8 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                        />
                        {ik17Search && (
                          <button
                            type="button"
                            onClick={() => setIk17Search('')}
                            aria-label="Hapus pencarian IK17"
                            className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded text-slate-600 hover:bg-slate-200"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {ik17DetailData.sourceFiles.some((sf) => sf.hasLegacyChunkMissingText) && (
                      <div className="px-3.5 py-2 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                        <Info size={14} aria-hidden="true" className="shrink-0 mt-0.5 text-amber-800" />
                        <span>
                          Sebagian baris bulan lama di database belum menyimpan kolom <strong>Text</strong> per tanggal (format penyimpanan lama). Unggah ulang file IK17 menggunakan akun <strong>DEV</strong> untuk melengkapi kolom <strong>Text</strong> di seluruh baris.
                        </span>
                      </div>
                    )}

                    {/* IK17 Measurement Document Table */}
                    {filteredIk17Rows.length === 0 ? (
                      <div className="p-8 text-center rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <p className="text-xs font-bold text-slate-900">Tidak ada baris IK17 yang cocok dengan pencarian</p>
                        <button
                          type="button"
                          onClick={() => { setIk17MonthFilter('ALL'); setIk17Search(''); }}
                          className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          Reset Filter IK17
                        </button>
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                        {/* Desktop/Tablet IK17 Table */}
                        <div className="hidden sm:block overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800 text-center">
                              <tr>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">Created by</th>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">MeasDocument</th>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">Measuring point</th>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">Date</th>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">Equipment</th>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">Diff (HM)</th>
                                <th className="py-2.5 px-3 text-center font-bold whitespace-nowrap">TotCtrRdg (HM)</th>
                                <th className="py-2.5 px-3 text-center font-bold min-w-[200px]">Text</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                              {filteredIk17Rows.map((r, i) => (
                                <tr key={`${r.doc || i}-${r.date}-${r.time}`} className="hover:bg-slate-50">
                                  <td className="py-2 px-3 text-slate-800 font-semibold whitespace-nowrap">
                                    {r.cb || '-'}
                                  </td>
                                  <td className="py-2 px-3 text-slate-900 whitespace-nowrap">
                                    {r.doc || '-'}
                                  </td>
                                  <td className="py-2 px-3 text-slate-800 whitespace-nowrap">
                                    {r.mp || '-'}
                                  </td>
                                  <td className="py-2 px-3 whitespace-nowrap">
                                    <div className="font-semibold text-slate-900">{formatDateId(r.date)}</div>
                                    <div className="text-[10px] text-slate-600">{r.time}</div>
                                  </td>
                                  <td className="py-2 px-3 font-semibold text-[#064e3b] whitespace-nowrap">
                                    {r.eq || detailRow.eq}
                                  </td>
                                  <td className={`py-2 px-3 text-right font-bold whitespace-nowrap ${r.diff > 0 ? 'text-[#064e3b]' : 'text-slate-600'}`}>
                                    {r.diff > 0 ? `+${formatHm(r.diff)}` : formatHm(r.diff)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                                    {formatHm(r.tot)}
                                  </td>
                                  <td className="py-2 px-3 font-sans text-[11px] text-slate-800">
                                    {r.text || <span className="text-slate-500">-</span>}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile IK17 Rows */}
                        <div className="sm:hidden divide-y divide-slate-200">
                          {filteredIk17Rows.map((r, i) => (
                            <div key={`${r.doc || i}-${r.date}-${r.time}`} className="p-3.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
                                <span className="font-bold text-slate-900">{formatDateId(r.date)} {r.time}</span>
                                <span className="font-bold text-slate-900">{formatHm(r.tot)} HM</span>
                              </div>
                              <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-slate-700">
                                <span>Created by: <strong className="text-slate-900">{r.cb || '-'}</strong></span>
                                <span className="text-right">Diff: <strong className={r.diff > 0 ? 'text-[#064e3b]' : 'text-slate-600'}>{r.diff > 0 ? `+${formatHm(r.diff)}` : formatHm(r.diff)} HM</strong></span>
                                <span>Doc: <strong className="text-slate-900">{r.doc || '-'}</strong></span>
                                <span className="text-right">EQ: <strong className="text-[#064e3b]">{r.eq || detailRow.eq}</strong></span>
                                <span className="col-span-2">Measuring point: <strong className="text-slate-900">{r.mp || '-'}</strong></span>
                              </div>
                              <div className="text-[11px] text-slate-800 pt-1 border-t border-slate-100">
                                <span className="font-mono text-[10px] font-bold uppercase text-slate-600 mr-1.5">Text:</span>
                                <span>{r.text || '-'}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* DRAWER TAB 2: EVALUASI NORMA */}
            {drawerTab === 'norma' && (
              <>
                {detailRow.normEval.evaluatedNorms.length > 0 && (
                  <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-1.5 shrink-0">
                    {[
                      { id: 'all', label: 'Semua', count: detailRow.normEval.evaluatedNorms.length },
                      { id: 'overdue', label: 'Jatuh Tempo', count: detailRow.normEval.evaluatedNorms.filter((n) => n.itemStatus === 'overdue').length },
                      { id: 'approaching', label: 'Mendekati', count: detailRow.normEval.evaluatedNorms.filter((n) => n.itemStatus === 'approaching').length },
                      { id: 'normal', label: 'Normal', count: detailRow.normEval.evaluatedNorms.filter((n) => n.itemStatus === 'normal').length },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDrawerNormFilter(tab.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                          drawerNormFilter === tab.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {tab.label} ({tab.count})
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                  {!detailRow.normEval.category ? (
                    <div className="p-8 text-center rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                      <p className="text-sm font-bold text-slate-900">Equipment Belum Termapping ke Kategori Norma</p>
                      <p className="text-xs text-slate-600">{detailRow.normEval.reason}</p>
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-700 flex items-center gap-1.5 mb-3">
                          <Wrench size={14} className="text-[#064e3b]" aria-hidden="true" />
                          <span>Evaluasi Norma Jam Jalan</span>
                        </h3>

                        {drawerNorms.length === 0 ? (
                          <div className="p-6 text-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
                            Tidak ada norma pada filter status ini.
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                            {drawerNorms.map((item) => (
                              <div key={item.id} className={`p-3.5 ${getRowAccentBorder(item.itemStatus)}`}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="font-semibold text-xs text-slate-900">{item.task}</div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="font-mono text-[11px] font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 tabular-nums">
                                      {item.rangeLabel}
                                    </span>
                                    <StatusBadge
                                      status={item.itemStatus}
                                      label={item.itemStatus === 'overdue' ? 'Jatuh Tempo' : item.itemStatus === 'approaching' ? 'Mendekati' : 'Normal'}
                                    />
                                  </div>
                                </div>

                                <div className="mt-2 w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                  <div
                                    className={`h-full ${getProgressBarColor(item.itemStatus)}`}
                                    style={{ width: `${Math.min(100, Math.max(3, item.progressPct))}%` }}
                                  />
                                </div>

                                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 font-mono tabular-nums">
                                  <span>
                                    Siklus ke-{item.cyclesPassed} | Terakhir: {formatHm(item.lastMilestoneHm)} HM | Berikutnya: {formatHm(item.nextMilestoneHm)} HM
                                  </span>
                                  <span className="font-semibold">
                                    Sisa {formatHm(item.remainingHm)} HM ({item.source})
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {detailRow.normEval.category?.periodicTasks?.length > 0 && (
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-slate-700 mb-3">
                            Checklist Preventif Periodik ({detailRow.normEval.category.name})
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {detailRow.normEval.category.periodicTasks.map((pt) => (
                              <div key={pt.frequency} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                                <div className="font-mono text-[11px] font-bold uppercase text-[#064e3b] mb-1.5">
                                  {pt.frequency}
                                </div>
                                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800 leading-relaxed">
                                  {pt.tasks.map((t, i) => (
                                    <li key={i}>{t}</li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </>
            )}

            {/* Drawer Footer */}
            {onOpenNormaReference && detailRow.normEval.category && (
              <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                <span className="text-[11px] text-slate-600">
                  Ingin melihat standar lengkap kategori ini?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const catName = detailRow.normEval.category.name;
                    setDetailRow(null);
                    onOpenNormaReference({ subTab: 'katalog-hm', search: catName });
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#064e3b] hover:bg-[#065f46] text-white text-xs font-semibold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  <BookOpen size={14} aria-hidden="true" />
                  <span>Buka di Referensi Norma</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
