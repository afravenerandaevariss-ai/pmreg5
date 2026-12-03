import { useState, useMemo, useEffect } from 'react';
import {
  Search,
  X,
  Wrench,
  Calendar,
  Fuel,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Info,
  Cog,
  Gauge,
  Terminal,
  Calculator,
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
  { id: 'katalog-hm', label: 'Katalog HM Mesin', icon: Gauge },
  { id: 'overhaul', label: 'Overhaul & Inspeksi', icon: ShieldCheck },
  { id: 'sparepart', label: 'Spare Part & Pelumas', icon: Cog },
  { id: 'preventif', label: 'Preventif Berkala', icon: Calendar },
  { id: 'bbm', label: 'BBM Solar & Rumusan', icon: Fuel },
];

const DEV_SUB_TAB = { id: 'dev-rumusan', label: 'Rumusan Sistem', badge: 'DEV', icon: Terminal };

const QUICK_FILTER_PILLS = [
  { id: 'all', label: 'Semua' },
  { id: 'pks', label: 'PKS' },
  { id: 'pkr', label: 'PKR' },
  { id: 'alat_kendaraan', label: 'Alat Berat & Kendaraan' },
  { id: 'bbm_solar', label: 'BBM Solar' },
  { id: 'harian', label: 'Harian' },
  { id: 'mingguan', label: 'Mingguan' },
  { id: 'bulanan', label: 'Bulanan' },
  { id: 'tahunan', label: 'Tahunan' },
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

function SourceBadge({ source }) {
  const isRkap = String(source || '').includes('RKAP 2027');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border shrink-0 ${
        isRkap
          ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
          : 'bg-slate-100 text-slate-800 border-slate-300'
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
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
        isInv
          ? 'bg-amber-50 text-amber-900 border-amber-300'
          : 'bg-slate-50 text-slate-800 border-slate-300'
      }`}
    >
      {costType}
    </span>
  );
}

function NormTypeBadge({ type }) {
  const map = {
    overhaul: { label: 'Overhaul', cls: 'bg-amber-50 text-amber-900 border-amber-300' },
    lubrication: { label: 'Pelumasan', cls: 'bg-emerald-50 text-emerald-900 border-emerald-300' },
    inspection: { label: 'Inspeksi', cls: 'bg-slate-100 text-slate-800 border-slate-300' },
    replacement: { label: 'Penggantian', cls: 'bg-white text-slate-800 border-slate-300' },
  };
  const cfg = map[type] || map.replacement;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 ${cfg.cls}`}>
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

  const [expandedCategories, setExpandedCategories] = useState(() =>
    new Set(MAINTENANCE_NORM_CATEGORIES.slice(0, 3).map((c) => c.id))
  );
  const [expandedStations, setExpandedStations] = useState(() =>
    new Set(PM_PREVENTIVE_SCHEDULES.slice(0, 2).map((s) => s.id))
  );

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab === 'dev-rumusan' && !isDev ? 'katalog-hm' : initialSubTab);
    }
  }, [initialSubTab, isDev]);

  useEffect(() => {
    setSearchQuery(initialSearch || '');
  }, [initialSearch]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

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

  const containerClass = standalone
    ? 'max-w-[1520px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-3.5 sm:py-6 space-y-3.5 sm:space-y-5'
    : 'space-y-4 sm:space-y-5';

  return (
    <div className={containerClass}>
      {/* Unified Executive Reference Header */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-6 space-y-3.5 sm:space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5 sm:gap-4">
            <div className="space-y-1.5 min-w-0">
              <h2 className="text-[clamp(1.0625rem,2vw,1.5rem)] font-bold text-slate-900 tracking-tight leading-snug">
                Referensi Norma Plant Maintenance &amp; Monitoring Solar
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
                Pusat acuan standar jam jalan (HM), overhaul, umur pakai suku cadang PKS/PKR, jadwal preventif berkala, serta terjemahan form dan rumusan evaluasi BBM Solar. Prioritas standar: <span className="font-semibold text-slate-900">RKAP 2027 (Bidang Tekpol)</span>, dilengkapi <span className="font-semibold text-slate-900">Norma Tekpol (PDK Bidang Teknik)</span>.
              </p>
              <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 pt-1 font-mono text-[11px] text-slate-600 tabular-nums">
                <span><strong className="text-slate-900">{MAINTENANCE_NORM_CATEGORIES.length}</strong> kategori mesin ({totalAllHmRules} norma HM)</span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span><strong className="text-slate-900">{PM_SPARE_PART_NORMS.length}</strong> item spare part</span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span><strong className="text-slate-900">{PM_PREVENTIVE_SCHEDULES.length}</strong> stasiun preventif</span>
                <span aria-hidden="true" className="text-slate-300">|</span>
                <span><strong className="text-slate-900">{BBM_SOLAR_CONSUMPTION_NORMS.length}</strong> norma BBM Solar</span>
              </div>
            </div>

            {/* Search Bar */}
            <div className="w-full lg:w-96 shrink-0">
              <label htmlFor="norma-pm-search" className="block font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Cari di Seluruh Norma &amp; Rumusan
              </label>
              <div className="relative">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600"
                />
                <input
                  id="norma-pm-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari mesin, part, SALRD, 51100057..."
                  className="w-full min-h-[44px] sm:min-h-[40px] pl-10 pr-10 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-900 placeholder:text-slate-600 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian norma"
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Clean Professional Segment Tab Strip */}
        <div className="px-3 sm:px-6 border-t border-slate-200 bg-slate-50/70">
          <div
            role="tablist"
            aria-label="Kategori Referensi Norma Plant Maintenance"
            className="flex overflow-x-auto no-scrollbar md:flex-wrap items-center gap-2 py-2.5"
          >
            {visibleSubTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeSubTab === tab.id;
              const isDevTab = tab.id === 'dev-rumusan';
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`min-h-[44px] sm:min-h-[38px] shrink-0 px-3 sm:px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                    active
                      ? isDevTab
                        ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                        : 'bg-[#064e3b] text-white border-[#064e3b] shadow-2xs'
                      : isDevTab
                      ? 'bg-amber-50/70 text-slate-900 border-amber-300 hover:bg-amber-100/70'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  <Icon size={14} aria-hidden="true" className="shrink-0" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                        active
                          ? 'bg-amber-400/25 text-amber-200 border border-amber-300/40'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md shrink-0 tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Filter Pills (shown for operational norm tabs) */}
        {activeSubTab !== 'dev-rumusan' && (
          <div className="px-3.5 sm:px-6 py-2.5 border-t border-slate-200 bg-white flex overflow-x-auto no-scrollbar md:flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-600 mr-1 shrink-0">Filter Cepat:</span>
            {QUICK_FILTER_PILLS.map((pill) => {
              const active = filterPill === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handlePillSelect(pill.id)}
                  className={`min-h-[44px] sm:min-h-[30px] shrink-0 px-3 sm:px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#064e3b] ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
            {(searchQuery || filterPill !== 'all' || hmTypeFilter !== 'all' || hmCostFilter !== 'all') && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto min-h-[44px] sm:min-h-[30px] shrink-0 px-3 sm:px-2.5 py-1 rounded-lg text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                Reset Filter
              </button>
            )}
          </div>
        )}
      </section>

      {/* SUB-TAB 1: KATALOG HM MESIN */}
      {activeSubTab === 'katalog-hm' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              Menampilkan <span className="font-mono font-bold text-slate-900 tabular-nums">{filteredCatalogCategories.length}</span> kategori mesin (
              <span className="font-mono font-bold text-slate-900 tabular-nums">{totalCatalogNormItems}</span> norma HM aktif pada evaluasi Monitoring HM)
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="hm-ref-type" className="sr-only">Filter jenis tindakan</label>
              <select
                id="hm-ref-type"
                value={hmTypeFilter}
                onChange={(e) => setHmTypeFilter(e.target.value)}
                className="min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                {Object.entries(NORM_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>

              <label htmlFor="hm-ref-cost" className="sr-only">Filter jenis biaya</label>
              <select
                id="hm-ref-cost"
                value={hmCostFilter}
                onChange={(e) => setHmCostFilter(e.target.value)}
                className="min-h-[38px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 focus:bg-white focus:border-[#064e3b] focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                <option value="all">Semua Biaya</option>
                <option value="Eksploitasi">Eksploitasi</option>
                <option value="Investasi">Investasi</option>
              </select>

              <button
                type="button"
                onClick={() => setExpandedCategories(new Set(filteredCatalogCategories.map((c) => c.id)))}
                className="min-h-[38px] sm:min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                Buka Semua
              </button>
              <button
                type="button"
                onClick={() => setExpandedCategories(new Set())}
                className="min-h-[38px] sm:min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                Tutup Semua
              </button>
            </div>
          </div>

          {filteredCatalogCategories.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200">
              <EmptyFilterState onReset={resetFilters} />
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCatalogCategories.map((cat) => {
                const isOpen = expandedCategories.has(cat.id) || Boolean(normalizedQuery);
                const investCount = cat.filteredNorms.filter((n) => n.costType === 'Investasi').length;
                return (
                  <div key={cat.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleCategory(cat.id)}
                      className="w-full min-h-[56px] px-5 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                            {cat.facilityType}
                          </span>
                          <h2 className="text-sm font-bold text-slate-900">{cat.name}</h2>
                          <span className="font-mono text-[11px] font-bold text-[#064e3b] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded tabular-nums">
                            {cat.filteredNorms.length} Norma HM
                          </span>
                          {investCount > 0 && (
                            <span className="font-mono text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded tabular-nums">
                              {investCount} Investasi
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{cat.station}</p>
                      </div>
                      <span className="p-1.5 rounded-lg text-slate-700 shrink-0">
                        {isOpen ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-200">
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                              <tr>
                                <th className="py-2.5 px-5 text-left font-bold">Tindakan &amp; Komponen</th>
                                <th className="py-2.5 px-4 w-32 text-left font-bold">Kategori</th>
                                <th className="py-2.5 px-4 w-40 text-right font-bold">Interval HM</th>
                                <th className="py-2.5 px-4 w-32 text-left font-bold">Biaya</th>
                                <th className="py-2.5 px-5 w-44 text-left font-bold">Acuan Dokumen</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                              {cat.filteredNorms.map((n) => (
                                <tr key={n.id} className="hover:bg-slate-50/70">
                                  <td className="py-2.5 px-5 font-semibold text-slate-900">
                                    {n.task}
                                    {n.isMajorAssetLife && (
                                      <span className="ml-2 font-mono text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                        Umur Aset
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <NormTypeBadge type={n.type} />
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-mono font-bold text-[#064e3b] tabular-nums">
                                    {formatIntervalRange(n)}
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <CostTypeBadge costType={n.costType} />
                                  </td>
                                  <td className="py-2.5 px-5">
                                    <SourceBadge source={n.source} />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="md:hidden divide-y divide-slate-200">
                          {cat.filteredNorms.map((n) => (
                            <div key={n.id} className="p-4 space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">{n.task}</span>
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
                          <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200">
                            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                              <Wrench size={12} aria-hidden="true" className="text-[#064e3b]" />
                              <span>Checklist Preventif Periodik ({cat.name})</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                              {cat.periodicTasks.map((pt) => (
                                <div key={pt.frequency} className="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5">
                                  <div className="font-mono text-[10px] font-bold uppercase text-[#064e3b]">
                                    {pt.frequency}
                                  </div>
                                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-800 leading-relaxed">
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
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: OVERHAUL & INSPEKSI */}
      {activeSubTab === 'overhaul' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Norma Overhaul Berbasis Jam Jalan &amp; Inspeksi Berkala (IPNKK / Kalibrasi)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Standar batas jam jalan Top Overhaul (5.000 HM), General Overhaul (10.000 HM), dan jadwal uji berkala bejana/instrumen.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-slate-700 tabular-nums">
              {filteredOverhaul.length} item
            </span>
          </div>

          {filteredOverhaul.length === 0 ? (
            <EmptyFilterState onReset={resetFilters} />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                    <tr>
                      <th className="py-3 px-4 text-left font-bold">Kelompok &amp; Unit</th>
                      <th className="py-3 px-4 w-44 text-left font-bold">Top Overhaul / Batas</th>
                      <th className="py-3 px-4 w-48 text-left font-bold">General Overhaul</th>
                      <th className="py-3 px-4 text-left font-bold">Inspeksi &amp; Tindakan Berkala</th>
                      <th className="py-3 px-4 w-36 text-left font-bold">Acuan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredOverhaul.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 align-top">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{row.equipment}</span>
                            <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                              {row.facility}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{row.group}</div>
                          {row.note && <div className="text-[11px] text-slate-700 mt-1">{row.note}</div>}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900 tabular-nums">
                          {row.topOverhaul}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#064e3b] tabular-nums">
                          {row.generalOverhaul}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 leading-relaxed">
                          {row.periodicInspection}
                        </td>
                        <td className="py-3.5 px-4">
                          <SourceBadge source={row.source} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200">
                {filteredOverhaul.map((row) => (
                  <div key={row.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{row.equipment}</h3>
                        <span className="text-[11px] text-slate-600">{row.group} ({row.facility})</span>
                      </div>
                      <SourceBadge source={row.source} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <div>
                        <span className="block text-[10px] font-mono uppercase text-slate-600">Top Overhaul</span>
                        <span className="font-mono font-bold text-slate-900">{row.topOverhaul}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-mono uppercase text-slate-600">General Overhaul</span>
                        <span className="font-mono font-bold text-[#064e3b]">{row.generalOverhaul}</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-800 leading-relaxed">{row.periodicInspection}</p>
                    {row.note && <p className="text-[11px] text-slate-600">{row.note}</p>}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 3: UMUR SPARE PART & PELUMAS */}
      {activeSubTab === 'sparepart' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Norma Umur Pakai Spare Part &amp; Pelumas Berbasis Jam Jalan (PKS &amp; PKR)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Batas jam penggantian komponen mesin pabrik beserta klasifikasi anggaran (Eksploitasi atau Investasi).
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-slate-700 tabular-nums">
              {filteredSpareParts.length} item
            </span>
          </div>

          {filteredSpareParts.length === 0 ? (
            <EmptyFilterState onReset={resetFilters} />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-white border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                    <tr>
                      <th className="py-3 px-4 w-20 text-left font-bold">Pabrik</th>
                      <th className="py-3 px-4 w-48 text-left font-bold">Mesin / Instalasi</th>
                      <th className="py-3 px-4 text-left font-bold">Komponen &amp; Tindakan</th>
                      <th className="py-3 px-4 w-40 text-right font-bold">Interval Jam Jalan</th>
                      <th className="py-3 px-4 w-36 text-left font-bold">Jenis Biaya</th>
                      <th className="py-3 px-4 w-32 text-left font-bold">Acuan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredSpareParts.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 align-top">
                        <td className="py-3 px-4">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                            {row.facility}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">{row.machine}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{row.part}</div>
                          <div className="text-slate-700 mt-0.5">{row.action}</div>
                          {row.note && <div className="text-[11px] text-slate-600 mt-0.5">{row.note}</div>}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#064e3b] tabular-nums">
                          {row.interval}
                        </td>
                        <td className="py-3 px-4">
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

              <div className="md:hidden divide-y divide-slate-200">
                {filteredSpareParts.map((row) => (
                  <div key={row.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 mr-1.5">
                          {row.facility}
                        </span>
                        <span className="text-xs font-bold text-slate-700">{row.machine}</span>
                        <h3 className="text-sm font-bold text-slate-900 mt-1">{row.part}</h3>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#064e3b] shrink-0 tabular-nums">
                        {row.interval}
                      </span>
                    </div>
                    <p className="text-xs text-slate-800">{row.action}</p>
                    {row.note && <p className="text-[11px] text-slate-600">{row.note}</p>}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <CostTypeBadge costType={row.costType} />
                      <SourceBadge source={row.source} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 4: PREVENTIF BERKALA */}
      {activeSubTab === 'preventif' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              Menampilkan <span className="font-mono font-bold text-slate-900 tabular-nums">{filteredPreventive.length}</span> kelompok stasiun / mesin
              {['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill) && (
                <span className="ml-1 font-semibold text-[#064e3b]">(Fokus jadwal: {filterPill.toUpperCase()})</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExpandedStations(new Set(filteredPreventive.map((s) => s.id)))}
                className="min-h-[38px] sm:min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                Buka Semua
              </button>
              <button
                type="button"
                onClick={() => setExpandedStations(new Set())}
                className="min-h-[38px] sm:min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
              >
                Tutup Semua
              </button>
            </div>
          </div>

          {filteredPreventive.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200">
              <EmptyFilterState onReset={resetFilters} />
            </div>
          ) : (
            filteredPreventive.map((group) => {
              const isOpen = expandedStations.has(group.id) || Boolean(normalizedQuery);
              return (
                <div key={group.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleStation(group.id)}
                    className="w-full min-h-[56px] px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                          {group.facility}
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">{group.station}</h2>
                        <SourceBadge source={group.source} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{group.machine}</p>
                    </div>
                    <span className="p-1.5 rounded-lg text-slate-700 shrink-0">
                      {isOpen ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                          <div key={freq} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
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
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 5: BBM SOLAR, TERJEMAHAN FORM & RUMUSAN */}
      {activeSubTab === 'bbm' && (
        <div className="space-y-5">
          {/* Seksi 1: Norma Terjemahan Form & Rumusan Monitoring Solar */}
          {filteredSolarTranslations.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <Calculator size={17} aria-hidden="true" className="text-[#064e3b] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Norma Terjemahan Form &amp; Rumusan Monitoring Solar (SALRD / SLARC)
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Penjelasan arti kolom ekspor SAP serta cara perhitungan rasio efisiensi BBM Solar pada modul Logbook Kendaraan.
                    </p>
                  </div>
                </div>
                {isDev && (
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('dev-rumusan')}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
                  >
                    <Terminal size={13} aria-hidden="true" />
                    <span>Lihat Rumusan Teknis DEV</span>
                  </button>
                )}
              </div>

              {/* Tabel Terjemahan Kolom Form SAP */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                    <tr>
                      <th className="py-2.5 px-5 w-44 text-left font-bold">Sumber Form</th>
                      <th className="py-2.5 px-4 w-72 text-left font-bold">Kolom / Kode SAP</th>
                      <th className="py-2.5 px-5 text-left font-bold">Terjemahan &amp; Aturan Penerapan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs">
                    {filteredSolarTranslations.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 px-5">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#064e3b] border border-emerald-200">
                            {row.sourceForm}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {row.sapField}
                        </td>
                        <td className="py-3 px-5 text-slate-800 leading-relaxed">
                          {row.meaning}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden divide-y divide-slate-200">
                {filteredSolarTranslations.map((row) => (
                  <div key={row.id} className="p-4 space-y-1.5">
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-[#064e3b] border border-emerald-200">
                      {row.sourceForm}
                    </span>
                    <div className="font-mono text-xs font-bold text-slate-900">{row.sapField}</div>
                    <p className="text-xs text-slate-800 leading-relaxed">{row.meaning}</p>
                  </div>
                ))}
              </div>

              {/* Rumusan Perhitungan KM/L vs L/HM */}
              <div className="p-5 bg-slate-50/70 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {SOLAR_FORMULA_GUIDE.map((fg) => (
                  <div key={fg.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[#064e3b] text-white">
                        Basis Ukur: {fg.basis}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600">{fg.direction}</span>
                    </div>
                    <p className="text-xs text-slate-700">
                      Berlaku untuk: <strong className="text-slate-900">{fg.units}</strong>
                    </p>
                    <div className="px-3 py-2 rounded-lg bg-slate-900 text-emerald-100 font-mono text-xs font-semibold overflow-x-auto">
                      {fg.formulaText}
                    </div>
                    <ul className="space-y-1 text-xs text-slate-800">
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
            </div>
          )}

          {/* Seksi 2: Cara Baca Status Evaluasi BBM Solar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Info size={16} aria-hidden="true" className="text-[#064e3b] shrink-0" />
              <h2 className="text-sm font-bold text-slate-900">
                Panduan Membaca Status Evaluasi BBM Solar (Selaras Modul Logbook Kendaraan)
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {BBM_EVALUATION_GUIDE_RULES.map((item) => (
                <div key={item.status} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${item.badgeClass}`}>
                    {item.status}
                  </span>
                  <p className="text-xs text-slate-800 leading-relaxed">{item.rule}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Seksi 3: Norma Konsumsi BBM Solar per Jenis Unit */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Norma Konsumsi BBM Solar per Jenis Unit (Kendaraan, Alat Berat, Genset &amp; Pompa)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Kode 3 huruf mengikuti pola Cost Center SAP karakter ke-5 s.d. ke-7 (MID(5,3)) pada tab Evaluasi BBM (Solar).
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-slate-700 tabular-nums">
                {filteredFuelNorms.length} kategori
              </span>
            </div>

            {filteredFuelNorms.length === 0 ? (
              <EmptyFilterState onReset={resetFilters} />
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-800">
                      <tr>
                        <th className="py-3 px-4 w-28 text-left font-bold">Kode CC</th>
                        <th className="py-3 px-4 text-left font-bold">Jenis Unit / Alat</th>
                        <th className="py-3 px-4 w-28 text-left font-bold">Basis Ukur</th>
                        <th className="py-3 px-4 w-56 text-left font-bold">Target Efisien</th>
                        <th className="py-3 px-4 w-44 text-left font-bold">Waspada (10%)</th>
                        <th className="py-3 px-4 w-40 text-left font-bold">Batas Boros</th>
                        <th className="py-3 px-4 w-44 text-left font-bold">Acuan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredFuelNorms.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/80 align-top">
                          <td className="py-3 px-4 font-mono font-bold text-slate-900">{row.code}</td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{row.unitName}</div>
                            <div className="text-[11px] text-slate-600">{row.category}</div>
                            {row.note && <div className="text-[11px] text-slate-700 mt-0.5">{row.note}</div>}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-slate-800">{row.basis}</td>
                          <td className="py-3 px-4 font-mono font-bold text-[#064e3b] tabular-nums">{row.targetText}</td>
                          <td className="py-3 px-4 font-mono text-amber-900 font-semibold tabular-nums">{row.warningText}</td>
                          <td className="py-3 px-4 font-mono text-red-800 font-bold tabular-nums">{row.borosText}</td>
                          <td className="py-3 px-4">
                            <SourceBadge source={row.source} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-200">
                  {filteredFuelNorms.map((row) => (
                    <div key={row.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 mr-2">
                            {row.code}
                          </span>
                          <span className="text-xs font-semibold text-slate-600">{row.basis}</span>
                          <h3 className="text-sm font-bold text-slate-900 mt-1">{row.unitName}</h3>
                        </div>
                        <SourceBadge source={row.source} />
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-200 font-mono">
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
          </div>

          {/* Seksi 4: Norma Perawatan Berkala Genset, Pompa Air, Alat Berat & Kendaraan */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Norma Perawatan Berkala Genset, Pompa Air, Alat Berat, Truk &amp; Kendaraan Pool
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Jadwal penggantian oli, filter, hidrolik, ban, serta Top/General Overhaul berdasarkan HM atau KM.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-slate-700 tabular-nums">
                {filteredVehicleMaint.length} kelompok
              </span>
            </div>

            {filteredVehicleMaint.length === 0 ? (
              <EmptyFilterState onReset={resetFilters} />
            ) : (
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredVehicleMaint.map((grp) => (
                  <div key={grp.id} className="rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden">
                    <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{grp.group}</h3>
                        <span className="font-mono text-[11px] text-slate-600">Basis Ukur: {grp.basis}</span>
                      </div>
                      <SourceBadge source={grp.source} />
                    </div>
                    <ul className="divide-y divide-slate-200 text-xs">
                      {grp.items.map((it, idx) => (
                        <li key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white/70">
                          <span className="text-slate-800 font-medium">{it.task}</span>
                          <span className="font-mono font-bold text-[#064e3b] shrink-0 tabular-nums">{it.interval}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 6 (KHUSUS DEV): RUMUSAN TEKNIS SISTEM YANG DIGUNAKAN */}
      {isDev && activeSubTab === 'dev-rumusan' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Terminal size={16} aria-hidden="true" className="text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold tracking-tight">
                  Rumusan Sistem Aktif (Khusus DEV)
                </h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
                Dokumentasi rumusan matematis, filter ingesti SAP, dan aturan evaluasi yang sedang berjalan pada kode sumber <span className="font-mono text-emerald-300">devpmreg5</span>. Tab ini hanya tampil untuk akun DEV.
              </p>
            </div>
            <span className="font-mono text-[11px] font-bold px-3 py-1 rounded-lg bg-white/10 text-emerald-200 border border-white/15 shrink-0 self-start sm:self-center tabular-nums">
              {filteredDevFormulas.length} modul aktif
            </span>
          </div>

          {filteredDevFormulas.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200">
              <EmptyFilterState onReset={resetFilters} />
            </div>
          ) : (
            filteredDevFormulas.map((mod) => (
              <div key={mod.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{mod.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{mod.scope}</p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-900 text-emerald-200">
                    {mod.sourceFile}
                  </span>
                </div>

                <div className="divide-y divide-slate-200">
                  {mod.rules.map((rule) => (
                    <div key={rule.name} className="p-5 space-y-2.5">
                      <div className="text-xs font-bold text-slate-900">{rule.name}</div>
                      <pre className="p-3.5 rounded-xl bg-slate-900 text-emerald-100 font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre">
                        <code>{rule.expression}</code>
                      </pre>
                      <p className="text-xs text-slate-700 leading-relaxed">{rule.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function EmptyFilterState({ onReset }) {
  return (
    <div className="p-10 text-center space-y-3">
      <p className="text-sm font-bold text-slate-900">Tidak ada norma yang cocok dengan filter atau pencarian</p>
      <p className="text-xs text-slate-600">
        Ubah kata kunci pencarian atau pilih filter cepat &quot;Semua&quot; untuk melihat seluruh standar Plant Maintenance.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-[#064e3b]"
      >
        Reset Filter &amp; Pencarian
      </button>
    </div>
  );
}
