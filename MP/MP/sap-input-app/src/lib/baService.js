import { supabase, apiFetch, SUPABASE_ACTIVE_URL, SUPABASE_ACTIVE_ANON_KEY } from './supabase';
import baSeedData from '../data/baSeedData.json';

const T_HIERARCHY = 'hierarchy_data';
const T_BA_UNIT_EDITS = 'ba_unit_edits';
const T_MASTER_EQ = 'master_equipment';
const BA_DOC_VERSION = 2;

export const DEFAULT_VEHICLE_STATUS = 'Baik';
export const DEFAULT_VEHICLE_KEPEMILIKAN = 'Perusahaan';

export const BA_UNIT_GROUPS = [
  {
    label: '🌿 KEBUN',
    options: [
      { value: 'Gunung Meliau|5E01', label: '5E01 - KEBUN GUNUNG MELIAU', unitName: 'Gunung Meliau', plantCode: '5E01' },
      { value: 'Gunung Mas|5E02', label: '5E02 - KEBUN GUNUNG MAS', unitName: 'Gunung Mas', plantCode: '5E02' },
      { value: 'Sungai Dekan|5E03', label: '5E03 - KEBUN SUNGAI DEKAN', unitName: 'Sungai Dekan', plantCode: '5E03' },
      { value: 'Rimba Belian|5E04', label: '5E04 - KEBUN RIMBA BELIAN', unitName: 'Rimba Belian', plantCode: '5E04' },
      { value: 'Sintang|5E06', label: '5E06 - KEBUN SINTANG', unitName: 'Sintang', plantCode: '5E06' },
      { value: 'Ngabang|5E07', label: '5E07 - KEBUN NGABANG', unitName: 'Ngabang', plantCode: '5E07' },
      { value: 'Parindu|5E08', label: '5E08 - KEBUN PARINDU', unitName: 'Parindu', plantCode: '5E08' },
      { value: 'Kembayan|5E09', label: '5E09 - KEBUN KEMBAYAN', unitName: 'Kembayan', plantCode: '5E09' },
      { value: 'Danau Salak|5E11', label: '5E11 - KEBUN DANAU SALAK', unitName: 'Danau Salak', plantCode: '5E11' },
      { value: 'Kumai|5E12', label: '5E12 - KEBUN KUMAI KARET', unitName: 'Kumai', plantCode: '5E12' },
      { value: 'Batu Licin|5E13', label: '5E13 - KEBUN BATULICIN', unitName: 'Batu Licin', plantCode: '5E13' },
      { value: 'Pamukan|5E14', label: '5E14 - KEBUN PAMUKAN', unitName: 'Pamukan', plantCode: '5E14' },
      { value: 'Pelaihari|5E15', label: '5E15 - KEBUN PELAIHARI', unitName: 'Pelaihari', plantCode: '5E15' },
      { value: 'Tabara|5E16', label: '5E16 - KEBUN TABARA', unitName: 'Tabara', plantCode: '5E16' },
      { value: 'Tajati|5E17', label: '5E17 - KEBUN TAJATI', unitName: 'Tajati', plantCode: '5E17' },
      { value: 'Pandawa|5E18', label: '5E18 - KEBUN PANDAWA', unitName: 'Pandawa', plantCode: '5E18' },
      { value: 'Longkali|5E19', label: '5E19 - KEBUN LONGKALI', unitName: 'Longkali', plantCode: '5E19' },
    ],
  },
  {
    label: '🏭 PABRIK / PKS',
    options: [
      { value: 'PKS Gunung Meliau|5F01', label: '5F01 - PABRIK GUNUNG MELIAU', unitName: 'PKS Gunung Meliau', plantCode: '5F01' },
      { value: 'PKS Rimba Belian|5F04', label: '5F04 - PABRIK RIMBA BELIAN', unitName: 'PKS Rimba Belian', plantCode: '5F04' },
      { value: 'PKS Ngabang|5F07', label: '5F07 - PABRIK NGABANG', unitName: 'PKS Ngabang', plantCode: '5F07' },
      { value: 'PKS Parindu|5F08', label: '5F08 - PABRIK PARINDU', unitName: 'PKS Parindu', plantCode: '5F08' },
      { value: 'PKS Kembayan|5F09', label: '5F09 - PABRIK KEMBAYAN', unitName: 'PKS Kembayan', plantCode: '5F09' },
      { value: 'Unit Proyek Batu Bara|5F11', label: '5F11 - UNIT PROYEK BATU BARA', unitName: 'Unit Proyek Batu Bara', plantCode: '5F11' },
      { value: 'PKS Pamukan|5F14', label: '5F14 - PABRIK PAMUKAN', unitName: 'PKS Pamukan', plantCode: '5F14' },
      { value: 'PKS Pelaihari|5F15', label: '5F15 - PABRIK PELAIHARI', unitName: 'PKS Pelaihari', plantCode: '5F15' },
      { value: 'Tambarangan|5F20', label: '5F20 - PKR TAMBARANGAN', unitName: 'Tambarangan', plantCode: '5F20' },
      { value: 'PKS Samuntai|5F21', label: '5F21 - PABRIK SAMUNTAI', unitName: 'PKS Samuntai', plantCode: '5F21' },
      { value: 'PKS Longpinang|5F22', label: '5F22 - PABRIK LONG PINANG', unitName: 'PKS Longpinang', plantCode: '5F22' },
    ],
  },
  {
    label: '🏢 DISTRIK',
    options: [
      { value: 'Distrik Kalimantan Barat|5D01', label: '5D01 - DISTRIK KALBAR', unitName: 'Distrik Kalimantan Barat', plantCode: '5D01' },
      { value: 'Distrik Kalimantan Timur|5D02', label: '5D02 - DISTRIK KALTIM', unitName: 'Distrik Kalimantan Timur', plantCode: '5D02' },
      { value: 'Distrik Kalimantan Selatan|5D03', label: '5D03 - DISTRIK KALSELTENG', unitName: 'Distrik Kalimantan Selatan', plantCode: '5D03' },
    ],
  },
];

const ALL_UNIT_OPTIONS = BA_UNIT_GROUPS.flatMap((g) => g.options);

export function findUnitValueByPlant(plantCode, fallbackName = '') {
  const found = ALL_UNIT_OPTIONS.find((u) => u.plantCode === plantCode);
  return found ? found.value : `${fallbackName || plantCode}|${plantCode}`;
}

// Deterministic integer ID per plant in hierarchy_data (5100301..5100522 for 5Dxx..5Fxx),
// isolated from existing config IDs (0..101, 202609, 230101..230112, 95000000+).
export function baUnitDocId(plantCode) {
  const code = String(plantCode || '').trim().toUpperCase();
  const match = code.match(/^5([A-Z])(\d{2})$/);
  if (match) {
    return 5100000 + (match[1].charCodeAt(0) - 65) * 100 + parseInt(match[2], 10);
  }
  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = (hash * 31 + code.charCodeAt(i)) % 99999;
  }
  return 5200000 + hash;
}

const docCacheKey = (plantCode) => `ba_doc_v2_${plantCode}`;
const dirtyKey = (plantCode) => `ba_dirty_v2_${plantCode}`;

function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (_e) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_e) {}
}

export function buildPembukaan(perihal, fallbackUnitName = '') {
  const today = new Date();
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const dayName = days[today.getDay()];
  const dateStr = today
    .toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
    .replace(/\//g, '-');
  const unitNameOnly =
    String(perihal || '')
      .replace(/^Equipment Aktif Di Unit\s*/i, '')
      .trim() || fallbackUnitName;
  return `Pada hari ini, ${dayName} tanggal ${dateStr}, bertempat di Kantor ${unitNameOnly}, Asisten Teknik Menginventarisasi Equipment (Kendaraan dan Mesin) yang masih aktif atau yang masih dalam perbaikan dan Manajer mengawasi kegiatan Inventarisasi tersebut, adapun hasil inventaris dengan rincian sebagai berikut`;
}

function defaultTemplateDoc(plantCode, unitName) {
  const today = new Date();
  const monthRoman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][today.getMonth()];
  const year = today.getFullYear();
  const cleanUnit = (unitName || plantCode).toUpperCase();
  return {
    plantCode,
    unitName: unitName || plantCode,
    titleBA: 'BERITA ACARA INVENTARISASI EQUIPMENT SAP',
    nomorBA: `Nomor:    /BA/ M-01/${monthRoman}/${year}`,
    perihal: `Equipment Aktif Di Unit ${cleanUnit}`,
    penutup: `Demikian Berita Acara ini dibuat dan sejak ditandatanganinya Berita Acara ini maka manajemen unit <strong>${cleanUnit}</strong> bertanggung jawab atas keakuratan data tersebut diatas.`,
    sigBuat: 'Dibuat Oleh,',
    sigKetahui: 'Diketahui Oleh,',
    jabatanBuat: 'Asisten Teknik',
    jabatanKetahui: 'Manajer',
    namaBuat: '(______________)',
    namaKetahui: '(______________)',
    equipmentRows: [],
  };
}

export function hydrateBaDoc(rawDoc, plantCode, unitName) {
  const seed = baSeedData[plantCode] || defaultTemplateDoc(plantCode, unitName);
  const src = rawDoc && typeof rawDoc === 'object' ? rawDoc : seed;
  const perihal = src.perihal || seed.perihal;
  const formattedUnitName = perihal.replace(/^Equipment Aktif Di Unit\s*/i, '').trim() || unitName || plantCode;
  const rows = Array.isArray(src.equipmentRows) ? src.equipmentRows : seed.equipmentRows;

  return {
    version: BA_DOC_VERSION,
    plantCode,
    unitName: src.unitName || unitName || seed.unitName || plantCode,
    titleBA: src.titleBA || seed.titleBA,
    nomorBA: src.nomorBA || seed.nomorBA,
    perihal,
    pembukaan: buildPembukaan(perihal, formattedUnitName),
    penutup: src.penutup || seed.penutup,
    sigBuat: src.sigBuat || seed.sigBuat,
    sigKetahui: src.sigKetahui || seed.sigKetahui,
    jabatanBuat: src.jabatanBuat || seed.jabatanBuat,
    jabatanKetahui: src.jabatanKetahui || seed.jabatanKetahui,
    namaBuat: src.namaBuat || seed.namaBuat,
    namaKetahui: src.namaKetahui || seed.namaKetahui,
    formattedUnitName,
    equipmentRows: rows.map((r, idx) => ({
      id: r.id || r.originalNoEq || `row_${plantCode}_${idx + 1}`,
      no: r.no ? String(r.no) : String(idx + 1),
      name: r.name || '',
      noEq: r.noEq || '',
      cc: r.cc || '',
      status: r.status || '',
      kepemilikan: r.kepemilikan || '',
      ...(r.source ? { source: r.source } : {}),
      ...(r.masterEqNum ? { masterEqNum: r.masterEqNum } : {}),
      ...(r.userEditedName ? { userEditedName: true } : {}),
      ...(r.userEditedCc ? { userEditedCc: true } : {}),
      ...(r.userEditedStatus ? { userEditedStatus: true } : {}),
      ...(r.userEditedKepemilikan ? { userEditedKepemilikan: true } : {}),
    })),
    deletedMasterEqNums: Array.isArray(src.deletedMasterEqNums)
      ? Array.from(new Set(src.deletedMasterEqNums.map((k) => String(k || '').trim()).filter(Boolean)))
      : [],
    masterSynced: Boolean(src.masterSynced),
    rev: Number(src.rev) || 0,
    updatedAt: src.updatedAt || null,
    updatedBy: src.updatedBy || null,
  };
}

function serializeForStorage(doc) {
  return {
    version: BA_DOC_VERSION,
    plantCode: doc.plantCode,
    unitName: doc.unitName,
    titleBA: doc.titleBA,
    nomorBA: doc.nomorBA,
    perihal: doc.perihal,
    penutup: doc.penutup,
    sigBuat: doc.sigBuat,
    sigKetahui: doc.sigKetahui,
    jabatanBuat: doc.jabatanBuat,
    jabatanKetahui: doc.jabatanKetahui,
    namaBuat: doc.namaBuat,
    namaKetahui: doc.namaKetahui,
    equipmentRows: (doc.equipmentRows || []).map((r, idx) => ({
      id: r.id || `row_${doc.plantCode}_${idx + 1}`,
      no: r.no ? String(r.no) : String(idx + 1),
      name: r.name || '',
      noEq: r.noEq || '',
      cc: r.cc || '',
      status: r.status || '',
      kepemilikan: r.kepemilikan || '',
      ...(r.source ? { source: r.source } : {}),
      ...(r.masterEqNum ? { masterEqNum: r.masterEqNum } : {}),
      ...(r.userEditedName ? { userEditedName: true } : {}),
      ...(r.userEditedCc ? { userEditedCc: true } : {}),
      ...(r.userEditedStatus ? { userEditedStatus: true } : {}),
      ...(r.userEditedKepemilikan ? { userEditedKepemilikan: true } : {}),
    })),
    deletedMasterEqNums: Array.isArray(doc.deletedMasterEqNums)
      ? Array.from(new Set(doc.deletedMasterEqNums.map((k) => String(k || '').trim()).filter(Boolean)))
      : [],
    masterSynced: Boolean(doc.masterSynced),
    rev: Number(doc.rev) || 0,
    updatedAt: doc.updatedAt || new Date().toISOString(),
    updatedBy: doc.updatedBy || null,
  };
}

// Mirrors MasterDataView (?tab=master): merges equipments + masterMap, then filters
// strictly by Plant === plantCode and Jenis Equipment === Kendaraan (2) (eqNum starts with "2").
export function getMasterVehiclesForPlant(plantCode, masterMap, equipments = []) {
  const targetPlant = String(plantCode || '').trim().toUpperCase();
  if (!targetPlant) return [];

  const merged = new Map();

  if (Array.isArray(equipments) && equipments.length > 0) {
    equipments.forEach((e) => {
      const eqNum = String(e?.eqNum || e?.eq_num || '').trim();
      if (!eqNum) return;
      merged.set(eqNum, {
        eqNum,
        plant: String(e?.plant || '').trim().toUpperCase(),
        description: String(e?.description || '').trim() || eqNum,
        costCenter: String(e?.costCenter || e?.cost_center || '').trim(),
      });
    });
  }

  const applyMasterEntry = (rawKey, info) => {
    const eqNum = String(rawKey || '').trim();
    if (!eqNum || !info) return;
    const plant = String(typeof info === 'string' ? info : (info.plant || '')).trim().toUpperCase();
    const description = String(typeof info === 'string' ? eqNum : (info.description || eqNum)).trim();
    const costCenter = String(typeof info === 'string' ? '' : (info.costCenter || info.cost_center || '')).trim();

    if (merged.has(eqNum)) {
      const existing = merged.get(eqNum);
      if (!existing.plant && plant) existing.plant = plant;
      if ((!existing.description || existing.description === eqNum) && description) existing.description = description;
      if (!existing.costCenter && costCenter) existing.costCenter = costCenter;
    } else {
      merged.set(eqNum, { eqNum, plant, description, costCenter });
    }
  };

  if (masterMap instanceof Map && masterMap.size > 0) {
    masterMap.forEach((info, key) => applyMasterEntry(key, info));
  } else if (Array.isArray(masterMap) && masterMap.length > 0) {
    masterMap.forEach((entry) => {
      if (Array.isArray(entry) && entry.length >= 2) applyMasterEntry(entry[0], entry[1]);
    });
  } else if (masterMap && typeof masterMap === 'object') {
    Object.entries(masterMap).forEach(([key, info]) => applyMasterEntry(key, info));
  }

  const vehicles = [];
  merged.forEach((item) => {
    if (item.plant === targetPlant && item.eqNum.startsWith('2')) {
      vehicles.push(item);
    }
  });

  vehicles.sort((a, b) => a.eqNum.localeCompare(b.eqNum));
  return vehicles;
}

// Fast direct query for a single plant's Kendaraan (2) rows when App.jsx's full Master Data
// background fetch hasn't resolved yet (e.g., direct refresh on ?tab=berita-acara).
export async function fetchMasterVehiclesFromSupabase(plantCode) {
  const targetPlant = String(plantCode || '').trim().toUpperCase();
  if (!supabase || !targetPlant) return [];
  try {
    const { data, error } = await supabase
      .from(T_MASTER_EQ)
      .select('eq_num, plant, description, cost_center')
      .eq('plant', targetPlant)
      .like('eq_num', '2%')
      .order('eq_num');

    if (error || !Array.isArray(data)) return [];
    const seen = new Set();
    const result = [];
    for (const row of data) {
      const eqNum = String(row?.eq_num || '').trim();
      if (!eqNum || !eqNum.startsWith('2') || seen.has(eqNum)) continue;
      seen.add(eqNum);
      result.push({
        eqNum,
        plant: String(row?.plant || targetPlant).trim().toUpperCase(),
        description: String(row?.description || '').trim() || eqNum,
        costCenter: String(row?.cost_center || '').trim(),
      });
    }
    return result;
  } catch (_e) {
    return [];
  }
}

function areEquipmentRowsEqual(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      String(x.no || '') !== String(y.no || '') ||
      String(x.name || '') !== String(y.name || '') ||
      String(x.noEq || '') !== String(y.noEq || '') ||
      String(x.cc || '') !== String(y.cc || '') ||
      String(x.status || '') !== String(y.status || '') ||
      String(x.kepemilikan || '') !== String(y.kepemilikan || '') ||
      (x.source || '') !== (y.source || '') ||
      (x.masterEqNum || '') !== (y.masterEqNum || '')
    ) {
      return false;
    }
  }
  return true;
}

// Merge Master Data Kendaraan (2) rows into a unit's BA document without duplicating rows
// or losing saved Status Kendaraan, Kepemilikan, manual rows, or user deletions.
export function mergeMasterVehiclesIntoBaDoc(doc, masterVehicles = [], { allowEmptyReplace = false } = {}) {
  if (!doc) return { doc, changed: false };
  const hasMasterVehicles = Array.isArray(masterVehicles) && masterVehicles.length > 0;
  if (!hasMasterVehicles && !allowEmptyReplace) {
    return { doc, changed: false };
  }

  const existingRows = Array.isArray(doc.equipmentRows) ? doc.equipmentRows : [];
  const savedByEq = new Map();
  existingRows.forEach((row) => {
    const primaryKey = String(row?.masterEqNum || row?.noEq || '').trim();
    const secondaryKey = String(row?.noEq || '').trim();
    if (primaryKey && !savedByEq.has(primaryKey)) savedByEq.set(primaryKey, row);
    if (secondaryKey && !savedByEq.has(secondaryKey)) savedByEq.set(secondaryKey, row);
  });

  const deletedSet = new Set(
    (doc.deletedMasterEqNums || []).map((k) => String(k || '').trim()).filter(Boolean)
  );
  const seenEqNums = new Set();
  const nextRows = [];

  for (const mv of masterVehicles) {
    const eqNum = String(mv?.eqNum || '').trim();
    if (!eqNum || seenEqNums.has(eqNum) || deletedSet.has(eqNum)) continue;
    seenEqNums.add(eqNum);

    const saved = savedByEq.get(eqNum);
    const preservedStatus = saved
      ? (saved.userEditedStatus ? (saved.status || '') : (saved.status || DEFAULT_VEHICLE_STATUS))
      : DEFAULT_VEHICLE_STATUS;
    const preservedKepemilikan = saved
      ? (saved.userEditedKepemilikan ? (saved.kepemilikan || '') : (saved.kepemilikan || DEFAULT_VEHICLE_KEPEMILIKAN))
      : DEFAULT_VEHICLE_KEPEMILIKAN;

    nextRows.push({
      id: saved?.id || `master_${doc.plantCode}_${eqNum}`,
      no: String(nextRows.length + 1),
      name: saved?.userEditedName ? (saved.name || '') : (mv.description || saved?.name || eqNum),
      noEq: eqNum,
      cc: saved?.userEditedCc ? (saved.cc || '') : (mv.costCenter || saved?.cc || ''),
      status: preservedStatus,
      kepemilikan: preservedKepemilikan,
      source: 'master',
      masterEqNum: eqNum,
      ...(saved?.userEditedName ? { userEditedName: true } : {}),
      ...(saved?.userEditedCc ? { userEditedCc: true } : {}),
      ...(saved?.userEditedStatus ? { userEditedStatus: true } : {}),
      ...(saved?.userEditedKepemilikan ? { userEditedKepemilikan: true } : {}),
    });
  }

  // Keep user-added custom rows (+ Tambah Baris) while preventing duplicates with Master Data.
  for (const row of existingRows) {
    const isManual = row?.source === 'manual' || String(row?.id || '').startsWith('new_');
    if (!isManual) continue;
    const rowNoEq = String(row?.noEq || '').trim();
    if (rowNoEq && seenEqNums.has(rowNoEq)) continue;
    if (rowNoEq) seenEqNums.add(rowNoEq);
    nextRows.push({
      ...row,
      no: String(nextRows.length + 1),
      source: 'manual',
    });
  }

  const changed = !areEquipmentRowsEqual(existingRows, nextRows) || !doc.masterSynced;
  if (!changed) return { doc, changed: false };

  return {
    doc: {
      ...doc,
      equipmentRows: nextRows,
      masterSynced: true,
    },
    changed: true,
  };
}

export function readCachedBaDoc(plantCode, unitName) {
  const dirty = readJSON(dirtyKey(plantCode));
  if (dirty && dirty.plantCode === plantCode) return hydrateBaDoc(dirty, plantCode, unitName);
  const cached = readJSON(docCacheKey(plantCode));
  if (cached && cached.plantCode === plantCode) return hydrateBaDoc(cached, plantCode, unitName);
  return null;
}

export function saveBaDraftLocal(doc, markDirty = true) {
  if (!doc?.plantCode) return doc;
  const serialized = serializeForStorage(doc);
  writeJSON(docCacheKey(doc.plantCode), serialized);
  if (markDirty) {
    writeJSON(dirtyKey(doc.plantCode), serialized);
  }
  return doc;
}

function clearDirtyIfMatchingRev(plantCode, rev) {
  const dirty = readJSON(dirtyKey(plantCode));
  if (!dirty || Number(dirty.rev) !== Number(rev)) return;
  try {
    localStorage.removeItem(dirtyKey(plantCode));
  } catch (_e) {}
}

const pendingTimers = new Map();

export function cancelScheduledBaSave(plantCode) {
  if (!plantCode) return;
  const timer = pendingTimers.get(plantCode);
  if (timer) {
    clearTimeout(timer);
    pendingTimers.delete(plantCode);
  }
}

export function scheduleSaveBaDoc(doc, onComplete, delayMs = 450) {
  if (!doc?.plantCode) return;
  const plant = doc.plantCode;
  cancelScheduledBaSave(plant);
  const timer = setTimeout(async () => {
    pendingTimers.delete(plant);
    const res = await persistBaDoc(doc);
    if (onComplete) onComplete(res);
  }, delayMs);
  pendingTimers.set(plant, timer);
}

export async function persistBaDoc(doc) {
  if (!doc?.plantCode) return { error: null };
  cancelScheduledBaSave(doc.plantCode);
  const serialized = serializeForStorage(doc);
  writeJSON(docCacheKey(doc.plantCode), serialized);

  if (!supabase) return { error: new Error('Supabase tidak terkonfigurasi.') };

  const id = baUnitDocId(doc.plantCode);
  const { error } = await supabase
    .from(T_HIERARCHY)
    .upsert({ id, data: serialized, updated_at: serialized.updatedAt }, { onConflict: 'id' });

  if (error) {
    return { error };
  }
  clearDirtyIfMatchingRev(doc.plantCode, serialized.rev);
  return { error: null };
}

export function flushDirtyBaKeepalive(plantCode) {
  if (!plantCode || !SUPABASE_ACTIVE_URL || !SUPABASE_ACTIVE_ANON_KEY) return;
  const dirty = readJSON(dirtyKey(plantCode));
  if (!dirty || dirty.plantCode !== plantCode) return;

  const id = baUnitDocId(plantCode);
  const url = `${SUPABASE_ACTIVE_URL}/rest/v1/${T_HIERARCHY}?on_conflict=id`;
  try {
    apiFetch(url, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: SUPABASE_ACTIVE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ACTIVE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id,
        data: dirty,
        updated_at: dirty.updatedAt || new Date().toISOString(),
      }),
    }).catch(() => {});
  } catch (_e) {}
}

export async function loadBaUnit(plantCode, unitName, currentUser = null) {
  const dirty = readJSON(dirtyKey(plantCode));
  const id = baUnitDocId(plantCode);
  let serverRaw = null;
  let serverError = null;

  if (supabase) {
    const { data, error, status } = await supabase
      .from(T_HIERARCHY)
      .select('data')
      .eq('id', id)
      .maybeSingle();

    if (error && error.code !== 'PGRST116' && status !== 406) {
      serverError = error;
    } else if (data?.data?.version === BA_DOC_VERSION) {
      serverRaw = data.data;
    }

    // One-time bootstrap if unit has never been stored as a v2 document in hierarchy_data.
    if (!serverRaw && !serverError) {
      const seed = baSeedData[plantCode] || defaultTemplateDoc(plantCode, unitName);
      let bootstrapped = { ...seed, unitName: unitName || seed.unitName || plantCode };
      try {
        const { data: unitOv } = await supabase
          .from(T_BA_UNIT_EDITS)
          .select('*')
          .eq('unit_code', plantCode)
          .maybeSingle();
        if (unitOv) {
          bootstrapped = {
            ...bootstrapped,
            nomorBA: unitOv.nomor_ba || bootstrapped.nomorBA,
            perihal: unitOv.perihal_text || bootstrapped.perihal,
            penutup: unitOv.penutup || bootstrapped.penutup,
            sigBuat: unitOv.sig_buat || bootstrapped.sigBuat,
            jabatanBuat: unitOv.jabatan_buat || bootstrapped.jabatanBuat,
            namaBuat: unitOv.nama_buat || bootstrapped.namaBuat,
            sigKetahui: unitOv.sig_ketahui || bootstrapped.sigKetahui,
            jabatanKetahui: unitOv.jabatan_ketahui || bootstrapped.jabatanKetahui,
            namaKetahui: unitOv.nama_ketahui || bootstrapped.namaKetahui,
          };
        }
      } catch (_e) {}

      bootstrapped.rev = 1;
      bootstrapped.updatedAt = new Date().toISOString();
      bootstrapped.updatedBy = currentUser?.name || currentUser?.nik || 'migration';
      const serialized = serializeForStorage(bootstrapped);
      const { error: seedErr } = await supabase
        .from(T_HIERARCHY)
        .upsert({ id, data: serialized, updated_at: serialized.updatedAt }, { onConflict: 'id' });
      if (!seedErr) {
        serverRaw = serialized;
      }
    }
  }

  // Reconcile dirty local edits over server state if local revision is ahead (or server failed).
  if (dirty && dirty.plantCode === plantCode) {
    const serverRev = Number(serverRaw?.rev) || 0;
    const localRev = Number(dirty.rev) || 0;
    const localNewer = !serverRaw || localRev >= serverRev;
    if (localNewer) {
      const mergedDoc = hydrateBaDoc(dirty, plantCode, unitName);
      saveBaDraftLocal(mergedDoc, true);
      const { error: syncErr } = await persistBaDoc(mergedDoc);
      return {
        doc: mergedDoc,
        syncError: syncErr,
        fromCache: !serverRaw,
      };
    }
    clearDirtyIfMatchingRev(plantCode, dirty.rev);
  }

  if (serverRaw) {
    const hydrated = hydrateBaDoc(serverRaw, plantCode, unitName);
    saveBaDraftLocal(hydrated, false);
    return { doc: hydrated, syncError: null, fromCache: false };
  }

  // Fallback to local cache or bundled seed if Supabase is unreachable.
  const cached = readCachedBaDoc(plantCode, unitName);
  if (cached) {
    return { doc: cached, syncError: serverError, fromCache: true };
  }
  const seedHydrated = hydrateBaDoc(null, plantCode, unitName);
  return { doc: seedHydrated, syncError: serverError, fromCache: true };
}
