import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  X,
  Wrench,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Menu,
  Terminal,
} from 'lucide-react';
import { MAINTENANCE_NORM_CATEGORIES } from '../data/maintenanceNorms';
import {
  PM_OVERHAUL_INSPECTION_NORMS,
  PM_SPARE_PART_NORMS,
  PM_PREVENTIVE_SCHEDULES,
  BBM_SOLAR_CONSUMPTION_NORMS,
  BBM_EVALUATION_GUIDE_RULES,
  VEHICLE_MAINTENANCE_NORMS,
  SOLAR_FORM_TRANSLATION_ITEMS,
  SOLAR_FORMULA_GUIDE,
  DEV_SYSTEM_FORMULAS,
} from '../data/pmReferenceNorms';

const BASE_SUB_TABS = [
  {
    id: 'katalog-hm',
    shortLabel: 'Katalog HM',
    label: 'Katalog HM Mesin',
    kicker: 'KATALOG HM MESIN',
    title: 'Katalog Norma Jam Jalan (HM) Mesin Pabrik',
    summary:
      'Standar batas jam jalan (HM) penggantian komponen, pelumasan, overhaul, dan checklist preventif untuk seluruh kategori mesin PKS, PKR, dan alat pendukung.',
  },
  {
    id: 'overhaul',
    shortLabel: 'Overhaul',
    label: 'Overhaul & Inspeksi',
    kicker: 'OVERHAUL & INSPEKSI',
    title: 'Norma Overhaul & Inspeksi Berkala (IPNKK / Kalibrasi)',
    summary:
      'Acuan batas jam jalan Top Overhaul (5.000 HM), General Overhaul (10.000 HM), serta jadwal inspeksi berkala bejana tekan, ketel uap, dan instrumen.',
  },
  {
    id: 'sparepart',
    shortLabel: 'Spare Part',
    label: 'Spare Part & Pelumas',
    kicker: 'SPARE PART & PELUMAS',
    title: 'Norma Umur Pakai Spare Part & Pelumas',
    summary:
      'Batas umur pakai komponen mekanikal dan pelumas mesin pabrik PKS dan PKR lengkap dengan klasifikasi anggaran Eksploitasi maupun Investasi.',
  },
  {
    id: 'preventif',
    shortLabel: 'Preventif',
    label: 'Preventif Berkala',
    kicker: 'PREVENTIF BERKALA',
    title: 'Jadwal Pemeliharaan Preventif Berkala per Stasiun',
    summary:
      'Checklist inspeksi dan perawatan rutin berbasis kalender (Harian, Mingguan, Bulanan, dan Tahunan) untuk setiap stasiun proses pabrik.',
  },
  {
    id: 'bbm',
    shortLabel: 'BBM Solar',
    label: 'BBM Solar & Rumusan',
    kicker: 'BBM SOLAR & RUMUSAN',
    title: 'Terjemahan Form SAP, Rumusan & Norma BBM Solar',
    summary:
      'Panduan membaca kolom ekspor SAP (SALRD / SLARC), rumusan efisiensi KM/L dan L/HM, standar konsumsi BBM Solar per kode Cost Center, dan perawatan kendaraan.',
  },
];

const DEV_SUB_TAB = {
  id: 'dev-rumusan',
  shortLabel: 'Rumusan DEV',
  label: 'Rumusan Sistem',
  badge: 'DEV',
  kicker: 'RUMUSAN SISTEM (DEV)',
  title: 'Dokumentasi Rumusan Teknis Sistem Aktif',
  summary:
    'Rumusan matematis, filter ingesti data SAP, dan aturan evaluasi yang aktif pada kode sumber aplikasi. Segmen ini hanya ditampilkan untuk akun DEV.',
};

const QUICK_FILTER_PILLS = [
  { id: 'all', label: 'Semua Fasilitas & Jadwal' },
  { id: 'pks', label: 'PKS (Pabrik Kelapa Sawit)' },
  { id: 'pkr', label: 'PKR (Pabrik Karet)' },
  { id: 'alat_kendaraan', label: 'Alat Berat & Kendaraan' },
  { id: 'bbm_solar', label: 'BBM Solar' },
  { id: 'harian', label: 'Jadwal Harian' },
  { id: 'mingguan', label: 'Jadwal Mingguan' },
  { id: 'bulanan', label: 'Jadwal Bulanan' },
  { id: 'tahunan', label: 'Jadwal Tahunan' },
];

const NORM_TYPE_LABELS = {
  all: 'Semua Tipe',
  overhaul: 'Overhaul',
  replacement: 'Penggantian',
  lubrication: 'Pelumasan',
  inspection: 'Inspeksi / Kalibrasi',
};

function formatIntervalRange(norm) {
  if (norm.minHm && norm.maxHm) {
    return `${norm.minHm.toLocaleString('id-ID')} - ${norm.maxHm.toLocaleString('id-ID')} HM`;
  }
  return `${Number(norm.intervalHm || 0).toLocaleString('id-ID')} HM`;
}

function getScrollBehavior() {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return 'auto';
  }
  return 'smooth';
}

function SourceBadge({ source }) {
  const isRkap = String(source || '').includes('RKAP 2027');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded font-mono text-[10px] font-semibold border shrink-0 ${
        isRkap
          ? 'bg-emerald-50 text-[#064e3b] border-emerald-200'
          : 'bg-slate-50 text-slate-700 border-slate-200'
      }`}
    >
      {source}
    </span>
  );
}

function CostTypeBadge({ costType }) {
  const isInv = String(costType || '').includes('Investasi');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${
        isInv
          ? 'bg-amber-50 text-amber-900 border-amber-200'
          : 'bg-slate-50 text-slate-700 border-slate-200'
      }`}
    >
      {costType}
    </span>
  );
}

function NormTypeBadge({ type }) {
  const map = {
    overhaul: { label: 'Overhaul', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
    lubrication: { label: 'Pelumasan', cls: 'bg-emerald-50 text-[#064e3b] border-emerald-200' },
    inspection: { label: 'Inspeksi', cls: 'bg-slate-100 text-slate-800 border-slate-200' },
    replacement: { label: 'Penggantian', cls: 'bg-white text-slate-700 border-slate-300' },
  };
  const cfg = map[type] || map.replacement;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export default function NormaPMReferenceView({
  initialSubTab = 'katalog-hm',
  initialSearch = '',
  standalone = false,
  isDev = false,
}) {
  const visibleSubTabs = useMemo(
    () => (isDev ? [...BASE_SUB_TABS, DEV_SUB_TAB] : BASE_SUB_TABS),
    [isDev]
  );

  const [activeSubTab, setActiveSubTab] = useState(
    initialSubTab === 'dev-rumusan' && !isDev ? 'katalog-hm' : initialSubTab
  );
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [filterPill, setFilterPill] = useState('all');
  const [hmTypeFilter, setHmTypeFilter] = useState('all');
  const [hmCostFilter, setHmCostFilter] = useState('all');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [activeAnchorId, setActiveAnchorId] = useState('');

  const [expandedCategories, setExpandedCategories] = useState(() =>
    new Set(MAINTENANCE_NORM_CATEGORIES.slice(0, 3).map((c) => c.id))
  );
  const [expandedStations, setExpandedStations] = useState(() =>
    new Set(PM_PREVENTIVE_SCHEDULES.slice(0, 2).map((s) => s.id))
  );

  const rootRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab === 'dev-rumusan' && !isDev ? 'katalog-hm' : initialSubTab);
    }
  }, [initialSubTab, isDev]);

  useEffect(() => {
    setSearchQuery(initialSearch || '');
  }, [initialSearch]);

  // Keyboard shortcuts: Ctrl/Cmd+K focuses search, Escape closes drawer or clears search focus
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.key === 'Escape') {
        if (isMobileNavOpen) {
          setIsMobileNavOpen(false);
        } else if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileNavOpen]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const scrollToTopOfSegment = useCallback(() => {
    const behavior = getScrollBehavior();
    const scrollParent = rootRef.current?.closest('main');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior });
    } else {
      rootRef.current?.scrollIntoView({ behavior, block: 'start' });
    }
  }, []);

  const handleSelectSubTab = useCallback(
    (tabId) => {
      setActiveSubTab(tabId);
      setIsMobileNavOpen(false);
      scrollToTopOfSegment();
    },
    [scrollToTopOfSegment]
  );

  const handlePillSelect = (pillId) => {
    setFilterPill(pillId);
    if (pillId === 'bbm_solar') {
      setActiveSubTab('bbm');
    } else if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(pillId)) {
      setActiveSubTab('preventif');
      setExpandedStations(new Set(PM_PREVENTIVE_SCHEDULES.map((s) => s.id)));
    } else if (pillId === 'alat_kendaraan' && (activeSubTab === 'sparepart' || activeSubTab === 'preventif')) {
      setActiveSubTab('katalog-hm');
    }
    setIsMobileNavOpen(false);
  };

  const toggleCategory = (id) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleStation = (id) => {
    setExpandedStations((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setFilterPill('all');
    setHmTypeFilter('all');
    setHmCostFilter('all');
  };

  const hasActiveFilters = Boolean(
    searchQuery || filterPill !== 'all' || hmTypeFilter !== 'all' || hmCostFilter !== 'all'
  );

  // TAB 1: Katalog HM Mesin (MAINTENANCE_NORM_CATEGORIES)
  const filteredCatalogCategories = useMemo(() => {
    return MAINTENANCE_NORM_CATEGORIES.map((cat) => {
      if (filterPill === 'pks' && cat.facilityType !== 'PKS') return null;
      if (filterPill === 'pkr' && cat.facilityType !== 'PKR') return null;
      if (filterPill === 'alat_kendaraan' && cat.id !== 'heavy_equipment' && cat.id !== 'diesel_genset') return null;
      if (filterPill === 'bbm_solar') return null;
      if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) return null;

      const filteredNorms = cat.hourNorms.filter((n) => {
        if (hmTypeFilter !== 'all' && n.type !== hmTypeFilter) return false;
        if (hmCostFilter !== 'all' && n.costType !== hmCostFilter) return false;
        if (!normalizedQuery) return true;
        const catHay = `${cat.name} ${cat.station} ${cat.facilityType}`.toLowerCase();
        const normHay = `${n.task} ${n.source} ${n.costType} ${n.intervalHm}`.toLowerCase();
        return catHay.includes(normalizedQuery) || normHay.includes(normalizedQuery);
      });

      const periodicMatch =
        normalizedQuery &&
        (cat.periodicTasks || []).some((pt) =>
          `${pt.frequency} ${pt.tasks.join(' ')}`.toLowerCase().includes(normalizedQuery)
        );

      if (filteredNorms.length === 0 && !periodicMatch) return null;

      return {
        ...cat,
        filteredNorms: filteredNorms.length > 0 ? filteredNorms : cat.hourNorms,
      };
    }).filter(Boolean);
  }, [filterPill, hmTypeFilter, hmCostFilter, normalizedQuery]);

  const totalCatalogNormItems = useMemo(
    () => filteredCatalogCategories.reduce((sum, cat) => sum + cat.filteredNorms.length, 0),
    [filteredCatalogCategories]
  );

  // TAB 2: Overhaul & Inspeksi
  const filteredOverhaul = useMemo(() => {
    return PM_OVERHAUL_INSPECTION_NORMS.filter((item) => {
      if (filterPill === 'pks' && !item.facility.includes('PKS')) return false;
      if (filterPill === 'pkr' && !item.facility.includes('PKR')) return false;
      if (filterPill === 'alat_kendaraan' && !item.facility.includes('Alat Berat') && !item.facility.includes('Kebun')) return false;
      if (filterPill === 'bbm_solar') return false;
      if (['harian', 'mingguan', 'bulanan'].includes(filterPill)) return false;
      if (filterPill === 'tahunan' && !`${item.periodicInspection} ${item.generalOverhaul}`.toLowerCase().includes('tahun')) return false;

      if (!normalizedQuery) return true;
      return `${item.group} ${item.facility} ${item.equipment} ${item.topOverhaul} ${item.generalOverhaul} ${item.periodicInspection} ${item.note}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [filterPill, normalizedQuery]);

  const overhaulGroups = useMemo(() => {
    const map = new Map();
    filteredOverhaul.forEach((row) => {
      const key = row.group || 'Lainnya';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    });
    return Array.from(map.entries()).map(([groupName, rows]) => ({
      id: `overhaul-${groupName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      groupName,
      rows,
    }));
  }, [filteredOverhaul]);

  // TAB 3: Umur Spare Part & Pelumas
  const filteredSpareParts = useMemo(() => {
    return PM_SPARE_PART_NORMS.filter((item) => {
      if (filterPill === 'pks' && item.facility !== 'PKS') return false;
      if (filterPill === 'pkr' && item.facility !== 'PKR') return false;
      if (['alat_kendaraan', 'bbm_solar', 'harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) return false;

      if (!normalizedQuery) return true;
      return `${item.facility} ${item.machine} ${item.part} ${item.action} ${item.interval} ${item.costType} ${item.note}`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [filterPill, normalizedQuery]);

  const sparePartGroups = useMemo(() => {
    const map = new Map();
    filteredSpareParts.forEach((row) => {
      const key = row.facility || 'Umum';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    });
    return Array.from(map.entries()).map(([facility, rows]) => ({
      id: `sparepart-${facility.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      facility,
      rows,
    }));
  }, [filteredSpareParts]);

  // TAB 4: Preventif Berkala
  const filteredPreventive = useMemo(() => {
    return PM_PREVENTIVE_SCHEDULES.filter((item) => {
      if (filterPill === 'pks' && !item.facility.includes('PKS')) return false;
      if (filterPill === 'pkr' && !item.facility.includes('PKR')) return false;
      if (filterPill === 'alat_kendaraan' || filterPill === 'bbm_solar') return false;

      if (!normalizedQuery) return true;
      const hay = [
        item.station,
        item.machine,
        item.facility,
        ...item.harian,
        ...item.mingguan,
        ...item.bulanan,
        ...item.tahunan,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [filterPill, normalizedQuery]);

  // TAB 5: BBM Solar, Terjemahan Form & Kendaraan
  const filteredSolarTranslations = useMemo(() => {
    if (filterPill === 'pkr' || ['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) {
      return [];
    }
    if (!normalizedQuery) return SOLAR_FORM_TRANSLATION_ITEMS;
    return SOLAR_FORM_TRANSLATION_ITEMS.filter((item) =>
      `${item.sourceForm} ${item.sapField} ${item.meaning} solar bbm rumusan terjemahan`
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [filterPill, normalizedQuery]);

  const filteredFuelNorms = useMemo(() => {
    return BBM_SOLAR_CONSUMPTION_NORMS.filter((item) => {
      if (filterPill === 'pks' && !item.unitName.toLowerCase().includes('pks')) return false;
      if (filterPill === 'pkr') return false;
      if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) return false;

      if (!normalizedQuery) return true;
      return `${item.code} ${item.unitName} ${item.category} ${item.basis} ${item.targetText} ${item.note} solar bbm`
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [filterPill, normalizedQuery]);

  const filteredVehicleMaint = useMemo(() => {
    return VEHICLE_MAINTENANCE_NORMS.filter((grp) => {
      if (filterPill === 'pks' && !grp.group.toLowerCase().includes('genset')) return false;
      if (filterPill === 'pkr') return false;
      if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) return false;

      if (!normalizedQuery) return true;
      const hay = `${grp.group} ${grp.basis} ${grp.items.map((i) => `${i.task} ${i.interval}`).join(' ')}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [filterPill, normalizedQuery]);

  // TAB 6 (DEV ONLY): Rumusan Sistem
  const filteredDevFormulas = useMemo(() => {
    if (!isDev) return [];
    if (!normalizedQuery) return DEV_SYSTEM_FORMULAS;
    return DEV_SYSTEM_FORMULAS.map((mod) => {
      const modHay = `${mod.title} ${mod.sourceFile} ${mod.scope}`.toLowerCase();
      if (modHay.includes(normalizedQuery)) return mod;
      const matchingRules = mod.rules.filter((r) =>
        `${r.name} ${r.expression} ${r.note}`.toLowerCase().includes(normalizedQuery)
      );
      if (matchingRules.length === 0) return null;
      return { ...mod, rules: matchingRules };
    }).filter(Boolean);
  }, [isDev, normalizedQuery]);

  const counts = {
    'katalog-hm': filteredCatalogCategories.length,
    overhaul: filteredOverhaul.length,
    sparepart: filteredSpareParts.length,
    preventif: filteredPreventive.length,
    bbm: filteredSolarTranslations.length + filteredFuelNorms.length + filteredVehicleMaint.length,
    'dev-rumusan': filteredDevFormulas.length,
  };

  const visibleFrequencies = useMemo(() => {
    if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) {
      return [filterPill];
    }
    return ['harian', 'mingguan', 'bulanan', 'tahunan'];
  }, [filterPill]);

  const totalAllHmRules = useMemo(
    () => MAINTENANCE_NORM_CATEGORIES.reduce((acc, c) => acc + c.hourNorms.length, 0),
    []
  );

  // Build "On This Page" TOC entries dynamically for the active segment
  const pageAnchors = useMemo(() => {
    if (activeSubTab === 'katalog-hm') {
      return filteredCatalogCategories.map((cat) => ({
        id: `norma-cat-${cat.id}`,
        label: cat.name,
        meta: `${cat.filteredNorms.length}`,
        expandKey: cat.id,
        expandType: 'category',
      }));
    }
    if (activeSubTab === 'overhaul') {
      return overhaulGroups.map((g) => ({
        id: g.id,
        label: g.groupName,
        meta: `${g.rows.length}`,
      }));
    }
    if (activeSubTab === 'sparepart') {
      return sparePartGroups.map((g) => ({
        id: g.id,
        label: `Fasilitas ${g.facility}`,
        meta: `${g.rows.length}`,
      }));
    }
    if (activeSubTab === 'preventif') {
      return filteredPreventive.map((st) => ({
        id: `norma-st-${st.id}`,
        label: st.station,
        meta: st.facility,
        expandKey: st.id,
        expandType: 'station',
      }));
    }
    if (activeSubTab === 'bbm') {
      const items = [];
      if (filteredSolarTranslations.length > 0) {
        items.push({ id: 'bbm-terjemahan', label: 'Terjemahan Form SAP' });
        items.push({ id: 'bbm-rumusan', label: 'Rumusan KM/L & L/HM' });
      }
      items.push({ id: 'bbm-status', label: 'Status Evaluasi BBM' });
      items.push({ id: 'bbm-konsumsi', label: 'Norma Konsumsi Solar', meta: `${filteredFuelNorms.length}` });
      items.push({ id: 'bbm-perawatan', label: 'Perawatan Kendaraan', meta: `${filteredVehicleMaint.length}` });
      return items;
    }
    if (activeSubTab === 'dev-rumusan' && isDev) {
      return filteredDevFormulas.map((mod) => ({
        id: `dev-mod-${mod.id}`,
        label: mod.title,
      }));
    }
    return [];
  }, [
    activeSubTab,
    filteredCatalogCategories,
    overhaulGroups,
    sparePartGroups,
    filteredPreventive,
    filteredSolarTranslations.length,
    filteredFuelNorms.length,
    filteredVehicleMaint.length,
    filteredDevFormulas,
    isDev,
  ]);

  useEffect(() => {
    setActiveAnchorId(pageAnchors[0]?.id || '');
  }, [activeSubTab, pageAnchors]);

  const handleJumpToAnchor = (anchor) => {
    if (anchor.expandType === 'category' && anchor.expandKey) {
      setExpandedCategories((prev) => {
        const next = new Set(prev);
        next.add(anchor.expandKey);
        return next;
      });
    } else if (anchor.expandType === 'station' && anchor.expandKey) {
      setExpandedStations((prev) => {
        const next = new Set(prev);
        next.add(anchor.expandKey);
        return next;
      });
    }
    setActiveAnchorId(anchor.id);
    setIsMobileNavOpen(false);
    requestAnimationFrame(() => {
      const target = document.getElementById(anchor.id);
      if (target) {
        target.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
      }
    });
  };

  const activeTabMeta = useMemo(
    () => visibleSubTabs.find((t) => t.id === activeSubTab) || visibleSubTabs[0],
    [visibleSubTabs, activeSubTab]
  );

  const activeTabIndex = visibleSubTabs.findIndex((t) => t.id === activeSubTab);
  const prevTab = activeTabIndex > 0 ? visibleSubTabs[activeTabIndex - 1] : null;
  const nextTab = activeTabIndex < visibleSubTabs.length - 1 ? visibleSubTabs[activeTabIndex + 1] : null;

  const sidebarContent = (
    <div className="space-y-6">
      {/* Group 1: Segmen Referensi */}
      <div>
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-2 px-1">
          Segmen Norma
        </div>
        <nav aria-label="Daftar segmen Norma PM" className="border-l border-slate-200 ml-1">
          {visibleSubTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleSelectSubTab(tab.id)}
                className={`w-full min-h-[40px] lg:min-h-[34px] -ml-px pl-3 pr-2 py-1.5 text-left text-[13px] border-l-2 flex items-center justify-between gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#064e3b] ${
                  active
                    ? 'border-[#064e3b] text-[#064e3b] font-semibold bg-emerald-50/40'
                    : 'border-transparent text-slate-700 hover:text-slate-900 hover:border-slate-400'
                }`}
              >
                <span className="truncate flex items-center gap-1.5">
                  <span className="truncate">{tab.label}</span>
                  {tab.badge && (
                    <span className="font-mono text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300 shrink-0">
                      {tab.badge}
                    </span>
                  )}
                </span>
                <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Group 2: Filter Fasilitas & Jadwal */}
      {activeSubTab !== 'dev-rumusan' && (
        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Filter Cepat
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] font-semibold text-red-800 hover:underline focus-visible:outline-2 focus-visible:outline-[#064e3b] rounded px-1"
              >
                Reset
              </button>
            )}
          </div>
          <div className="border-l border-slate-200 ml-1">
            {QUICK_FILTER_PILLS.map((pill) => {
              const active = filterPill === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handlePillSelect(pill.id)}
                  className={`w-full min-h-[38px] lg:min-h-[32px] -ml-px pl-3 pr-2 py-1 text-left text-[13px] border-l-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#064e3b] ${
                    active
                      ? 'border-[#064e3b] text-[#064e3b] font-semibold bg-emerald-50/40'
                      : 'border-transparent text-slate-700 hover:text-slate-900 hover:border-slate-400'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Group 3: Quick Index of Active Segment (shown when right TOC is hidden) */}
      {pageAnchors.length > 0 && (
        <div className="xl:hidden">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-2 px-1">
            Indeks {activeTabMeta.shortLabel}
          </div>
          <div className="border-l border-slate-200 ml-1">
            {pageAnchors.map((anchor) => {
              const isActive = activeAnchorId === anchor.id;
              return (
                <button
                  key={anchor.id}
                  type="button"
                  onClick={() => handleJumpToAnchor(anchor)}
                  className={`w-full min-h-[36px] lg:min-h-[30px] -ml-px pl-3 pr-2 py-1 text-left text-xs border-l-2 flex items-center justify-between gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#064e3b] ${
                    isActive
                      ? 'border-[#064e3b] text-[#064e3b] font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-400'
                  }`}
                >
                  <span className="truncate">{anchor.label}</span>
                  {anchor.meta && (
                    <span className="font-mono text-[10px] text-slate-600 tabular-nums shrink-0">
                      {anchor.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const shellClass = standalone
    ? 'bg-white min-h-full text-slate-900'
    : 'bg-white rounded-2xl border border-slate-200 overflow-hidden text-slate-900';

  return (
    <div ref={rootRef} className={shellClass}>
      {/* ─── NETRA-INSPIRED PROFESSIONAL STICKY SUB-HEADER ─── */}
      <div
        role="region"
        aria-label="Sub-header Referensi Norma PM"
        className={`${standalone ? 'sticky top-0 z-30' : 'relative z-20'} bg-white border-b border-slate-200`}
      >
        <div className="px-4 sm:px-6 h-[54px] flex items-center justify-between gap-3 sm:gap-5">
          {/* Left: Mobile Drawer Trigger + Brand Module Mark */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              aria-label="Buka navigasi dan filter Norma PM"
              aria-expanded={isMobileNavOpen}
              className="lg:hidden min-h-[44px] px-2.5 -ml-1 inline-flex items-center gap-1.5 rounded-lg border border-[#8492a6] bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
            >
              <Menu size={15} aria-hidden="true" />
              <span>Indeks</span>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-6 h-6 rounded-[5px] bg-[#064e3b] text-white font-mono text-[10px] font-bold inline-flex items-center justify-center shrink-0"
              >
                PM
              </span>
              <span className="text-sm font-bold text-slate-900 tracking-tight whitespace-nowrap">
                Norma PM
              </span>
              <span className="hidden sm:inline-block h-4 w-px bg-slate-200" aria-hidden="true" />
              <span className="hidden sm:inline font-mono text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                RKAP 2027
              </span>
            </div>
          </div>

          {/* Right: Compact Ctrl+K Search + Horizontal Editorial Segment Links */}
          <div className="flex items-center justify-end gap-3 sm:gap-5 flex-1 min-w-0">
            <div className="relative w-full max-w-[230px] sm:max-w-[260px]">
              <label htmlFor="norma-pm-search" className="sr-only">
                Cari mesin, spare part, SALRD, atau kode norma
              </label>
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-600"
              />
              <input
                ref={searchInputRef}
                id="norma-pm-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari norma..."
                className="w-full h-[36px] pl-8 pr-8 sm:pr-14 rounded-lg border border-[#8492a6] bg-slate-50/70 text-xs text-slate-900 placeholder:text-slate-600 hover:bg-white focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#064e3b]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[28px] min-w-[28px] inline-flex items-center justify-center rounded text-slate-600 hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 bg-white border border-slate-300 rounded">
                  Ctrl K
                </kbd>
              )}
            </div>

            {/* Clean Editorial Horizontal Sub-Header Nav (xl+) */}
            <div
              role="tablist"
              aria-label="Segmen Referensi Norma Plant Maintenance"
              className="hidden xl:flex items-center gap-5 shrink-0"
            >
              {visibleSubTabs.map((tab) => {
                const active = activeSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectSubTab(tab.id)}
                    className={`h-[54px] inline-flex items-center gap-1.5 text-[13px] border-b-2 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#064e3b] ${
                      active
                        ? 'border-[#064e3b] text-[#064e3b] font-semibold'
                        : 'border-transparent text-slate-600 font-medium hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <span>{tab.shortLabel}</span>
                    {tab.badge && (
                      <span className="font-mono text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300">
                        {tab.badge}
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                      {counts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tablet & Mobile Horizontal Hairline Segment Strip (< lg) */}
        <div
          role="tablist"
          aria-label="Pilih segmen Norma PM"
          className="lg:hidden border-t border-slate-100 px-4 sm:px-6 flex items-center gap-5 overflow-x-auto no-scrollbar bg-white"
        >
          {visibleSubTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectSubTab(tab.id)}
                className={`min-h-[44px] shrink-0 inline-flex items-center gap-1.5 text-xs border-b-2 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#064e3b] ${
                  active
                    ? 'border-[#064e3b] text-[#064e3b] font-semibold'
                    : 'border-transparent text-slate-600 font-medium hover:text-slate-900'
                }`}
              >
                <span>{tab.shortLabel}</span>
                {tab.badge && (
                  <span className="font-mono text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300">
                    {tab.badge}
                  </span>
                )}
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── MOBILE / TABLET SLIDE-OVER SIDEBAR DRAWER ─── */}
      {isMobileNavOpen && (
        <div
          className="fixed inset-0 z-[120] lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi dan Filter Norma PM"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setIsMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col shadow-xl">
            <div className="px-4 h-[54px] border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-[5px] bg-[#064e3b] text-white font-mono text-[10px] font-bold inline-flex items-center justify-center"
                >
                  PM
                </span>
                <span className="text-sm font-bold text-slate-900">Indeks Norma PM</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileNavOpen(false)}
                aria-label="Tutup panel indeks"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{sidebarContent}</div>
          </aside>
        </div>
      )}

      {/* ─── THREE-COLUMN DOCUMENTATION WORKSPACE ─── */}
      <div className="flex items-start w-full">
        {/* Column 1: Left Documentation Sidebar (lg+) */}
        <aside
          aria-label="Sidebar navigasi Norma PM"
          className={`hidden lg:block w-64 shrink-0 border-r border-slate-200 px-4 py-7 ${
            standalone ? 'sticky top-[55px] h-[calc(100dvh-119px)] overflow-y-auto' : ''
          }`}
        >
          {sidebarContent}
        </aside>

        {/* Column 2: Main Editorial Reading & Data Canvas */}
        <div className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 xl:px-12 py-7 sm:py-9">
          <div className="max-w-[920px] mx-auto">
            {/* Editorial Section Header (Netra-style, flat on white canvas) */}
            <header className="pb-6 border-b border-slate-200 space-y-2.5">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#064e3b]">
                {activeTabMeta.kicker}
              </div>
              <h2 className="text-[clamp(1.375rem,2.4vw,1.875rem)] font-bold text-slate-900 tracking-tight leading-tight">
                {activeTabMeta.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                {activeTabMeta.summary}
              </p>

              {/* Inline Real Data Inventory Strip */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 pt-2 font-mono text-[11px] text-slate-600 tabular-nums">
                <span>
                  <strong className="text-slate-900">{MAINTENANCE_NORM_CATEGORIES.length}</strong> kategori mesin ({totalAllHmRules} norma HM)
                </span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span>
                  <strong className="text-slate-900">{PM_SPARE_PART_NORMS.length}</strong> item spare part
                </span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span>
                  <strong className="text-slate-900">{PM_PREVENTIVE_SCHEDULES.length}</strong> stasiun preventif
                </span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span>
                  <strong className="text-slate-900">{BBM_SOLAR_CONSUMPTION_NORMS.length}</strong> norma BBM Solar
                </span>
              </div>
            </header>

            {/* Active Filter Context Bar (when searching or filtering) */}
            {hasActiveFilters && (
              <div className="py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-slate-700">
                  <span>Filter aktif:</span>
                  {filterPill !== 'all' && (
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-[#064e3b] border border-emerald-200">
                      {QUICK_FILTER_PILLS.find((p) => p.id === filterPill)?.label}
                    </span>
                  )}
                  {normalizedQuery && (
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      &quot;{searchQuery.trim()}&quot;
                    </span>
                  )}
                  {hmTypeFilter !== 'all' && activeSubTab === 'katalog-hm' && (
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      {NORM_TYPE_LABELS[hmTypeFilter]}
                    </span>
                  )}
                  {hmCostFilter !== 'all' && activeSubTab === 'katalog-hm' && (
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      {hmCostFilter}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  Reset Filter
                </button>
              </div>
            )}

            {/* ─── SUB-TAB 1: KATALOG HM MESIN ─── */}
            {activeSubTab === 'katalog-hm' && (
              <div className="pt-5">
                <div className="pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700">
                    Menampilkan{' '}
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {filteredCatalogCategories.length}
                    </span>{' '}
                    kategori mesin (
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {totalCatalogNormItems}
                    </span>{' '}
                    norma HM aktif pada evaluasi Monitoring HM)
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="hm-ref-type" className="sr-only">
                      Filter jenis tindakan
                    </label>
                    <select
                      id="hm-ref-type"
                      value={hmTypeFilter}
                      onChange={(e) => setHmTypeFilter(e.target.value)}
                      className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-md border border-[#8492a6] bg-white text-xs font-medium text-slate-800 hover:border-slate-600 focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      {Object.entries(NORM_TYPE_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>

                    <label htmlFor="hm-ref-cost" className="sr-only">
                      Filter jenis biaya
                    </label>
                    <select
                      id="hm-ref-cost"
                      value={hmCostFilter}
                      onChange={(e) => setHmCostFilter(e.target.value)}
                      className="min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-md border border-[#8492a6] bg-white text-xs font-medium text-slate-800 hover:border-slate-600 focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      <option value="all">Semua Biaya</option>
                      <option value="Eksploitasi">Eksploitasi</option>
                      <option value="Investasi">Investasi</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setExpandedCategories(new Set(filteredCatalogCategories.map((c) => c.id)))}
                      className="min-h-[40px] sm:min-h-[34px] px-3 py-1 rounded-md border border-[#8492a6] bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      Buka Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedCategories(new Set())}
                      className="min-h-[40px] sm:min-h-[34px] px-3 py-1 rounded-md border border-[#8492a6] bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      Tutup Semua
                    </button>
                  </div>
                </div>

                {filteredCatalogCategories.length === 0 ? (
                  <EmptyFilterState onReset={resetFilters} />
                ) : (
                  <div className="divide-y divide-slate-200">
                    {filteredCatalogCategories.map((cat) => {
                      const isOpen = expandedCategories.has(cat.id) || Boolean(normalizedQuery);
                      const investCount = cat.filteredNorms.filter((n) => n.costType === 'Investasi').length;
                      const sectionId = `norma-cat-${cat.id}`;
                      return (
                        <section key={cat.id} id={sectionId} className="scroll-mt-24 py-1">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => {
                              toggleCategory(cat.id);
                              setActiveAnchorId(sectionId);
                            }}
                            className="w-full min-h-[54px] py-3.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  {cat.facilityType}
                                </span>
                                <h3 className="text-[15px] font-bold text-slate-900">{cat.name}</h3>
                                <span className="font-mono text-[11px] font-semibold text-[#064e3b] tabular-nums">
                                  {cat.filteredNorms.length} norma
                                </span>
                                {investCount > 0 && (
                                  <span className="font-mono text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded tabular-nums">
                                    {investCount} Investasi
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">{cat.station}</p>
                            </div>
                            <span className="p-1 text-slate-600 shrink-0">
                              {isOpen ? (
                                <ChevronDown size={16} aria-hidden="true" />
                              ) : (
                                <ChevronRight size={16} aria-hidden="true" />
                              )}
                            </span>
                          </button>

                          {isOpen && (
                            <div className="pb-6 pt-1 space-y-4">
                              <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
                                <table className="w-full text-left border-collapse">
                                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                                    <tr>
                                      <th className="py-2.5 px-4 text-left font-bold">Tindakan &amp; Komponen</th>
                                      <th className="py-2.5 px-3 w-28 text-left font-bold">Kategori</th>
                                      <th className="py-2.5 px-3 w-36 text-right font-bold">Interval HM</th>
                                      <th className="py-2.5 px-3 w-28 text-left font-bold">Biaya</th>
                                      <th className="py-2.5 px-4 w-40 text-left font-bold">Acuan</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 text-xs">
                                    {cat.filteredNorms.map((n) => (
                                      <tr key={n.id} className="hover:bg-slate-50/70">
                                        <td className="py-2.5 px-4 font-medium text-slate-900">
                                          {n.task}
                                          {n.isMajorAssetLife && (
                                            <span className="ml-2 font-mono text-[10px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                              Umur Aset
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <NormTypeBadge type={n.type} />
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#064e3b] tabular-nums whitespace-nowrap">
                                          {formatIntervalRange(n)}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <CostTypeBadge costType={n.costType} />
                                        </td>
                                        <td className="py-2.5 px-4">
                                          <SourceBadge source={n.source} />
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                                {cat.filteredNorms.map((n) => (
                                  <div key={n.id} className="p-3.5 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="text-xs font-semibold text-slate-900">{n.task}</span>
                                      <span className="font-mono text-xs font-bold text-[#064e3b] shrink-0 tabular-nums">
                                        {formatIntervalRange(n)}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <NormTypeBadge type={n.type} />
                                      <CostTypeBadge costType={n.costType} />
                                      <SourceBadge source={n.source} />
                                    </div>
                                  </div>
                                ))}
                              </div>

                              {cat.periodicTasks && cat.periodicTasks.length > 0 && (
                                <div className="pt-2">
                                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-2.5 flex items-center gap-1.5">
                                    <Wrench size={12} aria-hidden="true" className="text-[#064e3b]" />
                                    <span>Checklist Preventif Periodik ({cat.name})</span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200 pt-3">
                                    {cat.periodicTasks.map((pt) => (
                                      <div key={pt.frequency} className="space-y-1.5">
                                        <div className="font-mono text-[10px] font-bold uppercase text-[#064e3b]">
                                          {pt.frequency}
                                        </div>
                                        <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 leading-relaxed">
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
                          )}
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ─── SUB-TAB 2: OVERHAUL & INSPEKSI ─── */}
            {activeSubTab === 'overhaul' && (
              <div className="pt-5 space-y-8">
                <div className="text-xs text-slate-700 pb-3 border-b border-slate-200 flex items-center justify-between">
                  <span>
                    Menampilkan <strong className="font-mono text-slate-900 tabular-nums">{filteredOverhaul.length}</strong> standar overhaul &amp; inspeksi
                  </span>
                </div>

                {overhaulGroups.length === 0 ? (
                  <EmptyFilterState onReset={resetFilters} />
                ) : (
                  overhaulGroups.map((grp) => (
                    <section key={grp.id} id={grp.id} className="scroll-mt-24 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-900">{grp.groupName}</h3>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {grp.rows.length} item
                        </span>
                      </div>

                      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                            <tr>
                              <th className="py-2.5 px-4 text-left font-bold">Unit / Peralatan</th>
                              <th className="py-2.5 px-3 w-40 text-left font-bold">Top Overhaul</th>
                              <th className="py-2.5 px-3 w-44 text-left font-bold">General Overhaul</th>
                              <th className="py-2.5 px-3 text-left font-bold">Inspeksi Berkala</th>
                              <th className="py-2.5 px-4 w-32 text-left font-bold">Acuan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {grp.rows.map((row) => (
                              <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                                <td className="py-3 px-4">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-slate-900">{row.equipment}</span>
                                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                      {row.facility}
                                    </span>
                                  </div>
                                  {row.note && <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{row.note}</p>}
                                </td>
                                <td className="py-3 px-3 font-mono font-semibold text-slate-900 tabular-nums">
                                  {row.topOverhaul}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-[#064e3b] tabular-nums">
                                  {row.generalOverhaul}
                                </td>
                                <td className="py-3 px-3 text-slate-700 leading-relaxed">
                                  {row.periodicInspection}
                                </td>
                                <td className="py-3 px-4">
                                  <SourceBadge source={row.source} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {grp.rows.map((row) => (
                          <div key={row.id} className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="text-sm font-bold text-slate-900">{row.equipment}</h4>
                                <span className="text-[11px] text-slate-600">{row.facility}</span>
                              </div>
                              <SourceBadge source={row.source} />
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded border border-slate-200">
                              <div>
                                <span className="block text-[10px] font-mono uppercase text-slate-600">Top Overhaul</span>
                                <span className="font-mono font-semibold text-slate-900">{row.topOverhaul}</span>
                              </div>
                              <div>
                                <span className="block text-[10px] font-mono uppercase text-slate-600">General Overhaul</span>
                                <span className="font-mono font-bold text-[#064e3b]">{row.generalOverhaul}</span>
                              </div>
                            </div>
                            <p className="text-xs text-slate-700 leading-relaxed">{row.periodicInspection}</p>
                            {row.note && <p className="text-[11px] text-slate-600">{row.note}</p>}
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            )}

            {/* ─── SUB-TAB 3: UMUR SPARE PART & PELUMAS ─── */}
            {activeSubTab === 'sparepart' && (
              <div className="pt-5 space-y-8">
                <div className="text-xs text-slate-700 pb-3 border-b border-slate-200 flex items-center justify-between">
                  <span>
                    Menampilkan <strong className="font-mono text-slate-900 tabular-nums">{filteredSpareParts.length}</strong> item umur pakai spare part &amp; pelumas
                  </span>
                </div>

                {sparePartGroups.length === 0 ? (
                  <EmptyFilterState onReset={resetFilters} />
                ) : (
                  sparePartGroups.map((grp) => (
                    <section key={grp.id} id={grp.id} className="scroll-mt-24 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-900">Fasilitas {grp.facility}</h3>
                        <span className="font-mono text-xs text-slate-600 tabular-nums">
                          {grp.rows.length} item
                        </span>
                      </div>

                      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                            <tr>
                              <th className="py-2.5 px-4 w-44 text-left font-bold">Mesin / Instalasi</th>
                              <th className="py-2.5 px-3 text-left font-bold">Komponen &amp; Tindakan</th>
                              <th className="py-2.5 px-3 w-36 text-right font-bold">Interval HM</th>
                              <th className="py-2.5 px-3 w-28 text-left font-bold">Biaya</th>
                              <th className="py-2.5 px-4 w-32 text-left font-bold">Acuan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {grp.rows.map((row) => (
                              <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                                <td className="py-3 px-4 font-semibold text-slate-900">{row.machine}</td>
                                <td className="py-3 px-3">
                                  <div className="font-semibold text-slate-900">{row.part}</div>
                                  <div className="text-slate-700 mt-0.5">{row.action}</div>
                                  {row.note && <div className="text-[11px] text-slate-600 mt-0.5">{row.note}</div>}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-bold text-[#064e3b] tabular-nums whitespace-nowrap">
                                  {row.interval}
                                </td>
                                <td className="py-3 px-3">
                                  <CostTypeBadge costType={row.costType} />
                                </td>
                                <td className="py-3 px-4">
                                  <SourceBadge source={row.source} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {grp.rows.map((row) => (
                          <div key={row.id} className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-xs font-semibold text-slate-600">{row.machine}</span>
                                <h4 className="text-sm font-bold text-slate-900 mt-0.5">{row.part}</h4>
                              </div>
                              <span className="font-mono text-xs font-bold text-[#064e3b] shrink-0 tabular-nums">
                                {row.interval}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700">{row.action}</p>
                            {row.note && <p className="text-[11px] text-slate-600">{row.note}</p>}
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <CostTypeBadge costType={row.costType} />
                              <SourceBadge source={row.source} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            )}

            {/* ─── SUB-TAB 4: PREVENTIF BERKALA ─── */}
            {activeSubTab === 'preventif' && (
              <div className="pt-5">
                <div className="pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700">
                    Menampilkan{' '}
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {filteredPreventive.length}
                    </span>{' '}
                    kelompok stasiun / mesin
                    {['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill) && (
                      <span className="ml-1.5 font-mono font-semibold text-[#064e3b]">
                        (Fokus: {filterPill.toUpperCase()})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedStations(new Set(filteredPreventive.map((s) => s.id)))}
                      className="min-h-[40px] sm:min-h-[34px] px-3 py-1 rounded-md border border-[#8492a6] bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      Buka Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedStations(new Set())}
                      className="min-h-[40px] sm:min-h-[34px] px-3 py-1 rounded-md border border-[#8492a6] bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-medium text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      Tutup Semua
                    </button>
                  </div>
                </div>

                {filteredPreventive.length === 0 ? (
                  <EmptyFilterState onReset={resetFilters} />
                ) : (
                  <div className="divide-y divide-slate-200">
                    {filteredPreventive.map((group) => {
                      const isOpen = expandedStations.has(group.id) || Boolean(normalizedQuery);
                      const sectionId = `norma-st-${group.id}`;
                      return (
                        <section key={group.id} id={sectionId} className="scroll-mt-24 py-1">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => {
                              toggleStation(group.id);
                              setActiveAnchorId(sectionId);
                            }}
                            className="w-full min-h-[54px] py-3.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  {group.facility}
                                </span>
                                <h3 className="text-[15px] font-bold text-slate-900">{group.station}</h3>
                                <SourceBadge source={group.source} />
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">{group.machine}</p>
                            </div>
                            <span className="p-1 text-slate-600 shrink-0">
                              {isOpen ? (
                                <ChevronDown size={16} aria-hidden="true" />
                              ) : (
                                <ChevronRight size={16} aria-hidden="true" />
                              )}
                            </span>
                          </button>

                          {isOpen && (
                            <div className="pb-6 pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                              {visibleFrequencies.map((freq) => {
                                const tasks = group[freq] || [];
                                if (tasks.length === 0) return null;
                                const labelMap = {
                                  harian: 'Pemeliharaan Harian',
                                  mingguan: 'Pemeliharaan Mingguan',
                                  bulanan: 'Pemeliharaan Bulanan (1 / 3 / 6 Bln)',
                                  tahunan: 'Pemeliharaan Tahunan (1 / 2 / 4 Thn)',
                                };
                                return (
                                  <div key={freq} className="p-4 rounded-lg bg-slate-50/80 border border-slate-200 space-y-2">
                                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#064e3b]">
                                      {labelMap[freq]}
                                    </div>
                                    <ul className="space-y-1.5 text-xs text-slate-800 list-disc pl-4 leading-relaxed">
                                      {tasks.map((t, i) => (
                                        <li key={i}>{t}</li>
                                      ))}
                                    </ul>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ─── SUB-TAB 5: BBM SOLAR, TERJEMAHAN FORM & RUMUSAN ─── */}
            {activeSubTab === 'bbm' && (
              <div className="pt-6 space-y-10">
                {/* Seksi 1: Terjemahan Form SAP */}
                {filteredSolarTranslations.length > 0 && (
                  <section id="bbm-terjemahan" className="scroll-mt-24 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Terjemahan Kolom Form SAP (SALRD / SLARC)
                        </h3>
                        <p className="text-xs text-slate-600 mt-1">
                          Arti kolom ekspor SAP dan aturan penerapan pada modul Logbook Kendaraan.
                        </p>
                      </div>
                      {isDev && (
                        <button
                          type="button"
                          onClick={() => handleSelectSubTab('dev-rumusan')}
                          className="min-h-[36px] px-3 py-1 rounded-md border border-[#8492a6] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                        >
                          <Terminal size={13} aria-hidden="true" />
                          <span>Lihat Rumusan Teknis DEV</span>
                        </button>
                      )}
                    </div>

                    <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                          <tr>
                            <th className="py-2.5 px-4 w-40 text-left font-bold">Sumber Form</th>
                            <th className="py-2.5 px-4 w-64 text-left font-bold">Kolom / Kode SAP</th>
                            <th className="py-2.5 px-4 text-left font-bold">Terjemahan &amp; Aturan Penerapan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredSolarTranslations.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                              <td className="py-3 px-4">
                                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#064e3b] border border-emerald-200">
                                  {row.sourceForm}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-mono font-semibold text-slate-900">{row.sapField}</td>
                              <td className="py-3 px-4 text-slate-700 leading-relaxed">{row.meaning}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {filteredSolarTranslations.map((row) => (
                        <div key={row.id} className="p-3.5 space-y-1.5">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#064e3b] border border-emerald-200">
                            {row.sourceForm}
                          </span>
                          <div className="font-mono text-xs font-bold text-slate-900">{row.sapField}</div>
                          <p className="text-xs text-slate-700 leading-relaxed">{row.meaning}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Seksi 2: Rumusan Perhitungan KM/L vs L/HM */}
                {filteredSolarTranslations.length > 0 && (
                  <section id="bbm-rumusan" className="scroll-mt-24 pt-8 border-t border-slate-200 space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Rumusan Efisiensi KM/L &amp; L/HM</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Formula rasio konsumsi bahan bakar yang dipakai untuk evaluasi kendaraan dan alat berat.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {SOLAR_FORMULA_GUIDE.map((fg) => (
                        <div key={fg.id} className="rounded-lg border border-slate-200 p-4 space-y-3 bg-white">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#064e3b] text-white">
                              Basis Ukur: {fg.basis}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-600">{fg.direction}</span>
                          </div>
                          <p className="text-xs text-slate-700">
                            Berlaku untuk: <strong className="text-slate-900">{fg.units}</strong>
                          </p>
                          <div className="px-3 py-2.5 rounded-md bg-slate-900 text-emerald-100 font-mono text-xs font-semibold overflow-x-auto">
                            {fg.formulaText}
                          </div>
                          <ul className="space-y-1.5 text-xs text-slate-800">
                            {fg.thresholds.map((th) => (
                              <li key={th.label} className="flex items-baseline gap-2">
                                <span className="font-mono text-[10px] font-bold uppercase text-[#064e3b] w-28 shrink-0">
                                  {th.label}
                                </span>
                                <span>{th.rule}</span>
                              </li>
                            ))}
                          </ul>
                          <p className="text-[11px] text-slate-700 pt-2 border-t border-slate-100 font-mono">
                            {fg.example}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Seksi 3: Status Evaluasi BBM Solar */}
                <section id="bbm-status" className="scroll-mt-24 pt-8 border-t border-slate-200 space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Panduan Status Evaluasi BBM Solar
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Arti setiap status evaluasi pada modul Logbook Kendaraan Regional 5.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {BBM_EVALUATION_GUIDE_RULES.map((item) => (
                      <div key={item.status} className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200 space-y-1.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${item.badgeClass}`}>
                          {item.status}
                        </span>
                        <p className="text-xs text-slate-700 leading-relaxed">{item.rule}</p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Seksi 4: Norma Konsumsi BBM Solar per Jenis Unit */}
                <section id="bbm-konsumsi" className="scroll-mt-24 pt-8 border-t border-slate-200 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Norma Konsumsi BBM Solar per Jenis Unit
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Kode 3 huruf mengikuti pola Cost Center SAP karakter ke-5 s.d. ke-7 (MID(5,3)) pada tab Evaluasi BBM (Solar).
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {filteredFuelNorms.length} kategori
                    </span>
                  </div>

                  {filteredFuelNorms.length === 0 ? (
                    <EmptyFilterState onReset={resetFilters} />
                  ) : (
                    <>
                      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-left border-collapse">
                          <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                            <tr>
                              <th className="py-2.5 px-3.5 w-24 text-left font-bold">Kode CC</th>
                              <th className="py-2.5 px-3.5 text-left font-bold">Jenis Unit / Alat</th>
                              <th className="py-2.5 px-3 w-24 text-left font-bold">Basis</th>
                              <th className="py-2.5 px-3 w-44 text-left font-bold">Target Efisien</th>
                              <th className="py-2.5 px-3 w-36 text-left font-bold">Waspada (10%)</th>
                              <th className="py-2.5 px-3 w-32 text-left font-bold">Batas Boros</th>
                              <th className="py-2.5 px-3.5 w-36 text-left font-bold">Acuan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {filteredFuelNorms.map((row) => (
                              <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                                <td className="py-3 px-3.5 font-mono font-bold text-slate-900">{row.code}</td>
                                <td className="py-3 px-3.5">
                                  <div className="font-semibold text-slate-900">{row.unitName}</div>
                                  <div className="text-[11px] text-slate-600">{row.category}</div>
                                  {row.note && <div className="text-[11px] text-slate-700 mt-0.5">{row.note}</div>}
                                </td>
                                <td className="py-3 px-3 font-mono font-semibold text-slate-800">{row.basis}</td>
                                <td className="py-3 px-3 font-mono font-bold text-[#064e3b] tabular-nums">{row.targetText}</td>
                                <td className="py-3 px-3 font-mono text-amber-900 font-semibold tabular-nums">{row.warningText}</td>
                                <td className="py-3 px-3 font-mono text-red-800 font-bold tabular-nums">{row.borosText}</td>
                                <td className="py-3 px-3.5">
                                  <SourceBadge source={row.source} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
                        {filteredFuelNorms.map((row) => (
                          <div key={row.id} className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 mr-2">
                                  {row.code}
                                </span>
                                <span className="text-xs font-semibold text-slate-600">{row.basis}</span>
                                <h4 className="text-sm font-bold text-slate-900 mt-1">{row.unitName}</h4>
                              </div>
                              <SourceBadge source={row.source} />
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2.5 rounded border border-slate-200 font-mono">
                              <div>
                                <span className="block text-[10px] text-slate-600">Target</span>
                                <span className="font-bold text-[#064e3b]">{row.targetText}</span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-slate-600">Waspada</span>
                                <span className="font-semibold text-amber-900">{row.warningText}</span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-slate-600">Boros</span>
                                <span className="font-bold text-red-800">{row.borosText}</span>
                              </div>
                            </div>
                            {row.note && <p className="text-[11px] text-slate-700">{row.note}</p>}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>

                {/* Seksi 5: Norma Perawatan Berkala Genset, Pompa Air, Alat Berat & Kendaraan */}
                <section id="bbm-perawatan" className="scroll-mt-24 pt-8 border-t border-slate-200 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Norma Perawatan Berkala Genset, Pompa Air, Alat Berat &amp; Kendaraan
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Jadwal penggantian oli, filter, hidrolik, ban, serta Top dan General Overhaul berbasis HM atau KM.
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {filteredVehicleMaint.length} kelompok
                    </span>
                  </div>

                  {filteredVehicleMaint.length === 0 ? (
                    <EmptyFilterState onReset={resetFilters} />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredVehicleMaint.map((grp) => (
                        <div key={grp.id} className="rounded-lg border border-slate-200 overflow-hidden bg-white">
                          <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2">
                            <div>
                              <h4 className="text-sm font-bold text-slate-900">{grp.group}</h4>
                              <span className="font-mono text-[11px] text-slate-600">Basis Ukur: {grp.basis}</span>
                            </div>
                            <SourceBadge source={grp.source} />
                          </div>
                          <ul className="divide-y divide-slate-100 text-xs">
                            {grp.items.map((it, idx) => (
                              <li key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3">
                                <span className="text-slate-700 font-medium">{it.task}</span>
                                <span className="font-mono font-bold text-[#064e3b] shrink-0 tabular-nums">
                                  {it.interval}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ─── SUB-TAB 6 (KHUSUS DEV): RUMUSAN TEKNIS SISTEM ─── */}
            {isDev && activeSubTab === 'dev-rumusan' && (
              <div className="pt-6 space-y-8">
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-700 leading-relaxed">
                    Dokumentasi kode rumusan matematis, filter ingesti SAP, dan aturan evaluasi aktif. Hanya tampil untuk akun <span className="font-mono font-bold text-slate-900">DEV</span>.
                  </div>
                  <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded bg-slate-900 text-emerald-100 shrink-0 tabular-nums">
                    {filteredDevFormulas.length} modul aktif
                  </span>
                </div>

                {filteredDevFormulas.length === 0 ? (
                  <EmptyFilterState onReset={resetFilters} />
                ) : (
                  filteredDevFormulas.map((mod) => (
                    <section key={mod.id} id={`dev-mod-${mod.id}`} className="scroll-mt-24 space-y-4 pb-8 border-b border-slate-200 last:border-b-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">{mod.title}</h3>
                          <p className="text-xs text-slate-600 mt-0.5">{mod.scope}</p>
                        </div>
                        <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-900 text-emerald-100">
                          {mod.sourceFile}
                        </span>
                      </div>

                      <div className="space-y-4">
                        {mod.rules.map((rule) => (
                          <div key={rule.name} className="space-y-2">
                            <div className="text-xs font-bold text-slate-900">{rule.name}</div>
                            <pre className="p-3.5 rounded-lg bg-slate-900 text-emerald-100 font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre">
                              <code>{rule.expression}</code>
                            </pre>
                            <p className="text-xs text-slate-700 leading-relaxed">{rule.note}</p>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            )}

            {/* ─── BOTTOM PREVIOUS / NEXT SEGMENT PAGER (NETRA STYLE) ─── */}
            <nav
              aria-label="Navigasi antar segmen Norma PM"
              className="mt-12 pt-6 border-t border-slate-200 flex items-center justify-between gap-4"
            >
              {prevTab ? (
                <button
                  type="button"
                  onClick={() => handleSelectSubTab(prevTab.id)}
                  className="min-h-[44px] px-3 py-2 -ml-3 rounded-lg inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-[#064e3b] hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span className="text-slate-600 font-normal">Sebelumnya</span>
                  <span className="text-slate-900 font-semibold">{prevTab.label}</span>
                </button>
              ) : (
                <span />
              )}

              {nextTab ? (
                <button
                  type="button"
                  onClick={() => handleSelectSubTab(nextTab.id)}
                  className="min-h-[44px] px-3 py-2 -mr-3 rounded-lg inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-[#064e3b] hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ml-auto"
                >
                  <span className="text-slate-600 font-normal">{nextTab.label}</span>
                  <span className="text-slate-900 font-semibold">Berikutnya</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <span />
              )}
            </nav>
          </div>
        </div>

        {/* Column 3: Right "On This Page" TOC Rail (xl+) */}
        <aside
          aria-label="Pada halaman ini"
          className={`hidden xl:block w-56 shrink-0 pr-6 pl-4 py-8 ${
            standalone ? 'sticky top-[55px] h-[calc(100dvh-119px)] overflow-y-auto' : ''
          }`}
        >
          {pageAnchors.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-900 mb-3">Pada halaman ini</div>
              <ul className="border-l border-slate-200 space-y-0.5">
                {pageAnchors.map((anchor) => {
                  const isActive = activeAnchorId === anchor.id;
                  return (
                    <li key={anchor.id}>
                      <button
                        type="button"
                        onClick={() => handleJumpToAnchor(anchor)}
                        className={`w-full -ml-px pl-3 py-1.5 text-left text-xs border-l-2 flex items-center justify-between gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#064e3b] ${
                          isActive
                            ? 'border-[#064e3b] text-[#064e3b] font-semibold'
                            : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-400'
                        }`}
                      >
                        <span className="truncate">{anchor.label}</span>
                        {anchor.meta && (
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                            {anchor.meta}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="mt-8 pt-5 border-t border-slate-200 space-y-1.5 text-[11px] text-slate-600 leading-relaxed">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
              Prioritas Acuan
            </div>
            <p>
              Standar utama: <strong className="text-slate-900">RKAP 2027</strong> (Bidang Tekpol).
            </p>
            <p>
              Pelengkap periodik: <strong className="text-slate-900">Norma Tekpol</strong> (PDK Bidang Teknik).
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function EmptyFilterState({ onReset }) {
  return (
    <div className="py-12 px-4 text-center space-y-3 border-b border-slate-200">
      <p className="text-sm font-bold text-slate-900">Tidak ada norma yang cocok dengan filter atau pencarian</p>
      <p className="text-xs text-slate-600 max-w-md mx-auto">
        Ubah kata kunci pencarian atau pilih filter &quot;Semua Fasilitas &amp; Jadwal&quot; untuk melihat seluruh standar Plant Maintenance.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-md border border-[#8492a6] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
      >
        Reset Filter &amp; Pencarian
      </button>
    </div>
  );
}
