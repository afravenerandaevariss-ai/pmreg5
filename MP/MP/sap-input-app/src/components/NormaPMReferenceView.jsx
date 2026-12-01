import { useState, useMemo } from 'react';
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
} from 'lucide-react';
import {
  PM_OVERHAUL_INSPECTION_NORMS,
  PM_SPARE_PART_NORMS,
  PM_PREVENTIVE_SCHEDULES,
  BBM_SOLAR_CONSUMPTION_NORMS,
  BBM_EVALUATION_GUIDE_RULES,
  VEHICLE_MAINTENANCE_NORMS,
} from '../data/pmReferenceNorms';

const SUB_TABS = [
  { id: 'overhaul', label: 'Overhaul & Inspeksi', icon: ShieldCheck },
  { id: 'sparepart', label: 'Umur Spare Part & Pelumas', icon: Cog },
  { id: 'preventif', label: 'Preventif Berkala', icon: Calendar },
  { id: 'bbm', label: 'Evaluasi BBM Solar & Alat/Kendaraan', icon: Fuel },
];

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
      Acuan: {source}
    </span>
  );
}

function CostTypeBadge({ costType }) {
  const isInv = String(costType || '').includes('Investasi');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${
        isInv
          ? 'bg-amber-50 text-amber-900 border-amber-300'
          : 'bg-slate-50 text-slate-800 border-slate-300'
      }`}
    >
      {costType}
    </span>
  );
}

export default function NormaPMReferenceView({ initialSubTab = 'overhaul', initialSearch = '' }) {
  const [activeSubTab, setActiveSubTab] = useState(initialSubTab);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [filterPill, setFilterPill] = useState('all');
  const [expandedStations, setExpandedStations] = useState(() =>
    new Set(PM_PREVENTIVE_SCHEDULES.slice(0, 2).map((s) => s.id))
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const handlePillSelect = (pillId) => {
    setFilterPill(pillId);
    if (pillId === 'bbm_solar' || pillId === 'alat_kendaraan') {
      setActiveSubTab('bbm');
    } else if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(pillId)) {
      setActiveSubTab('preventif');
      setExpandedStations(new Set(PM_PREVENTIVE_SCHEDULES.map((s) => s.id)));
    }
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
  };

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

  const counts = {
    overhaul: filteredOverhaul.length,
    sparepart: filteredSpareParts.length,
    preventif: filteredPreventive.length,
    bbm: filteredFuelNorms.length + filteredVehicleMaint.length,
  };

  const visibleFrequencies = useMemo(() => {
    if (['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill)) {
      return [filterPill];
    }
    return ['harian', 'mingguan', 'bulanan', 'tahunan'];
  }, [filterPill]);

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-300">
                <Wrench size={12} aria-hidden="true" />
                <span>STANDAR PLANT MAINTENANCE</span>
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                Prioritas: RKAP 2027 | Pelengkap: PDK Teknik
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
              Norma Plant Maintenance &amp; Evaluasi BBM Solar
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 max-w-3xl leading-relaxed">
              Ringkasan operasional norma jam jalan, overhaul, umur pakai suku cadang PKS/PKR, jadwal preventif berkala, serta standar konsumsi BBM Solar alat berat, kendaraan, dan genset.
            </p>
          </div>

          {/* Search Bar */}
          <div className="w-full lg:w-88 shrink-0">
            <label htmlFor="norma-pm-search" className="sr-only">
              Cari norma mesin, spare part, jadwal, atau BBM solar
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
                placeholder="Cari mesin, part, solar, bearing, overhaul..."
                className="w-full min-h-[44px] sm:min-h-[40px] pl-10 pr-10 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-900 placeholder:text-slate-600 focus:bg-white focus:border-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-700"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian norma"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category & Interval Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-600 mr-1">Filter Cepat:</span>
          {QUICK_FILTER_PILLS.map((pill) => {
            const active = filterPill === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => handlePillSelect(pill.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Sub-Tabs Navigation */}
        <div
          role="tablist"
          aria-label="Kategori Norma Plant Maintenance"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1"
        >
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSubTab(tab.id)}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  active
                    ? 'bg-emerald-800 text-white border-emerald-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon size={15} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded-md shrink-0 ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUB-TAB 1: OVERHAUL & INSPEKSI */}
      {activeSubTab === 'overhaul' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Norma Overhaul Berbasis Jam Jalan &amp; Inspeksi Berkala (IPNKK / Kalibrasi)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Standar batas jam jalan Top Overhaul (5.000 HM), General Overhaul (10.000 HM), dan jadwal uji berkala bejana/instrumen.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-slate-700">
              {filteredOverhaul.length} item
            </span>
          </div>

          {filteredOverhaul.length === 0 ? (
            <EmptyFilterState onReset={resetFilters} />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    <tr>
                      <th className="py-3 px-4">Kelompok &amp; Unit</th>
                      <th className="py-3 px-4 w-44">Top Overhaul / Batas</th>
                      <th className="py-3 px-4 w-48">General Overhaul</th>
                      <th className="py-3 px-4">Inspeksi &amp; Tindakan Berkala</th>
                      <th className="py-3 px-4 w-36">Acuan</th>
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
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {row.topOverhaul}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-900">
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
                        <h4 className="text-sm font-bold text-slate-900">{row.equipment}</h4>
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
                        <span className="font-mono font-bold text-emerald-900">{row.generalOverhaul}</span>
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

      {/* SUB-TAB 2: UMUR SPARE PART & PELUMAS */}
      {activeSubTab === 'sparepart' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Norma Umur Pakai Spare Part &amp; Pelumas Berbasis Jam Jalan (PKS &amp; PKR)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Batas jam penggantian komponen mesin pabrik beserta klasifikasi anggaran (Eksploitasi atau Investasi).
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-slate-700">
              {filteredSpareParts.length} item
            </span>
          </div>

          {filteredSpareParts.length === 0 ? (
            <EmptyFilterState onReset={resetFilters} />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto max-h-[68vh]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-white border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    <tr>
                      <th className="py-3 px-4 w-20">Pabrik</th>
                      <th className="py-3 px-4 w-48">Mesin / Instalasi</th>
                      <th className="py-3 px-4">Komponen &amp; Tindakan</th>
                      <th className="py-3 px-4 w-40 text-right">Interval Jam Jalan</th>
                      <th className="py-3 px-4 w-36">Jenis Biaya</th>
                      <th className="py-3 px-4 w-32">Acuan</th>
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
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-900">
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
                        <h4 className="text-sm font-bold text-slate-900 mt-1">{row.part}</h4>
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-900 shrink-0">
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

      {/* SUB-TAB 3: PREVENTIF BERKALA */}
      {activeSubTab === 'preventif' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-700">
              Menampilkan <span className="font-mono font-bold text-slate-900">{filteredPreventive.length}</span> kelompok stasiun / mesin
              {['harian', 'mingguan', 'bulanan', 'tahunan'].includes(filterPill) && (
                <span className="ml-1 font-semibold text-emerald-900">(Fokus jadwal: {filterPill.toUpperCase()})</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExpandedStations(new Set(filteredPreventive.map((s) => s.id)))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                Buka Semua
              </button>
              <button
                type="button"
                onClick={() => setExpandedStations(new Set())}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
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
                    className="w-full min-h-[56px] px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                          {group.facility}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{group.station}</h3>
                        <SourceBadge source={group.source} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{group.machine}</p>
                    </div>
                    <span className="p-1.5 rounded-lg text-slate-700 shrink-0">
                      {isOpen ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-900">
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

      {/* SUB-TAB 4: EVALUASI BBM SOLAR & ALAT/KENDARAAN */}
      {activeSubTab === 'bbm' && (
        <div className="space-y-6">
          {/* Cara Baca Evaluasi BBM Solar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Info size={16} aria-hidden="true" className="text-emerald-800 shrink-0" />
              <h3 className="text-sm font-bold text-slate-900">
                Panduan Membaca Status Evaluasi BBM Solar (Selaras Modul Logbook Kendaraan)
              </h3>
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

          {/* Tabel 1: Norma Konsumsi BBM Solar */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Norma Konsumsi BBM Solar per Jenis Unit (Kendaraan, Alat Berat, Genset &amp; Pompa)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Kode 3 huruf mengikuti pola Cost Center SAP karakter ke-5 s.d. ke-7 (MID(5,3)) pada tab Evaluasi BBM (Solar).
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-slate-700">
                {filteredFuelNorms.length} kategori
              </span>
            </div>

            {filteredFuelNorms.length === 0 ? (
              <EmptyFilterState onReset={resetFilters} />
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-700">
                      <tr>
                        <th className="py-3 px-4 w-28">Kode CC</th>
                        <th className="py-3 px-4">Jenis Unit / Alat</th>
                        <th className="py-3 px-4 w-28">Basis Ukur</th>
                        <th className="py-3 px-4 w-56">Target Efisien</th>
                        <th className="py-3 px-4 w-44">Waspada (10%)</th>
                        <th className="py-3 px-4 w-40">Batas Boros</th>
                        <th className="py-3 px-4 w-44">Acuan</th>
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
                          <td className="py-3 px-4 font-mono font-bold text-emerald-900">{row.targetText}</td>
                          <td className="py-3 px-4 font-mono text-amber-900 font-semibold">{row.warningText}</td>
                          <td className="py-3 px-4 font-mono text-red-800 font-bold">{row.borosText}</td>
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
                          <h4 className="text-sm font-bold text-slate-900 mt-1">{row.unitName}</h4>
                        </div>
                        <SourceBadge source={row.source} />
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-200 font-mono">
                        <div>
                          <span className="block text-[10px] text-slate-600">Target</span>
                          <span className="font-bold text-emerald-900">{row.targetText}</span>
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

          {/* Tabel 2: Norma Perawatan Berkala Genset, Pompa Air, Alat Berat & Kendaraan */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Norma Perawatan Berkala Genset, Pompa Air, Alat Berat, Truk &amp; Kendaraan Pool
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Jadwal penggantian oli, filter, hidrolik, ban, serta Top/General Overhaul berdasarkan HM atau KM.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-slate-700">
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
                        <h4 className="text-sm font-bold text-slate-900">{grp.group}</h4>
                        <span className="font-mono text-[11px] text-slate-600">Basis Ukur: {grp.basis}</span>
                      </div>
                      <SourceBadge source={grp.source} />
                    </div>
                    <ul className="divide-y divide-slate-200 text-xs">
                      {grp.items.map((it, idx) => (
                        <li key={idx} className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white/70">
                          <span className="text-slate-800 font-medium">{it.task}</span>
                          <span className="font-mono font-bold text-emerald-900 shrink-0">{it.interval}</span>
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
        className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
      >
        Reset Filter &amp; Pencarian
      </button>
    </div>
  );
}
