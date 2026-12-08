const T_PARSED_EXCEL = 'parsed_excel';
const CHUNK_SIZE = 2000;
const FETCH_BATCH_SIZE = 3;

const IDB_NAME = 'pmreg5_wo_cache';
const IDB_VERSION = 1;
const IDB_STORE = 'datasets';

const LEGACY_LS_KEYS = {
  iw39: 'wo_iw39_data',
  zvtab: 'wo_zvtab_data',
  '046exp': 'wo_046exp_data',
};

export function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\u0000/g, '').trim();
}

export function sanitizeForJsonb(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.replace(/\u0000/g, '');
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map(sanitizeForJsonb);
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const safeKey = k.replace(/\u0000/g, '');
      out[safeKey] = sanitizeForJsonb(v);
    }
    return out;
  }
  return String(value).replace(/\u0000/g, '');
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

export async function saveParsedExcelChunked(
  supabase,
  type,
  rawData,
  { fileName = '', onProgress = () => {}, baseSessionId = null } = {}
) {
  if (!supabase) {
    throw new Error('Koneksi database Supabase tidak tersedia.');
  }

  const totalRaw = countItems(rawData);
  if (totalRaw === 0) {
    throw new Error('Data hasil pembacaan file kosong (0 baris).');
  }

  const baseId = baseSessionId || `global_${type}`;
  const sanitized = sanitizeForJsonb(rawData);
  const { kind, chunks, totalItems } = buildChunks(sanitized);
  const savedAt = new Date().toISOString();

  onProgress(25);

  // Upsert all chunk rows before updating the manifest so an interrupted upload cannot corrupt existing data.
  for (let i = 0; i < chunks.length; i++) {
    const partId = `${baseId}__part_${i}`;
    const { error: partError } = await supabase
      .from(T_PARSED_EXCEL)
      .upsert(
        { session_id: partId, type, data: chunks[i] },
        { onConflict: 'session_id' }
      );

    if (partError) {
      throw new Error(
        `Gagal menyimpan bagian ${i + 1}/${chunks.length} ke database: ${partError.message}`
      );
    }

    const pct = 25 + Math.round(((i + 1) / chunks.length) * 55);
    onProgress(pct);
  }

  const manifest = {
    __chunked: true,
    version: 2,
    kind,
    chunkCount: chunks.length,
    totalItems,
    fileName: cleanText(fileName),
    savedAt,
  };

  const { error: manifestError } = await supabase
    .from(T_PARSED_EXCEL)
    .upsert(
      { session_id: baseId, type, data: manifest },
      { onConflict: 'session_id' }
    );

  if (manifestError) {
    throw new Error(`Gagal menyimpan metadata ke database: ${manifestError.message}`);
  }

  onProgress(90);

  // Read back the manifest to confirm the write actually persisted in Supabase.
  const { data: verifyRow, error: verifyError } = await supabase
    .from(T_PARSED_EXCEL)
    .select('session_id, data')
    .eq('session_id', baseId)
    .maybeSingle();

  if (verifyError || !verifyRow?.data || verifyRow.data.savedAt !== savedAt) {
    throw new Error(
      `Verifikasi penyimpanan gagal: ${verifyError?.message || 'data tidak ditemukan saat dibaca ulang'}`
    );
  }

  // Best-effort cleanup of leftover parts from a previously larger upload.
  try {
    const { data: existingParts } = await supabase
      .from(T_PARSED_EXCEL)
      .select('session_id')
      .like('session_id', `${baseId}__part_%`);

    if (Array.isArray(existingParts) && existingParts.length > 0) {
      const staleIds = existingParts
        .map((r) => r.session_id)
        .filter((id) => {
          const match = id.match(/__part_(\d+)$/);
          return match && Number(match[1]) >= chunks.length;
        });

      if (staleIds.length > 0) {
        await supabase.from(T_PARSED_EXCEL).delete().in('session_id', staleIds);
      }
    }
  } catch {
    // Non-fatal; manifest chunkCount already bounds active reads.
  }

  const meta = {
    totalItems,
    fileName: manifest.fileName,
    savedAt,
    chunkCount: chunks.length,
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
    const { data: row, error } = await supabase
      .from(T_PARSED_EXCEL)
      .select('session_id, data, created_at')
      .eq('session_id', baseId)
      .maybeSingle();

    if (!error && row?.data) {
      const payload = row.data;

      if (payload && typeof payload === 'object' && !Array.isArray(payload) && payload.__chunked === true) {
        const chunkCount = Number(payload.chunkCount) || 0;
        const expectedTotal = Number(payload.totalItems) || 0;
        const meta = {
          totalItems: expectedTotal,
          fileName: payload.fileName || '',
          savedAt: payload.savedAt || row.created_at || '',
          chunkCount,
        };

        // Reuse IndexedDB cache immediately when manifest timestamp and count match.
        const cached = await loadWoCache(baseId);
        if (
          cached?.meta?.savedAt &&
          cached.meta.savedAt === meta.savedAt &&
          countItems(cached.data) === expectedTotal &&
          expectedTotal > 0
        ) {
          return { data: cached.data, meta, source: 'cache' };
        }

        const partIds = Array.from({ length: chunkCount }, (_, i) => `${baseId}__part_${i}`);
        const partsMap = new Map();

        for (let i = 0; i < partIds.length; i += FETCH_BATCH_SIZE) {
          const batchIds = partIds.slice(i, i + FETCH_BATCH_SIZE);
          const { data: partRows, error: partErr } = await supabase
            .from(T_PARSED_EXCEL)
            .select('session_id, data')
            .in('session_id', batchIds);

          if (partErr) {
            throw new Error(`Gagal memuat bagian data ${type.toUpperCase()}: ${partErr.message}`);
          }

          for (const pr of partRows || []) {
            partsMap.set(pr.session_id, pr.data);
          }
        }

        let assembled;
        if (payload.kind === 'array' || type === 'iw39') {
          assembled = [];
          for (let i = 0; i < chunkCount; i++) {
            const chunk = partsMap.get(`${baseId}__part_${i}`);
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
            const chunk = partsMap.get(`${baseId}__part_${i}`);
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
          savedAt: row.created_at || '',
          chunkCount: 1,
        };
        await saveWoCache(baseId, { data: payload, meta });
        return { data: payload, meta, source: 'supabase' };
      }
    }
  }

  // Fallback to IndexedDB cache when Supabase has no data or is offline
  const cached = await loadWoCache(baseId);
  if (cached && countItems(cached.data) > 0) {
    return { data: cached.data, meta: cached.meta || null, source: 'cache' };
  }

  // Last-resort legacy localStorage migration
  const legacyLs = readLegacyLocalStorage(type);
  if (legacyLs && countItems(legacyLs) > 0) {
    const meta = { totalItems: countItems(legacyLs), fileName: '', savedAt: '', chunkCount: 1 };
    await saveWoCache(baseId, { data: legacyLs, meta });
    clearLegacyLocalStorage(type);
    return { data: legacyLs, meta, source: 'localStorage' };
  }

  return { data: emptyValue, meta: null, source: 'empty' };
}
