const T_PARSED_EXCEL = 'parsed_excel';
const CHUNK_SIZE = 500;
const FETCH_BATCH_SIZE = 4;
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 400;

const IDB_NAME = 'pmreg5_wo_cache';
const IDB_VERSION = 1;
const IDB_STORE = 'datasets';

const LEGACY_LS_KEYS = {
  iw39: 'wo_iw39_data',
  zvtab: 'wo_zvtab_data',
  '046exp': 'wo_046exp_data',
};

function stripNullChars(str) {
  return str.split('\0').join('');
}

export function cleanText(value) {
  if (value === null || value === undefined) return '';
  return stripNullChars(String(value)).trim();
}

export function sanitizeForJsonb(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return stripNullChars(value);
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map(sanitizeForJsonb);
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const safeKey = stripNullChars(k);
      out[safeKey] = sanitizeForJsonb(v);
    }
    return out;
  }
  return stripNullChars(String(value));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(fn, { attempts = MAX_RETRY_ATTEMPTS, baseDelayMs = RETRY_BASE_DELAY_MS } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        await sleep(baseDelayMs * attempt);
      }
    }
  }
  throw lastError;
}

function generateUploadId() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function openWoDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveWoCache(key, payload) {
  try {
    const db = await openWoDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(payload, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function loadWoCache(key) {
  try {
    const db = await openWoDb();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

async function deleteWoCache(key) {
  try {
    const db = await openWoDb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore storage access restrictions
  }
}

function clearLegacyLocalStorage(type) {
  try {
    const key = LEGACY_LS_KEYS[type];
    if (key && typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

function readLegacyLocalStorage(type) {
  try {
    const key = LEGACY_LS_KEYS[type];
    if (!key || typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function countItems(data) {
  if (Array.isArray(data)) return data.length;
  if (data && typeof data === 'object') return Object.keys(data).length;
  return 0;
}

function buildChunks(data) {
  if (Array.isArray(data)) {
    const chunks = [];
    for (let i = 0; i < data.length; i += CHUNK_SIZE) {
      chunks.push(data.slice(i, i + CHUNK_SIZE));
    }
    return { kind: 'array', chunks, totalItems: data.length };
  }
  const entries = Object.entries(data || {});
  const chunks = [];
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    chunks.push(Object.fromEntries(entries.slice(i, i + CHUNK_SIZE)));
  }
  return { kind: 'object', chunks, totalItems: entries.length };
}

function getPartId(baseId, index, uploadId = null) {
  return uploadId ? `${baseId}__v_${uploadId}__part_${index}` : `${baseId}__part_${index}`;
}

export async function saveParsedExcelChunked(
  supabase,
  type,
  rawData,
  {
    fileName = '',
    uploadedBy = '',
    uploadedByNik = '',
    onProgress = () => {},
    baseSessionId = null,
  } = {}
) {
  if (!supabase) {
    throw new Error('Koneksi database Supabase tidak tersedia.');
  }

  const totalRaw = countItems(rawData);
  if (totalRaw === 0) {
    throw new Error('Data hasil pembacaan file kosong (0 baris).');
  }

  const baseId = baseSessionId || `global_${type}`;
  const uploadId = generateUploadId();
  const sanitized = sanitizeForJsonb(rawData);
  const { kind, chunks, totalItems } = buildChunks(sanitized);
  const savedAt = new Date().toISOString();
  const cleanFileName = cleanText(fileName);
  const cleanUploadedBy = cleanText(uploadedBy);
  const cleanUploadedByNik = cleanText(uploadedByNik);

  onProgress(20);

  // Write chunks under a versioned prefix so an interrupted or concurrent upload never corrupts active data.
  const writtenPartIds = [];
  for (let i = 0; i < chunks.length; i++) {
    const partId = getPartId(baseId, i, uploadId);
    try {
      await withRetry(async () => {
        const { error: partError } = await supabase
          .from(T_PARSED_EXCEL)
          .upsert(
            { session_id: partId, type, data: chunks[i] },
            { onConflict: 'session_id' }
          );
        if (partError) {
          throw new Error(partError.message || 'Gagal menulis chunk');
        }
      });
      writtenPartIds.push(partId);
    } catch (err) {
      // Best-effort cleanup of partially written versioned chunks on failure.
      if (writtenPartIds.length > 0) {
        try {
          await supabase.from(T_PARSED_EXCEL).delete().in('session_id', writtenPartIds);
        } catch {
          // Ignore cleanup errors
        }
      }
      throw new Error(
        `Gagal menyimpan bagian ${i + 1}/${chunks.length} ke database: ${err.message}`,
        { cause: err }
      );
    }

    const pct = 20 + Math.round(((i + 1) / chunks.length) * 60);
    onProgress(pct);
  }

  // Confirm all versioned chunk rows exist before atomically switching the manifest.
  const verifiedPartCount = await withRetry(async () => {
    let found = 0;
    for (let i = 0; i < writtenPartIds.length; i += 20) {
      const batch = writtenPartIds.slice(i, i + 20);
      const { data: checkRows, error: checkErr } = await supabase
        .from(T_PARSED_EXCEL)
        .select('session_id')
        .in('session_id', batch);
      if (checkErr) throw new Error(checkErr.message);
      found += (checkRows || []).length;
    }
    return found;
  });

  if (verifiedPartCount !== chunks.length) {
    throw new Error(
      `Verifikasi bagian data gagal (${verifiedPartCount}/${chunks.length} tersimpan). Data lama tetap aman.`
    );
  }

  const manifest = {
    __chunked: true,
    version: 3,
    uploadId,
    kind,
    chunkCount: chunks.length,
    totalItems,
    fileName: cleanFileName,
    uploadedBy: cleanUploadedBy,
    uploadedByNik: cleanUploadedByNik,
    savedAt,
  };

  await withRetry(async () => {
    const { error: manifestError } = await supabase
      .from(T_PARSED_EXCEL)
      .upsert(
        { session_id: baseId, type, data: manifest },
        { onConflict: 'session_id' }
      );
    if (manifestError) {
      throw new Error(`Gagal menyimpan metadata ke database: ${manifestError.message}`);
    }
  });

  onProgress(90);

  // Read back the manifest to confirm the atomic swap persisted in Supabase.
  const verifyRow = await withRetry(async () => {
    const { data, error } = await supabase
      .from(T_PARSED_EXCEL)
      .select('session_id, data')
      .eq('session_id', baseId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

  if (!verifyRow?.data || verifyRow.data.savedAt !== savedAt || verifyRow.data.uploadId !== uploadId) {
    throw new Error(
      'Verifikasi penyimpanan gagal: data tidak ditemukan atau tertimpa saat dibaca ulang.'
    );
  }

  // Best-effort cleanup of older versioned and legacy chunk rows after the new manifest is live.
  try {
    const { data: existingParts } = await supabase
      .from(T_PARSED_EXCEL)
      .select('session_id')
      .like('session_id', `${baseId}__%`);

    if (Array.isArray(existingParts) && existingParts.length > 0) {
      const activePrefix = `${baseId}__v_${uploadId}__part_`;
      const staleIds = existingParts
        .map((r) => r.session_id)
        .filter((id) => {
          if (id.startsWith(activePrefix)) return false;
          return id.startsWith(`${baseId}__part_`) || id.startsWith(`${baseId}__v_`);
        });

      for (let i = 0; i < staleIds.length; i += 20) {
        await supabase.from(T_PARSED_EXCEL).delete().in('session_id', staleIds.slice(i, i + 20));
      }
    }
  } catch {
    // Non-fatal; active reads only fetch chunks for the current manifest uploadId.
  }

  const meta = {
    totalItems,
    fileName: cleanFileName,
    uploadedBy: cleanUploadedBy,
    uploadedByNik: cleanUploadedByNik,
    savedAt,
    chunkCount: chunks.length,
    uploadId,
  };

  clearLegacyLocalStorage(type);
  await saveWoCache(baseId, { data: sanitized, meta });

  onProgress(100);
  return { data: sanitized, meta };
}

export async function loadParsedExcelChunked(
  supabase,
  type,
  { baseSessionId = null } = {}
) {
  const baseId = baseSessionId || `global_${type}`;
  const emptyValue = type === 'iw39' ? [] : {};

  if (supabase) {
    let row = null;
    let supabaseReadError = null;

    try {
      row = await withRetry(async () => {
        const { data, error } = await supabase
          .from(T_PARSED_EXCEL)
          .select('session_id, data, created_at')
          .eq('session_id', baseId)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return data;
      });
    } catch (err) {
      supabaseReadError = err;
    }

    if (!supabaseReadError) {
      // Database responded cleanly with no record for this dataset: clear stale local cache so all browsers stay in sync.
      if (!row?.data) {
        await deleteWoCache(baseId);
        clearLegacyLocalStorage(type);
        return { data: emptyValue, meta: null, source: 'empty' };
      }

      const payload = row.data;

      if (payload && typeof payload === 'object' && !Array.isArray(payload) && payload.__chunked === true) {
        const chunkCount = Number(payload.chunkCount) || 0;
        const expectedTotal = Number(payload.totalItems) || 0;
        const uploadId = payload.uploadId || null;
        const meta = {
          totalItems: expectedTotal,
          fileName: payload.fileName || '',
          uploadedBy: payload.uploadedBy || '',
          uploadedByNik: payload.uploadedByNik || '',
          savedAt: payload.savedAt || row.created_at || '',
          chunkCount,
          uploadId,
        };

        // Reuse IndexedDB cache immediately when manifest timestamp, uploadId, and item count match.
        const cached = await loadWoCache(baseId);
        if (
          cached?.meta?.savedAt &&
          cached.meta.savedAt === meta.savedAt &&
          (cached.meta.uploadId || null) === uploadId &&
          countItems(cached.data) === expectedTotal &&
          expectedTotal > 0
        ) {
          return { data: cached.data, meta, source: 'cache' };
        }

        const partIds = Array.from({ length: chunkCount }, (_, i) => getPartId(baseId, i, uploadId));
        const partsMap = new Map();

        for (let i = 0; i < partIds.length; i += FETCH_BATCH_SIZE) {
          const batchIds = partIds.slice(i, i + FETCH_BATCH_SIZE);
          const partRows = await withRetry(async () => {
            const { data: rows, error: partErr } = await supabase
              .from(T_PARSED_EXCEL)
              .select('session_id, data')
              .in('session_id', batchIds);
            if (partErr) {
              throw new Error(`Gagal memuat bagian data ${type.toUpperCase()}: ${partErr.message}`);
            }
            return rows || [];
          });

          for (const pr of partRows) {
            partsMap.set(pr.session_id, pr.data);
          }
        }

        let assembled;
        if (payload.kind === 'array' || type === 'iw39') {
          assembled = [];
          for (let i = 0; i < chunkCount; i++) {
            const chunk = partsMap.get(getPartId(baseId, i, uploadId));
            if (!Array.isArray(chunk)) {
              throw new Error(`Bagian data ${type.toUpperCase()} #${i + 1} tidak lengkap di database.`);
            }
            for (let j = 0; j < chunk.length; j++) {
              assembled.push(chunk[j]);
            }
          }
        } else {
          assembled = {};
          for (let i = 0; i < chunkCount; i++) {
            const chunk = partsMap.get(getPartId(baseId, i, uploadId));
            if (!chunk || typeof chunk !== 'object' || Array.isArray(chunk)) {
              throw new Error(`Bagian data ${type.toUpperCase()} #${i + 1} tidak lengkap di database.`);
            }
            Object.assign(assembled, chunk);
          }
        }

        await saveWoCache(baseId, { data: assembled, meta });
        return { data: assembled, meta, source: 'supabase' };
      }

      // Legacy single-row payload (backward compatibility)
      const legacyCount = countItems(payload);
      if (legacyCount > 0) {
        const meta = {
          totalItems: legacyCount,
          fileName: '',
          uploadedBy: '',
          uploadedByNik: '',
          savedAt: row.created_at || '',
          chunkCount: 1,
          uploadId: null,
        };
        await saveWoCache(baseId, { data: payload, meta });
        return { data: payload, meta, source: 'supabase' };
      }

      return { data: emptyValue, meta: null, source: 'empty' };
    }

    // Supabase failed/offline: fall back to IndexedDB cache if available, otherwise surface the error.
    const cached = await loadWoCache(baseId);
    if (cached && countItems(cached.data) > 0) {
      return {
        data: cached.data,
        meta: cached.meta || null,
        source: 'cache-offline',
        warning: `Koneksi database terganggu (${supabaseReadError.message}). Menampilkan cache lokal sementara.`,
      };
    }

    throw new Error(`Gagal menghubungi database untuk ${type.toUpperCase()}: ${supabaseReadError.message}`);
  }

  // Fallback when Supabase client is unavailable
  const cached = await loadWoCache(baseId);
  if (cached && countItems(cached.data) > 0) {
    return { data: cached.data, meta: cached.meta || null, source: 'cache' };
  }

  const legacyLs = readLegacyLocalStorage(type);
  if (legacyLs && countItems(legacyLs) > 0) {
    const meta = { totalItems: countItems(legacyLs), fileName: '', uploadedBy: '', uploadedByNik: '', savedAt: '', chunkCount: 1, uploadId: null };
    await saveWoCache(baseId, { data: legacyLs, meta });
    clearLegacyLocalStorage(type);
    return { data: legacyLs, meta, source: 'localStorage' };
  }

  return { data: emptyValue, meta: null, source: 'empty' };
}
