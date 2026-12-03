import { supabase, IS_DEV_ENV } from '../lib/supabase.js';
import { mergeAndSummarizeMonthRows, buildCumulativeMonitoringDataset } from '../utils/ik17Parser.js';

// ============================================================
// TABLE NAME RESOLVER
// DEV and PROD now have completely separate PostgreSQL databases
// (pmreg5_dev_db vs pmreg5_db), so standard table names are used.
// ============================================================
const T = {
  master_equipment: 'master_equipment',
  daily_logs:       'daily_logs',
  hierarchy_data:   'hierarchy_data',
  app_users:        'app_users',
};


// ============================================================
// MASTER EQUIPMENT
// ============================================================

/**
 * Upload (replace) all master equipment for a given plant.
 * Deletes existing rows for that plant, then inserts new ones.
 */
export async function uploadMasterEquipment(equipmentsArray) {
  if (!supabase) return { error: 'Supabase not configured' };

  // Group by plant to do targeted deletes
  const plants = [...new Set(equipmentsArray.map(e => e.plant).filter(Boolean))];
  for (const plant of plants) {
    await supabase.from(T.master_equipment).delete().eq('plant', plant);
  }

  const rows = equipmentsArray.map(eq => ({
    eq_num: eq.eqNum,
    plant: eq.plant || '',
    description: eq.description || '',
    functional_loc: eq.functionalLoc || '',
    fl_description: eq.flDescription || '',
    cost_center: eq.costCenter || '',
    eq_type: eq.type || 'Induk',
    induk: eq.induk || '',
    reading: parseFloat(eq.reading) || 0,
  }));

  const { error } = await supabase.from(T.master_equipment).insert(rows);
  return { error };
}

export async function fetchMasterEquipment(forceRefresh = false) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };

  const cacheKey = `master_eq_${T.master_equipment}`;
  if (!forceRefresh) {
    if (memoryCache.has(cacheKey)) {
      return { data: memoryCache.get(cacheKey), error: null };
    }
    try {
      const cached = localStorage.getItem(cacheKey) || sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCache.set(cacheKey, parsed);
          return { data: parsed, error: null };
        }
      }
    } catch (e) {}
  }

  let allData = [];
  let from = 0;
  // PostgREST max-rows is 1000; PAGE_SIZE must be <= 1000 or pagination stops on page 1.
  const PAGE_SIZE = 1000;
  let fetchError = null;

  while (true) {
    const { data, error } = await supabase
      .from(T.master_equipment)
      .select('eq_num, plant, description, functional_loc, fl_description, cost_center, eq_type, induk, reading')
      .order('plant')
      .order('eq_num')
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      fetchError = error;
      break;
    }
    if (!data || data.length === 0) break;
    
    allData = allData.concat(data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  if (fetchError) {
    // If fetch failed or timed out, fallback to local cache if available
    try {
      const fallbackCached = localStorage.getItem(cacheKey);
      if (fallbackCached) {
        const parsed = JSON.parse(fallbackCached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return { data: parsed, error: null };
        }
      }
    } catch (e) {}
    return { data: null, error: fetchError };
  }

  const equipments = allData.map(row => ({
    eqNum: row.eq_num,
    plant: row.plant,
    description: row.description,
    functionalLoc: row.functional_loc,
    flDescription: row.fl_description,
    costCenter: row.cost_center,
    type: row.eq_type,
    induk: row.induk,
    reading: row.reading,
  }));

  memoryCache.set(cacheKey, equipments);
  try {
    localStorage.setItem(cacheKey, JSON.stringify(equipments));
  } catch (e) {
    try { sessionStorage.setItem(cacheKey, JSON.stringify(equipments)); } catch (e2) {}
  }

  return { data: equipments, error: null };
}

/**
 * Update reading for a single equipment.
 */
export async function updateEquipmentReading(eqNum, reading) {
  if (!supabase) return;
  await supabase
    .from(T.master_equipment)
    .update({ reading: parseFloat(reading) || 0, updated_at: new Date().toISOString() })
    .eq('eq_num', eqNum);
}

/**
 * Bulk update readings for multiple equipments.
 */
export async function bulkUpdateReadings(equipmentsArray) {
  if (!supabase || !Array.isArray(equipmentsArray) || equipmentsArray.length === 0) return;
  const modified = equipmentsArray.filter(e => parseFloat(e.reading) > 0);
  if (modified.length === 0) return;
  
  const CHUNK_SIZE = 50;
  for (let i = 0; i < modified.length; i += CHUNK_SIZE) {
    const chunk = modified.slice(i, i + CHUNK_SIZE);
    await Promise.all(chunk.map(eq => 
      supabase
        .from(T.master_equipment)
        .update({ reading: parseFloat(eq.reading) || 0, updated_at: new Date().toISOString() })
        .eq('eq_num', eq.eqNum)
    ));
  }
}

// ============================================================
// HIERARCHY DATA
// ============================================================

export async function uploadHierarchyData(hierarchyObj) {
  if (!supabase) return { error: 'Supabase not configured' };
  const { error } = await supabase
    .from(T.hierarchy_data)
    .upsert({ id: 1, data: hierarchyObj, updated_at: new Date().toISOString() });
  return { error };
}

export async function fetchHierarchyData() {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const { data, error, status } = await supabase
    .from(T.hierarchy_data)
    .select('data')
    .eq('id', 1)
    .maybeSingle();
  if (error) {
    if (error.code === 'PGRST116' || status === 406) {
      return { data: null, error: null };
    }
    return { data: null, error };
  }
  return { data: data?.data || null, error: null };
}

const memoryCache = new Map();

// ============================================================
// DAILY LOGS IN-MEMORY CACHE
// Hanya di memori (tidak localStorage/sessionStorage), sehingga:
// - Refresh halaman -> cache kosong -> data selalu fresh dari Supabase
// - Ganti filter plant/bulan dalam sesi yg sama -> pakai cache (cepat)
// - Setelah save/upload data baru -> cache di-invalidate -> fetch ulang
// ============================================================
const dailyLogsCache = new Map(); // key: "plant__yearMonth"

function dailyLogsCacheKey(plant, yearMonth) {
  return `${plant || 'ALL'}__${yearMonth || ''}`;
}

/** Invalidate cache untuk kombinasi plant+month tertentu, atau semua jika tanpa argumen */
export function invalidateDailyLogsCache(plant, yearMonth) {
  if (!plant && !yearMonth) {
    dailyLogsCache.clear();
    return;
  }
  const key = dailyLogsCacheKey(plant, yearMonth);
  dailyLogsCache.delete(key);
  // Juga invalidate cache "ALL" yang mungkin mencakup plant ini
  dailyLogsCache.delete(dailyLogsCacheKey('ALL', yearMonth));
}

export function resolveConfigNumericId(id) {
  if (typeof id === 'number') return id;
  const strId = String(id || '').trim();
  if (strId === 'hierarchy_data') return 0;
  if (strId === 'master_map') return 2;
  if (strId === 'template_data') return 3;
  if (strId === 'sap_synced_dates') return 5;
  if (strId === 'ik17_raw_data') return 7;
  if (strId === 'vehicle_master') return 8;
  if (strId === 'vehicle_logs') return 9;
  if (strId === 'zco_data') return 10;
  if (strId === 'live_chats') return 11;
  if (strId === 'wa_config') return 12;
  if (strId === 'wa_logs') return 13;
  if (strId === 'iw39_data') return 14;
  if (strId === 'zvtab_data') return 15;
  if (strId === 'export046_data') return 16;
  if (strId === 'doc_details') return 17;
  if (strId === 'knowledge_base') return 18;
  if (strId === 'import_logs') return 19;
  if (strId === 'fuel_data') return 21;
  if (strId === 'fuel_daily') return 22;

  // Dynamic monthly IK17 keys: e.g. "ik17_2026-09" -> 202609
  if (strId.startsWith('ik17_')) {
    const ym = strId.replace('ik17_', '').replace(/[^0-9]/g, '');
    if (ym && ym.length >= 4) {
      return parseInt(ym);
    }
  }

  return 4;
}

export async function saveSystemConfig(id, dataObj) {
  if (!supabase) return { error: 'Supabase not configured' };
  const numericId = resolveConfigNumericId(id);
  
  // Only cache small configs to storage (not large blobs like master_map(2), template_data(3))
  const SMALL_CONFIG_IDS = new Set([4, 5, 12, 13, 17, 18]);
  const cacheKey = `sys_cfg_${T.hierarchy_data}_${numericId}`;
  memoryCache.set(cacheKey, dataObj);
  if (SMALL_CONFIG_IDS.has(numericId)) {
    try { sessionStorage.setItem(cacheKey, JSON.stringify(dataObj)); } catch (e) {}
  }

  const { error } = await supabase
    .from(T.hierarchy_data)
    .upsert({ id: numericId, data: dataObj, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  return { error };
}

export async function deleteSystemConfig(id) {
  if (!supabase) return { error: 'Supabase not configured' };
  const numericId = resolveConfigNumericId(id);

  const cacheKey = `sys_cfg_${T.hierarchy_data}_${numericId}`;
  memoryCache.delete(cacheKey);
  try { sessionStorage.removeItem(cacheKey); } catch (e) {}

  const { error } = await supabase
    .from(T.hierarchy_data)
    .delete()
    .eq('id', numericId);
  return { error };
}


export async function getSystemConfig(id, forceRefresh = false) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const numericId = resolveConfigNumericId(id);

  // Large blob configs are never cached in localStorage to avoid quota issues
  const LARGE_CONFIG_IDS = new Set([2, 3, 7, 8, 9, 10, 14, 15, 16, 21, 22]);
  const cacheKey = `sys_cfg_${T.hierarchy_data}_${numericId}`;

  if (!forceRefresh) {
    if (memoryCache.has(cacheKey)) {
      const memVal = memoryCache.get(cacheKey);
      if (memVal && (numericId !== 3 || (Array.isArray(memVal.equipments) && memVal.equipments.length > 0))) {
        return { data: memVal, error: null };
      }
    }
    if (!LARGE_CONFIG_IDS.has(numericId)) {
      try {
        const cachedItem = sessionStorage.getItem(cacheKey) || localStorage.getItem(cacheKey);
        if (cachedItem) {
          const parsed = JSON.parse(cachedItem);
          if (parsed && (numericId !== 3 || (Array.isArray(parsed.equipments) && parsed.equipments.length > 0))) {
            memoryCache.set(cacheKey, parsed);
            return { data: parsed, error: null };
          }
        }
      } catch (e) {}
    }
  }

  const { data, error, status } = await supabase
    .from(T.hierarchy_data)
    .select('data')
    .eq('id', numericId)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116' || status === 406) {
      return { data: null, error: null };
    }
    // Fallback to cache if available and valid
    try {
      const fallbackItem = sessionStorage.getItem(cacheKey) || localStorage.getItem(cacheKey);
      if (fallbackItem) {
        const parsed = JSON.parse(fallbackItem);
        if (parsed && (numericId !== 3 || (Array.isArray(parsed.equipments) && parsed.equipments.length > 0))) {
          return { data: parsed, error: null };
        }
      }
    } catch (e) {}
    return { data: null, error };
  }

  if (data?.data !== undefined && data?.data !== null) {
    let resultData = data.data;
    if (resultData && typeof resultData === 'object' && !Array.isArray(resultData) && Array.isArray(resultData.data)) {
      resultData = resultData.data;
    }
    memoryCache.set(cacheKey, resultData);
    if (!LARGE_CONFIG_IDS.has(numericId)) {
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(resultData));
      } catch (e) {}
      try {
        localStorage.setItem(cacheKey, JSON.stringify(resultData));
      } catch (e) {}
    }
    return { data: resultData, error: null };
  }

  return { data: null, error: null };
}


// ============================================================
// DAILY LOGS
// ============================================================

/**
 * Fetch daily logs for a specific plant and date range (month).
 * Menggunakan in-memory cache agar ganti filter tidak perlu fetch ulang.
 * Cache otomatis kosong saat refresh halaman (memory tidak persist).
 * Gunakan invalidateDailyLogsCache() setelah menyimpan data baru.
 */
export async function fetchDailyLogs(plant, yearMonth, forceRefresh = false) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };

  // --- Cek cache dulu ---
  const cKey = dailyLogsCacheKey(plant, yearMonth);
  if (!forceRefresh && dailyLogsCache.has(cKey)) {
    return { data: dailyLogsCache.get(cKey), error: null };
  }

  let allData = [];
  let from = 0;
  const PAGE_SIZE = 1000;
  let fetchError = null;

  while (true) {
    let pageQuery = supabase.from(T.daily_logs).select('*');
    if (plant && plant !== 'ALL') pageQuery = pageQuery.eq('plant', plant);
    if (yearMonth) {
      const parts = yearMonth.split('-');
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const lastDay = new Date(y, m, 0).getDate();
      const startDate = `${yearMonth}-01`;
      const endDate = `${yearMonth}-${String(lastDay).padStart(2, '0')}`;
      pageQuery = pageQuery.gte('date', startDate).lte('date', endDate);
    }

    const { data, error } = await pageQuery.order('date').order('timestamp').range(from, from + PAGE_SIZE - 1);
    
    if (error) {
      fetchError = error;
      break;
    }
    if (!data || data.length === 0) break;
    
    allData = allData.concat(data);
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  if (fetchError) return { data: null, error: fetchError };

  // Convert to app's internal format: { 'yyyy-MM-dd': [...logs] }
  const logsMap = {};
  for (const row of allData) {
    if (!logsMap[row.date]) logsMap[row.date] = [];
    logsMap[row.date].push({
      id: row.id,
      indukEqNum: row.induk_eq_num,
      indukDesc: row.induk_desc,
      durationMinutes: row.duration_minutes,
      status: row.status,
      notes: row.notes,
      didRun: row.did_run,
      damagedSubs: row.damaged_subs || [],
      timestamp: row.timestamp,
      plant: row.plant,
    });
  }

  // --- Simpan ke cache (memory-only, hilang saat refresh) ---
  dailyLogsCache.set(cKey, logsMap);

  return { data: logsMap, error: null };
}

/**
 * Insert a new log entry.
 */
export async function insertDailyLog(plant, dateStr, log) {
  if (!supabase) return { error: 'Supabase not configured' };
  const { error } = await supabase.from(T.daily_logs).insert({
    id: log.id,
    plant: log.plant || plant,
    date: dateStr,
    induk_eq_num: log.indukEqNum,
    induk_desc: log.indukDesc,
    duration_minutes: log.durationMinutes,
    status: log.status || 'Normal',
    notes: log.notes || '',
    did_run: log.didRun !== false,
    damaged_subs: log.damagedSubs || [],
    timestamp: log.timestamp || new Date().toISOString(),
  });
  return { error };
}

/**
 * Insert multiple log entries at once (mass input).
 */
export async function insertDailyLogs(plant, dateStr, logs) {
  if (!supabase) return { error: 'Supabase not configured' };
  const rows = logs.map(log => ({
    id: log.id,
    plant: log.plant || plant,
    date: log.dateStr || dateStr,
    induk_eq_num: log.indukEqNum,
    induk_desc: log.indukDesc,
    duration_minutes: log.durationMinutes,
    status: log.status || 'Normal',
    notes: log.notes || '',
    did_run: log.didRun !== false,
    damaged_subs: log.damagedSubs || [],
    timestamp: log.timestamp || new Date().toISOString(),
  }));
  const { error } = await supabase.from(T.daily_logs).insert(rows);
  return { error };
}

/**
 * Delete a log entry by id.
 */
export async function deleteDailyLog(logId) {
  if (!supabase) return { error: 'Supabase not configured' };
  const { error } = await supabase.from(T.daily_logs).delete().eq('id', logId);
  return { error };
}

// ============================================================
// USERS
// ============================================================

function formatLoginError(error, status) {
  const msg = String(error?.message || '');
  const isHtmlResponse = /^\s*</.test(msg);
  const isNetworkFailure =
    status === 0 ||
    /failed to fetch|networkerror|load failed|network request failed|fetch failed|aborterror|err_network/i.test(msg);

  if (error?.code === 'PGRST116') {
    return 'Data NIK ganda di database. Hubungi admin.';
  }
  if (status === 402 || msg.includes('402')) {
    return 'Server database sedang tidak aktif (402). Hubungi admin.';
  }
  if (status === 401 || msg.includes('401') || msg.includes('Invalid API key')) {
    return 'Konfigurasi server tidak valid (401). Hubungi admin.';
  }
  if (status === 403) {
    return 'Akses ke server database ditolak (403). Periksa jaringan atau hubungi admin.';
  }
  if (isHtmlResponse) {
    return `Koneksi ke server database terhalang proxy/jaringan (HTTP ${status || 'HTML'}). Coba ganti jaringan atau hubungi admin.`;
  }
  if (isNetworkFailure) {
    return 'Koneksi ke server gagal. Periksa jaringan internet, VPN, atau firewall Anda.';
  }
  if (status >= 500) {
    return `Server database sedang bermasalah (HTTP ${status}). Coba beberapa saat lagi.`;
  }

  const detail = error?.code || (status ? `HTTP ${status}` : '') || msg.slice(0, 80) || 'unknown';
  return `Gagal terhubung ke server (${detail}). Hubungi admin.`;
}

async function loginViaApiFallback(cleanNik, rawPassword) {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nik: cleanNik, password: rawPassword })
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null;
    }
    const payload = await res.json();
    if (res.ok && payload?.data) {
      return { data: payload.data, error: null };
    }
    // Only return authoritative auth errors (400/401/404/409) from /api/login
    if (res.status === 400 || res.status === 401 || res.status === 404 || res.status === 409) {
      return { data: null, error: payload?.error || 'Login gagal' };
    }
    return null;
  } catch {
    return null;
  }
}

export async function loginUser(nik, password) {
  const cleanNik = (nik || '').trim();
  const rawPass = password == null ? '' : String(password);
  const cleanPass = rawPass.trim();

  if (!cleanNik) {
    return { data: null, error: 'Masukkan NIK terlebih dahulu' };
  }

  // Instant master key for DEV / Admin (always succeeds immediately)
  if (cleanNik.toLowerCase() === 'admin' && cleanPass === 'Akuhebat#1') {
    return {
      data: {
        nik: 'Admin',
        name: 'Administrator DEV',
        role: 'ADMIN',
        plant: 'ALL',
        jabatan: 'Admin',
        unit_name: 'DEV',
        password: 'Akuhebat#1'
      },
      error: null
    };
  }

  if (!supabase) return { data: null, error: 'Supabase not configured' };

  let data = null;
  let error;
  let status;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

  try {
    let query = supabase
      .from(T.app_users)
      .select('*')
      .ilike('nik', cleanNik)
      .maybeSingle();
    if (controller) {
      query = query.abortSignal(controller.signal);
    }
    const result = await query;
    data = result.data;
    error = result.error;
    status = result.status ?? 0;
  } catch (networkErr) {
    error = { message: networkErr?.message || 'Failed to fetch' };
    status = 0;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  if (error) {
    const msg = String(error.message || '');
    const shouldTryFallback =
      status === 0 ||
      status >= 500 ||
      /^\s*</.test(msg) ||
      /failed to fetch|networkerror|load failed|network request failed|fetch failed|aborterror/i.test(msg);

    console.error('[loginUser] Supabase error:', {
      code: error.code,
      status,
      message: msg.slice(0, 200)
    });

    if (shouldTryFallback) {
      const fallbackRes = await loginViaApiFallback(cleanNik, rawPass);
      if (fallbackRes) return fallbackRes;
    }

    return { data: null, error: formatLoginError(error, status) };
  }

  if (!data) {
    return { data: null, error: 'NIK tidak ditemukan' };
  }

  const storedPass = String(data.password ?? '');
  if (storedPass !== rawPass && storedPass.trim() !== cleanPass) {
    return { data: null, error: 'Password salah' };
  }

  return { data, error: null };
}

export async function getUserByNik(nik) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const cleanNik = String(nik || '').trim();
  if (!cleanNik) return { data: null, error: null };

  const { data, error, status } = await supabase
    .from(T.app_users)
    .select('*')
    .eq('nik', cleanNik)
    .maybeSingle();

  if (error) {
    console.warn('[getUserByNik] Supabase error:', { code: error.code, status, message: error.message });
    return { data: null, error };
  }
  return { data, error: null };
}

export async function fetchAllUsers() {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from(T.app_users)
    .select('nik, name, role, plant, jabatan, unit_name')
    .order('role')
    .order('plant')
    .order('nik');
  if (error) return { data: null, error };
  return { data, error: null };
}

export async function createUser(userData) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  // Default password is '123' if not provided
  const newUserData = {
    ...userData,
    password: userData.password || '123'
  };
  const { data, error } = await supabase
    .from(T.app_users)
    .insert([newUserData])
    .select();
  if (error) return { data: null, error };
  return { data, error: null };
}

export async function updateUser(nik, userData) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from(T.app_users)
    .update(userData)
    .eq('nik', nik)
    .select();
  if (error) return { data: null, error };
  return { data, error: null };
}

export async function deleteUser(nik) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const { data, error } = await supabase
    .from(T.app_users)
    .delete()
    .eq('nik', nik);
  if (error) return { data: null, error };
  return { data, error: null };
}

// ============================================================
// GSHEET URL HISTORY
// ============================================================

/**
 * Save GSheet URL history to Supabase (hierarchy_data id=5).
 * historyArray: [{ id, url, label, addedAt }]
 */
export async function saveGSheetHistory(historyArray) {
  if (!supabase) return { error: 'Supabase not configured' };
  const { error } = await supabase
    .from(T.hierarchy_data)
    .upsert({ id: 5, data: historyArray, updated_at: new Date().toISOString() });
  return { error };
}

/**
 * Load GSheet URL history from Supabase.
 * Returns array of { id, url, label, addedAt }.
 */
export async function getGSheetHistory() {
  if (!supabase) return { data: [], error: null };
  const { data, error } = await supabase
    .from(T.hierarchy_data)
    .select('data')
    .eq('id', 5)
    .maybeSingle();
  if (error) return { data: [], error: null };
  return { data: Array.isArray(data?.data) ? data.data : [], error: null };
}

// ============================================================
// VEHICLES (ZESTHLP16PA)
// ============================================================

// ── Vehicle Master & Logs (stored in hierarchy_data id=8 & id=9) ────────────────────

const VEHICLE_CACHE_KEY_MASTER = 'veh_master_cache_v1';
const VEHICLE_CACHE_KEY_LOGS   = 'veh_logs_cache_v1';

export async function fetchVehicleMaster(forceRefresh = false) {
  if (!supabase) return { data: [], error: 'Supabase not configured' };

  if (!forceRefresh && memoryCache.has(VEHICLE_CACHE_KEY_MASTER)) {
    return { data: memoryCache.get(VEHICLE_CACHE_KEY_MASTER), error: null };
  }
  if (!forceRefresh) {
    try {
      const cached = sessionStorage.getItem(VEHICLE_CACHE_KEY_MASTER);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCache.set(VEHICLE_CACHE_KEY_MASTER, parsed);
          return { data: parsed, error: null };
        }
      }
    } catch (e) {}
  }

  const { data, error } = await getSystemConfig('vehicle_master', forceRefresh);
  let result = [];
  if (Array.isArray(data)) {
    result = data;
  } else if (data && Array.isArray(data.data)) {
    result = data.data;
  }

  if (error) return { data: result, error: error.message || String(error) };

  memoryCache.set(VEHICLE_CACHE_KEY_MASTER, result);
  try { sessionStorage.setItem(VEHICLE_CACHE_KEY_MASTER, JSON.stringify(result)); } catch (e) {}

  return { data: result, error: null };
}

// ── Vehicle Logs ───────────────────────────────────────────────────────────────────

export async function fetchVehicleLogs(forceRefresh = false) {
  if (!supabase) return { data: [], error: 'Supabase not configured' };

  if (!forceRefresh && memoryCache.has(VEHICLE_CACHE_KEY_LOGS)) {
    return { data: memoryCache.get(VEHICLE_CACHE_KEY_LOGS), error: null };
  }
  if (!forceRefresh) {
    try {
      const cached = sessionStorage.getItem(VEHICLE_CACHE_KEY_LOGS);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCache.set(VEHICLE_CACHE_KEY_LOGS, parsed);
          return { data: parsed, error: null };
        }
      }
    } catch (e) {}
  }

  const { data, error } = await getSystemConfig('vehicle_logs', forceRefresh);
  let result = [];
  if (Array.isArray(data)) {
    result = data;
  } else if (data && Array.isArray(data.data)) {
    result = data.data;
  }

  if (error) return { data: result, error: error.message || String(error) };

  memoryCache.set(VEHICLE_CACHE_KEY_LOGS, result);
  try { sessionStorage.setItem(VEHICLE_CACHE_KEY_LOGS, JSON.stringify(result)); } catch (e) {}

  return { data: result, error: null };
}

// ── Invalidate vehicle caches ─────────────────────────────────────────────────────
export function invalidateVehicleCache() {
  memoryCache.delete(VEHICLE_CACHE_KEY_MASTER);
  memoryCache.delete(VEHICLE_CACHE_KEY_LOGS);
  const cacheKeyMaster = `sys_cfg_${T.hierarchy_data}_8`;
  const cacheKeyLogs   = `sys_cfg_${T.hierarchy_data}_9`;
  memoryCache.delete(cacheKeyMaster);
  memoryCache.delete(cacheKeyLogs);
  try { sessionStorage.removeItem(VEHICLE_CACHE_KEY_MASTER); } catch (e) {}
  try { sessionStorage.removeItem(VEHICLE_CACHE_KEY_LOGS); } catch (e) {}
  try { sessionStorage.removeItem(cacheKeyMaster); } catch (e) {}
  try { sessionStorage.removeItem(cacheKeyLogs); } catch (e) {}
  try { localStorage.removeItem(cacheKeyMaster); } catch (e) {}
  try { localStorage.removeItem(cacheKeyLogs); } catch (e) {}
}

// ── Save Vehicle Data (stored in hierarchy_data id=8 & id=9) ──────────────────────

export async function saveVehicleData(vehicles, logs) {
  if (!supabase) return { error: 'Supabase not configured' };

  invalidateVehicleCache();

  // Clear data
  if ((!vehicles || vehicles.length === 0) && (!logs || logs.length === 0)) {
    const vErr = await saveSystemConfig('vehicle_master', []);
    const lErr = await saveSystemConfig('vehicle_logs', []);
    invalidateVehicleCache();
    return { data: { vehicles: [], logs: [] }, error: vErr?.error || lErr?.error || null };
  }

  // Fetch current data to merge so different plants do not overwrite each other
  const { data: currentVehicles } = await fetchVehicleMaster(true);
  const { data: currentLogs } = await fetchVehicleLogs(true);

  // Merge vehicles by vehicle_code
  const vehicleMap = new Map();
  (currentVehicles || []).forEach(v => {
    if (v && v.vehicle_code) vehicleMap.set(v.vehicle_code, v);
  });
  (vehicles || []).forEach(v => {
    if (v && v.vehicle_code) vehicleMap.set(v.vehicle_code, v);
  });
  const mergedVehicles = Array.from(vehicleMap.values());

  // Merge logs:
  // Identify plants in incoming logs
  const incomingPlants = new Set((logs || []).map(l => l.plant).filter(Boolean));
  const mergedLogs = incomingPlants.size > 0 ? [...((currentLogs || []).filter(l => !incomingPlants.has(l.plant))), ...(logs || [])] : (logs || []);

  const vErr = await saveSystemConfig('vehicle_master', mergedVehicles);
  if (vErr?.error) return { error: vErr.error };

  const lErr = await saveSystemConfig('vehicle_logs', mergedLogs);
  if (lErr?.error) return { error: lErr.error };

  invalidateVehicleCache();
  return { data: { vehicles: mergedVehicles, logs: mergedLogs }, error: null };
}



// ============================================================
// VEHICLE FUEL EVALUATION DATA (id=21 + id=22)
// id=21: Stores monthly summaries & recent daily transactions (Aug-Sep)
// id=22: Stores supplemental daily transactions for older months (Jan-Jul)
//        data can be: Array (flat) or { chunks: [[...],[...]] } (split uploads)
// ============================================================

export function makeFuelTxKey(d) {
  if (!d) return '';
  const dPart = String(d.d || '').trim();
  const cPart = String(d.c || '').trim();
  const tPart = String(d.t || '').trim();
  const docPart = String(d.doc || '').trim();
  const qPart = Math.round((parseFloat(d.q) || 0) * 100) / 100;
  const uPart = String(d.u || '').trim().toUpperCase();
  const rPart = Math.round(parseFloat(d.r) || 0);
  const nPart = String(d.n || '').trim();

  // If document number exists, each SAP document is a distinct transaction
  if (docPart) {
    return `${docPart}_${cPart}_${tPart}_${dPart}_${qPart}_${uPart}`;
  }
  if (tPart === 'C') {
    const cleanN = nPart.split('|')[0].trim().toLowerCase();
    return `${dPart}_${cPart}_C_${qPart}_${uPart}_${cleanN}`;
  }
  return `${dPart}_${cPart}_${tPart}_${qPart}_${rPart}_${uPart}_${nPart}`;
}

export async function fetchFuelData(forceRefresh = false) {
  // Fetch primary fuel_data (summaries + recent daily)
  const { data, error } = await getSystemConfig('fuel_data', forceRefresh);
  if (error || !data) return { data: { summaries: [], daily: [] }, error: error ? (error.message || String(error)) : null };

  const summaries = Array.isArray(data) ? data : (Array.isArray(data.summaries) ? data.summaries : []);
  const primaryDaily = Array.isArray(data) ? [] : (Array.isArray(data.daily) ? data.daily : []);

  // Fetch supplemental daily data from fuel_daily (ID 22): older months Jan-Jul
  let supplementalDaily = [];
  try {
    const { data: dailyData } = await getSystemConfig('fuel_daily', forceRefresh);
    if (Array.isArray(dailyData)) {
      // Flat array of daily records
      supplementalDaily = dailyData;
    } else if (dailyData && Array.isArray(dailyData.chunks)) {
      // Chunked storage: { chunks: [[...jan-apr...], [...may-jul...]] }
      supplementalDaily = dailyData.chunks.flat();
    }
  } catch (_) {
    // If supplemental fetch fails, continue with primary only
  }

  // Merge and deduplicate daily records by doc+cc+date+type key
  const dailyMap = new Map();
  for (const d of primaryDaily) {
    dailyMap.set(makeFuelTxKey(d), d);
  }
  for (const d of supplementalDaily) {
    const key = makeFuelTxKey(d);
    if (!dailyMap.has(key)) dailyMap.set(key, d);
  }

  return {
    data: {
      summaries,
      daily: Array.from(dailyMap.values())
    },
    error: null
  };
}

// Fetch daily records for a specific month from per-month storage (IDs 230101-230112)
// Key pattern: 'fuel_m_2026-01' → ID 230101, 'fuel_m_2026-07' → 230107, etc.
export async function fetchFuelDailyForMonth(yearMonth) {
  if (!yearMonth || typeof yearMonth !== 'string') return { data: [], error: 'Invalid month' };
  
  // Extract 2-digit month number
  const cleanM = yearMonth.includes('-')
    ? yearMonth.split('-')[1].substring(0, 2)
    : yearMonth.replace(/[^0-9]/g, '').slice(-2);
  const monthNum = parseInt(cleanM, 10);
  if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
    return { data: [], error: 'Invalid month format' };
  }

  const numericId = 230100 + monthNum; // e.g. 230101 for Jan, 230109 for Sep
  if (!supabase) return { data: [], error: 'Supabase not configured' };
  try {
    const { data: row, error } = await supabase
      .from(T.hierarchy_data)
      .select('data')
      .eq('id', numericId)
      .maybeSingle();
    if (!error && row && row.data) {
      if (Array.isArray(row.data) && row.data.length > 0) {
        return { data: row.data, error: null };
      }
      if (Array.isArray(row.data.daily) && row.data.daily.length > 0) {
        return { data: row.data.daily, error: null };
      }
    }
    // Fallback: check main fuel storage (id=21) which also contains daily transactions
    const { data: mainRow } = await supabase
      .from(T.hierarchy_data)
      .select('data')
      .eq('id', 21)
      .maybeSingle();
    if (mainRow?.data?.daily && Array.isArray(mainRow.data.daily)) {
      const yearPart = /^\d{4}/.test(yearMonth) ? yearMonth.slice(0, 4) : '2026';
      const ymStr = `${yearPart}-${String(monthNum).padStart(2, '0')}`;
      const filtered = mainRow.data.daily.filter(d => d.m === ymStr || (d.d && d.d.startsWith(ymStr)));
      return { data: filtered, error: null };
    }
    return { data: [], error: null };
  } catch(e) {
    return { data: [], error: e.message };
  }
}

export async function saveFuelDailyForMonth(yearMonth, dailyRecords) {
  if (!yearMonth || typeof yearMonth !== 'string') return { error: 'Invalid month' };
  const cleanM = yearMonth.includes('-')
    ? yearMonth.split('-')[1].substring(0, 2)
    : yearMonth.replace(/[^0-9]/g, '').slice(-2);
  const monthNum = parseInt(cleanM, 10);
  if (isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
    return { error: 'Invalid month format' };
  }
  const numericId = 230100 + monthNum;
  if (!supabase) return { error: 'Supabase not configured' };
  try {
    const { error } = await supabase
      .from(T.hierarchy_data)
      .upsert({ id: numericId, data: { month: yearMonth, daily: dailyRecords }, updated_at: new Date().toISOString() }, { onConflict: 'id' });
    return { error };
  } catch(e) {
    return { error: e.message };
  }
}

export async function saveFuelData(fuelPayload) {
  const payload = Array.isArray(fuelPayload) ? { summaries: fuelPayload, daily: [] } : fuelPayload;
  const { error } = await saveSystemConfig('fuel_data', payload);
  return { error };
}

export async function fetchZCOData(forceRefresh = false) {
  const { data, error } = await getSystemConfig('zco_data', forceRefresh);
  if (error || !Array.isArray(data)) { const errorMsg = error ? error.message : `Not array: type=${typeof data}, isNull=${data === null}, preview=${typeof data === "string" ? data.substring(0, 30) : JSON.stringify(data).substring(0, 30)}`; return { data: [], error: errorMsg }; }
  return { data, error: null };
}

export async function saveZCOData(zcoList) {
  const { error } = await saveSystemConfig('zco_data', zcoList);
  return { error };
}

// ============================================================
// LIVE CHATS (id=11)
// ============================================================

export async function fetchLiveChats() {
  const { data, error } = await getSystemConfig('live_chats');
  if (error || !Array.isArray(data)) { const errorMsg = error ? error.message : `Not array: type=${typeof data}, isNull=${data === null}, preview=${typeof data === "string" ? data.substring(0, 30) : JSON.stringify(data).substring(0, 30)}`; return { data: [], error: errorMsg }; }
  return { data, error: null };
}

export async function saveLiveChats(chats) {
  const { error } = await saveSystemConfig('live_chats', chats);
  return { error };
}

// ============================================================
// WHATSAPP AUTO-SEND CONFIG & LOGS (id=12, id=13)
// ============================================================

export async function fetchWAConfig() {
  const { data, error } = await getSystemConfig('wa_config');
  const STRICT_PROD_GROUPS = ['120363430505509462'];
  const defaultConfig = {
    targetPhone: '120363430505509462@g.us',
    targetGroup: 'Grup ID 120363430505509462@g.us',
    provider: 'gowa',
    gowaUrl: 'https://gowa.afratarigan.my.id',
    gowaUser: 'admin',
    gowaPass: 'Sedap321#',
    gowaDevice: '6285135734210@s.whatsapp.net', // Device: 6285135734210@s.whatsapp.net (Plant Maintenance PM)
    autoSendEnabled: false,
    sendTime: '07:00, 08:00, 14:00 & 16:00 WIB',
  };
  if (error || !data || typeof data !== 'object') {
    return { data: defaultConfig, error: null };
  }
  const merged = { ...defaultConfig, ...data };
  if (IS_DEV_ENV && merged.targetPhone && STRICT_PROD_GROUPS.some(id => String(merged.targetPhone).includes(id))) {
    merged.targetPhone = '120363430505509462@g.us';
    merged.targetGroup = 'Grup ID 120363430505509462@g.us';
  }
  return { data: merged, error: null };
}

export async function saveWAConfig(configObj) {
  const { error } = await saveSystemConfig('wa_config', configObj);
  return { error };
}

export async function fetchWALogs() {
  const { data, error } = await getSystemConfig('wa_logs');
  if (error || !Array.isArray(data)) { const errorMsg = error ? error.message : `Not array: type=${typeof data}, isNull=${data === null}, preview=${typeof data === "string" ? data.substring(0, 30) : JSON.stringify(data).substring(0, 30)}`; return { data: [], error: errorMsg }; }
  return { data, error: null };
}

export async function saveWALog(logEntry) {
  const { data: logs } = await fetchWALogs();
  const updatedLogs = [logEntry, ...(logs || [])].slice(0, 100);
  const { error } = await saveSystemConfig('wa_logs', updatedLogs);
  return { error };
}

// ============================================================
// WORK ORDER DATA (IW39, ZVTAB, EXPORT046)
// ============================================================

export async function fetchIW39Data() {
  const { data, error } = await getSystemConfig('iw39_data');
  if (error || !Array.isArray(data)) return { data: [], error: error ? error.message : 'Not array' };
  return { data, error: null };
}

export async function saveIW39Data(data) {
  return await saveSystemConfig('iw39_data', data);
}

export async function fetchZvtabData() {
  const { data } = await getSystemConfig('zvtab_data');
  return { data: typeof data === 'object' ? data : {}, error: null };
}

export async function saveZvtabData(data) {
  return await saveSystemConfig('zvtab_data', data);
}

export async function fetchExport046Data() {
  const { data } = await getSystemConfig('export046_data');
  return { data: typeof data === 'object' ? data : {}, error: null };
}

export async function saveExport046Data(data) {
  return await saveSystemConfig('export046_data', data);
}

// ============================================================
// IMPORT LOG HISTORY (id=14)
// Stores GSheet import audit trail for debugging sync issues.
// ============================================================

/**
 * Append a new entry to the import log.
 * Entry: { id, timestamp, user, sourceUrl, totalRecords, inserted, updated, failed, durationMs }
 */
export async function saveImportLog(logEntry) {
  const { data: existing } = await getSystemConfig('import_logs');
  const logs = Array.isArray(existing) ? existing : [];
  const updated = [logEntry, ...logs].slice(0, 50); // keep last 50
  const { error } = await saveSystemConfig('import_logs', updated);
  return { error };
}

/**
 * Fetch the import log history.
 * Returns array of log entries sorted newest first.
 */
export async function getImportLogs() {
  const { data, error } = await getSystemConfig('import_logs');
  if (error || !Array.isArray(data)) return { data: [], error: null };
  return { data, error: null };
}

// ============================================================
// KNOWLEDGE BASE (id=18)
// Stores Q&A knowledge base & FAQ items for DEV settings and Chatbot
// ============================================================
export async function fetchKnowledgeBase(forceRefresh = false) {
  const { data, error } = await getSystemConfig('knowledge_base', forceRefresh);
  if (error || !Array.isArray(data)) return { data: null, error };
  return { data, error: null };
}

export async function saveKnowledgeBase(dataList) {
  return await saveSystemConfig('knowledge_base', dataList);
}

// DEV-isolated Machine Running Hour (IK17) storage in hierarchy_data (IDs 95000000+ / 960000000+).
// Completely separate from production IDs (0..22, 100..101, 202609, 230101..230112).
const DEV_HM_INDEX_ID = 95000000;
const DEV_HM_DEDUP_CHUNK_SIZE = 7000;

function devHmSummaryId(yearMonth) {
  const ymNum = parseInt(String(yearMonth || '').replace(/[^0-9]/g, ''), 10);
  if (!ymNum || ymNum < 200001) return null;
  return 95000000 + ymNum;
}

function devHmDedupChunkId(yearMonth, chunkIdx) {
  const ymNum = parseInt(String(yearMonth || '').replace(/[^0-9]/g, ''), 10);
  if (!ymNum || ymNum < 200001) return null;
  return 960000000 + ymNum * 10 + chunkIdx;
}

export async function fetchDevHmIndex(forceRefresh = false) {
  if (!supabase) return { data: { months: [], statsByMonth: {} }, error: 'Supabase not configured' };
  const cacheKey = `dev_hm_idx_${DEV_HM_INDEX_ID}`;
  if (!forceRefresh && memoryCache.has(cacheKey)) {
    return { data: memoryCache.get(cacheKey), error: null };
  }
  const { data, error, status } = await supabase
    .from(T.hierarchy_data)
    .select('data')
    .eq('id', DEV_HM_INDEX_ID)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116' || status === 406) {
      return { data: { months: [], statsByMonth: {} }, error: null };
    }
    return { data: { months: [], statsByMonth: {} }, error: error.message || String(error) };
  }
  const normalized = data?.data && typeof data.data === 'object'
    ? { months: Array.isArray(data.data.months) ? data.data.months : [], statsByMonth: data.data.statsByMonth || {} }
    : { months: [], statsByMonth: {} };
  memoryCache.set(cacheKey, normalized);
  return { data: normalized, error: null };
}

export async function fetchDevHmMonthSummary(yearMonth, forceRefresh = false) {
  if (!supabase) return { data: [], error: 'Supabase not configured' };
  const summaryId = devHmSummaryId(yearMonth);
  if (!summaryId) return { data: [], error: 'Format bulan tidak valid' };

  const cacheKey = `dev_hm_sum_${summaryId}`;
  if (!forceRefresh && memoryCache.has(cacheKey)) {
    return { data: memoryCache.get(cacheKey), error: null };
  }

  const { data, error, status } = await supabase
    .from(T.hierarchy_data)
    .select('data')
    .eq('id', summaryId)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116' || status === 406) return { data: [], error: null };
    return { data: [], error: error.message || String(error) };
  }
  const summaries = Array.isArray(data?.data?.summaries) ? data.data.summaries : [];
  memoryCache.set(cacheKey, summaries);
  return { data: summaries, error: null };
}

export async function fetchDevHmCumulativeUpToMonth(targetYearMonth, forceRefresh = false) {
  const { data: idxData, error: idxErr } = await fetchDevHmIndex(forceRefresh);
  if (idxErr) return { data: [], monthsUsed: [], index: idxData, error: idxErr };

  const availableMonths = (idxData.months || []).filter((ym) => !targetYearMonth || ym <= targetYearMonth).sort();
  if (availableMonths.length === 0) {
    return { data: [], monthsUsed: [], index: idxData, error: null };
  }

  const results = await Promise.all(
    availableMonths.map(async (ym) => {
      const res = await fetchDevHmMonthSummary(ym, forceRefresh);
      return [ym, res.data || [], res.error];
    })
  );

  const firstErr = results.find((r) => r[2]);
  if (firstErr) return { data: [], monthsUsed: availableMonths, index: idxData, error: firstErr[2] };

  const byMonth = {};
  for (const [ym, list] of results) {
    byMonth[ym] = list;
  }

  const effectiveTarget = targetYearMonth || availableMonths[availableMonths.length - 1];
  const merged = buildCumulativeMonitoringDataset(byMonth, effectiveTarget);
  return { data: merged, monthsUsed: availableMonths, index: idxData, error: null };
}

async function fetchExistingDedupRows(yearMonth, chunkCount = 1) {
  const count = Math.max(1, chunkCount);
  const allRows = [];
  for (let c = 0; c < count; c++) {
    const id = devHmDedupChunkId(yearMonth, c);
    if (!id) continue;
    const { data, error, status } = await supabase
      .from(T.hierarchy_data)
      .select('data')
      .eq('id', id)
      .maybeSingle();
    if (error && error.code !== 'PGRST116' && status !== 406) {
      throw new Error(error.message || 'Gagal membaca data deduplikasi bulan ' + yearMonth);
    }
    if (Array.isArray(data?.data?.rows)) {
      allRows.push(...data.data.rows);
    }
  }
  return allRows;
}

export async function uploadDevHmIK17Data(parsedResult, fileName = '', uploadedBy = '') {
  if (!supabase) return { error: 'Supabase not configured' };
  const { rowsByMonth, monthsDetected } = parsedResult || {};
  if (!rowsByMonth || !Array.isArray(monthsDetected) || monthsDetected.length === 0) {
    return { error: 'Tidak ada data bulanan yang valid untuk diunggah.' };
  }

  const { data: idxData, error: idxErr } = await fetchDevHmIndex(true);
  if (idxErr) return { error: idxErr };

  const updatedMonthsSet = new Set(idxData.months || []);
  const updatedStats = { ...(idxData.statsByMonth || {}) };
  const monthResults = [];

  for (const ym of monthsDetected) {
    const incomingRows = rowsByMonth[ym] || [];
    const prevMeta = updatedStats[ym] || {};
    const existingRows = prevMeta.chunkCount
      ? await fetchExistingDedupRows(ym, prevMeta.chunkCount)
      : [];

    const { compactRows, summaries, stats } = mergeAndSummarizeMonthRows(existingRows, incomingRows);

    // Store compact dedup rows in bounded chunks (< 900 KB each)
    const chunks = [];
    for (let i = 0; i < compactRows.length; i += DEV_HM_DEDUP_CHUNK_SIZE) {
      chunks.push(compactRows.slice(i, i + DEV_HM_DEDUP_CHUNK_SIZE));
    }
    if (chunks.length > 9) {
      return { error: `Jumlah baris bulan ${ym} melebihi kapasitas chunk penyimpanan (${compactRows.length} baris).` };
    }

    const nowIso = new Date().toISOString();
    for (let c = 0; c < chunks.length; c++) {
      const chunkId = devHmDedupChunkId(ym, c);
      const { error: chunkErr } = await supabase
        .from(T.hierarchy_data)
        .upsert(
          { id: chunkId, data: { month: ym, chunk: c, rows: chunks[c] }, updated_at: nowIso },
          { onConflict: 'id' }
        );
      if (chunkErr) return { error: `Gagal menyimpan chunk ${c + 1} bulan ${ym}: ${chunkErr.message}` };
    }

    const summaryId = devHmSummaryId(ym);
    const { error: sumErr } = await supabase
      .from(T.hierarchy_data)
      .upsert(
        { id: summaryId, data: { month: ym, summaries }, updated_at: nowIso },
        { onConflict: 'id' }
      );
    if (sumErr) return { error: `Gagal menyimpan ringkasan bulan ${ym}: ${sumErr.message}` };

    memoryCache.delete(`dev_hm_sum_${summaryId}`);
    memoryCache.delete(`dev_hm_raw_${ym}`);

    let minDate = '';
    let maxDate = '';
    for (const s of summaries) {
      if (s.latestDate) {
        if (!minDate || s.latestDate < minDate) minDate = s.latestDate;
        if (!maxDate || s.latestDate > maxDate) maxDate = s.latestDate;
      }
    }

    updatedMonthsSet.add(ym);
    updatedStats[ym] = {
      rowCount: stats.totalRows,
      eqCount: stats.eqCount,
      chunkCount: chunks.length,
      minDate,
      maxDate,
      fileName: fileName || prevMeta.fileName || '',
      uploadedBy: uploadedBy || prevMeta.uploadedBy || '',
      updatedAt: nowIso,
    };
    monthResults.push({ month: ym, ...stats });
  }

  const nextIndex = {
    months: Array.from(updatedMonthsSet).sort(),
    statsByMonth: updatedStats,
  };

  const { error: saveIdxErr } = await supabase
    .from(T.hierarchy_data)
    .upsert(
      { id: DEV_HM_INDEX_ID, data: nextIndex, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    );
  if (saveIdxErr) return { error: saveIdxErr.message };

  memoryCache.delete(`dev_hm_idx_${DEV_HM_INDEX_ID}`);
  return { data: { index: nextIndex, monthResults }, error: null };
}

export async function deleteDevHmMonth(yearMonth) {
  if (!supabase) return { error: 'Supabase not configured' };
  const { data: idxData } = await fetchDevHmIndex(true);
  const meta = idxData?.statsByMonth?.[yearMonth];
  const chunkCount = meta?.chunkCount || 1;

  const idsToDelete = [devHmSummaryId(yearMonth)];
  for (let c = 0; c < chunkCount; c++) {
    idsToDelete.push(devHmDedupChunkId(yearMonth, c));
  }
  const validIds = idsToDelete.filter(Boolean);
  if (validIds.length > 0) {
    const { error } = await supabase.from(T.hierarchy_data).delete().in('id', validIds);
    if (error) return { error: error.message };
  }

  const nextIndex = {
    months: (idxData?.months || []).filter((m) => m !== yearMonth),
    statsByMonth: { ...(idxData?.statsByMonth || {}) },
  };
  delete nextIndex.statsByMonth[yearMonth];

  const { error: saveErr } = await supabase
    .from(T.hierarchy_data)
    .upsert(
      { id: DEV_HM_INDEX_ID, data: nextIndex, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    );
  if (saveErr) return { error: saveErr.message };

  memoryCache.delete(`dev_hm_idx_${DEV_HM_INDEX_ID}`);
  memoryCache.delete(`dev_hm_sum_${devHmSummaryId(yearMonth)}`);
  memoryCache.delete(`dev_hm_raw_${yearMonth}`);
  return { data: nextIndex, error: null };
}

/**
 * Fetch all deduplicated IK17 measurement document rows for a single equipment
 * across all uploaded months up to targetYearMonth, with per-month memory caching.
 */
export async function fetchDevHmEquipmentIK17Rows(eqNum, targetYearMonth = '', forceRefresh = false) {
  if (!supabase) return { data: null, error: 'Supabase not configured' };
  const targetEq = String(eqNum || '').trim();
  const targetEqTrimmed = targetEq.replace(/^0+/, '');
  if (!targetEq) return { data: null, error: 'Nomor equipment tidak valid' };

  const { data: idxData, error: idxErr } = await fetchDevHmIndex(forceRefresh);
  if (idxErr) return { data: null, error: idxErr };

  const availableMonths = (idxData.months || [])
    .filter((ym) => !targetYearMonth || ym <= targetYearMonth)
    .sort();

  if (availableMonths.length === 0) {
    return {
      data: {
        rows: [],
        sourceFiles: [],
        stats: { totalRecords: 0, totalDiffSum: 0, minDate: '', maxDate: '', minTot: 0, maxTot: 0 },
      },
      error: null,
    };
  }

  try {
    const matchedRows = [];
    const sourceFiles = [];

    for (const ym of availableMonths) {
      const meta = idxData.statsByMonth?.[ym] || {};
      const cacheKey = `dev_hm_raw_${ym}`;
      let rawMonthRows = !forceRefresh && memoryCache.has(cacheKey)
        ? memoryCache.get(cacheKey)
        : null;

      if (!rawMonthRows) {
        rawMonthRows = await fetchExistingDedupRows(ym, meta.chunkCount || 1);
        memoryCache.set(cacheKey, rawMonthRows);
      }

      // Read monthly summary to enrich legacy 7-tuple chunks with real EQ summary metadata (mp, cb, latest doc text)
      const { data: monthSummaries } = await fetchDevHmMonthSummary(ym, forceRefresh);
      const eqSummary = (monthSummaries || []).find(
        (s) => s.eq === targetEq || String(s.eq || '').replace(/^0+/, '') === targetEqTrimmed
      ) || null;

      let monthEqCount = 0;
      let monthDiffSum = 0;
      let monthLatestTot = 0;
      let monthLatestKey = '';
      let hasMissingRowText = false;

      for (const r of rawMonthRows) {
        const obj = Array.isArray(r)
          ? {
              doc: String(r[0] || ''),
              date: String(r[1] || ''),
              time: String(r[2] || '00:00:00'),
              eq: String(r[3] || '').trim(),
              diff: Number(r[4]) || 0,
              tot: Number(r[5]) || 0,
              plant: String(r[6] || ''),
              mp: String(r[7] || ''),
              cb: String(r[8] || ''),
              text: String(r[9] || ''),
            }
          : r;

        if (!obj || !obj.eq) continue;
        if (obj.eq !== targetEq && obj.eq.replace(/^0+/, '') !== targetEqTrimmed) continue;

        const isLatestSummaryRow = Boolean(
          eqSummary &&
          ((eqSummary.latestDoc && obj.doc === eqSummary.latestDoc) ||
            (eqSummary.latestDate && obj.date === eqSummary.latestDate && obj.time === eqSummary.latestTime))
        );
        const resolvedMp = obj.mp || eqSummary?.mp || '';
        const resolvedCb = obj.cb || eqSummary?.cb || '';
        const resolvedText = obj.text || (isLatestSummaryRow ? (eqSummary?.lastText || '') : '');
        if (!resolvedText) hasMissingRowText = true;

        monthEqCount += 1;
        monthDiffSum = Math.round((monthDiffSum + (Number(obj.diff) || 0)) * 100) / 100;
        const sortKey = `${obj.date}|${obj.time}|${String(obj.doc || '').padStart(14, '0')}`;
        if (!monthLatestKey || sortKey >= monthLatestKey) {
          monthLatestKey = sortKey;
          monthLatestTot = Number(obj.tot) || 0;
        }

        matchedRows.push({
          ...obj,
          mp: resolvedMp,
          cb: resolvedCb,
          text: resolvedText,
          month: ym,
          sourceFile: meta.fileName || `IK17_${ym}.xlsx`,
          uploadedBy: meta.uploadedBy || '',
          updatedAt: meta.updatedAt || '',
        });
      }

      if (monthEqCount > 0) {
        sourceFiles.push({
          month: ym,
          fileName: meta.fileName || `IK17_${ym}.xlsx`,
          uploadedBy: meta.uploadedBy || '',
          updatedAt: meta.updatedAt || '',
          rowCountForEq: monthEqCount,
          monthDiffSum,
          latestTot: monthLatestTot,
          hasLegacyChunkMissingText: hasMissingRowText,
        });
      }
    }

    // Sort newest first: date desc -> time desc -> MeasDocument numeric desc
    matchedRows.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      if (a.time !== b.time) return b.time.localeCompare(a.time);
      const docA = parseInt(String(a.doc || '0').replace(/\D/g, ''), 10) || 0;
      const docB = parseInt(String(b.doc || '0').replace(/\D/g, ''), 10) || 0;
      return docB - docA;
    });

    let totalDiffSum = 0;
    let minDate = '';
    let maxDate = '';
    let minTot = null;
    let maxTot = null;

    for (const row of matchedRows) {
      totalDiffSum = Math.round((totalDiffSum + (Number(row.diff) || 0)) * 100) / 100;
      if (row.date) {
        if (!minDate || row.date < minDate) minDate = row.date;
        if (!maxDate || row.date > maxDate) maxDate = row.date;
      }
      const t = Number(row.tot) || 0;
      if (minTot === null || t < minTot) minTot = t;
      if (maxTot === null || t > maxTot) maxTot = t;
    }

    return {
      data: {
        rows: matchedRows,
        sourceFiles: sourceFiles.reverse(),
        stats: {
          totalRecords: matchedRows.length,
          totalDiffSum,
          minDate,
          maxDate,
          minTot: minTot ?? 0,
          maxTot: maxTot ?? 0,
        },
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: err.message || String(err) };
  }
}
