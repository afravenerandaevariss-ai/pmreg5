import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const PLANTS = {
  '5F01': 'PABRIK GUNUNG MELIAU',
  '5F04': 'PABRIK RIMBA BELIAN',
  '5F07': 'PABRIK NGABANG',
  '5F08': 'PABRIK PARINDU',
  '5F09': 'PABRIK KEMBAYAN',
  '5F14': 'PABRIK PAMUKAN',
  '5F15': 'PABRIK PELAIHARI',
  '5F21': 'PABRIK SAMUNTAI',
  '5F22': 'PABRIK LONG PINANG'
};
const PAGE_SIZE = 1000;
const MAX_ALAT = 100;

class InputError extends Error {}

const sha256 = (value) => createHash('sha256').update(value).digest();

function isAuthorized(req, token) {
  const header = String(req.headers?.authorization || '');
  return timingSafeEqual(sha256(header), sha256(`Bearer ${token}`));
}

function todayWib() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
}

function shiftDate(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function readPlant(value, required) {
  const plant = String(value || '').trim().toUpperCase();
  if (!plant && !required) return null;
  if (!Object.hasOwn(PLANTS, plant)) {
    throw new InputError(`Plant tidak dikenal: "${plant}". Pilihan: ${Object.keys(PLANTS).join(', ')}`);
  }
  return plant;
}

function readMonth(value) {
  const month = String(value || todayWib().slice(0, 7));
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new InputError('Format bulan harus YYYY-MM.');
  return month;
}

function readDate(value) {
  const date = String(value || shiftDate(todayWib(), -1));
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new InputError('Format tanggal harus YYYY-MM-DD.');
  }
  return date;
}

async function fetchAll(buildQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

function fetchInduk(db, plant) {
  return fetchAll(() => {
    let q = db.from('master_equipment').select('eq_num, plant, description').eq('eq_type', 'Induk');
    q = plant ? q.eq('plant', plant) : q.in('plant', Object.keys(PLANTS));
    return q.order('plant').order('eq_num');
  });
}

// The dashboard tracks running hours for this list only, a small part of master_equipment.
async function fetchMonitored(db) {
  const { data, error } = await db.from('hierarchy_data').select('equipments:data->equipments').eq('id', 3).maybeSingle();
  if (error) throw new Error(error.message);
  if (!Array.isArray(data?.equipments) || !data.equipments.length) throw new Error('template_data kosong');
  return data.equipments
    .filter((e) => String(e.type || e.eq_type || '').trim().toLowerCase() === 'induk')
    .map((e) => ({
      eq_num: String(e.eqNum || e.eq_num || '').trim(),
      plant: String(e.plant || '').trim().toUpperCase(),
      description: e.description
    }))
    .filter((e) => Object.hasOwn(PLANTS, e.plant))
    .sort((a, b) => a.eq_num.localeCompare(b.eq_num));
}

function matches(row, keyword) {
  return `${row.eq_num} ${row.description || ''}`.toLowerCase().includes(keyword);
}

async function hm(db, query) {
  const plant = readPlant(query.plant, true);
  const bulan = readMonth(query.bulan);
  const keyword = String(query.cari || '').trim().toLowerCase();
  const [year, month] = bulan.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const [machines, logs] = await Promise.all([
    fetchMonitored(db),
    fetchAll(() =>
      db.from('daily_logs')
        .select('id, induk_eq_num, date, duration_minutes')
        .eq('plant', plant)
        .gte('date', `${bulan}-01`)
        .lte('date', `${bulan}-${lastDay}`)
        .order('date').order('timestamp').order('id')
    )
  ]);

  // Same rule as the dashboard: the latest entry per machine and day wins, rounded to 0.1 hour.
  const perMachine = new Map();
  for (const log of logs) {
    if (log.duration_minutes == null) continue;
    const eq = String(log.induk_eq_num);
    if (!perMachine.has(eq)) perMachine.set(eq, new Map());
    perMachine.get(eq).set(log.date, Math.round((log.duration_minutes / 60) * 10) / 10);
  }

  const mesin = machines.filter((m) => m.plant === plant && matches(m, keyword)).map((m) => {
    const days = perMachine.get(String(m.eq_num)) || new Map();
    const total = [...days.values()].reduce((a, b) => a + b, 0);
    return {
      equipment: String(m.eq_num),
      deskripsi: m.description,
      totalHm: Math.round(total * 10) / 10,
      hariTerisi: days.size,
      tanggalTerakhir: [...days.keys()].sort().at(-1) || null
    };
  });
  return { plant, namaPlant: PLANTS[plant], bulan, jumlahMesin: mesin.length, mesin };
}

async function pengisian(db, query) {
  const tanggal = readDate(query.tanggal);
  const [machines, logs] = await Promise.all([
    fetchMonitored(db),
    fetchAll(() =>
      db.from('daily_logs').select('id, plant, induk_eq_num')
        .eq('date', tanggal).in('plant', Object.keys(PLANTS)).order('id')
    )
  ]);
  const pabrik = Object.entries(PLANTS).map(([plant, nama]) => {
    const filled = new Set(logs.filter((l) => l.plant === plant).map((l) => String(l.induk_eq_num)));
    const monitored = machines.filter((m) => m.plant === plant);
    return {
      plant,
      nama,
      sudahIsi: filled.size > 0,
      mesinTerisi: monitored.filter((m) => filled.has(m.eq_num)).length,
      totalMesin: monitored.length
    };
  });
  return { tanggal, belumIsi: pabrik.filter((p) => !p.sudahIsi).map((p) => p.plant), pabrik };
}

async function alat(db, query) {
  const plant = readPlant(query.plant, false);
  const keyword = String(query.cari || '').trim().toLowerCase();
  if (keyword.length < 2) throw new InputError('Isi kata kunci "cari" minimal 2 huruf.');
  const found = (await fetchInduk(db, plant)).filter((m) => matches(m, keyword));
  return {
    jumlah: found.length,
    terpotong: found.length > MAX_ALAT,
    alat: found.slice(0, MAX_ALAT).map((m) => ({ equipment: String(m.eq_num), plant: m.plant, deskripsi: m.description }))
  };
}

const ACTIONS = { hm, pengisian, alat };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'API ini hanya untuk membaca data.' });
  }

  const token = process.env.BOT_API_TOKEN || '';
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (token.length < 32 || !url || !key) {
    return res.status(503).json({ ok: false, error: 'API bot belum dikonfigurasi.' });
  }
  if (!isAuthorized(req, token)) {
    return res.status(401).json({ ok: false, error: 'Token tidak valid.' });
  }

  const aksi = String(req.query?.aksi || '');
  if (!Object.hasOwn(ACTIONS, aksi)) {
    return res.status(400).json({ ok: false, error: `Aksi tidak dikenal. Pilihan: ${Object.keys(ACTIONS).join(', ')}` });
  }

  try {
    const db = createClient(url, key, { auth: { persistSession: false } });
    return res.status(200).json({ ok: true, aksi, ...(await ACTIONS[aksi](db, req.query)) });
  } catch (err) {
    if (err instanceof InputError) return res.status(400).json({ ok: false, error: err.message });
    console.error('[/api/bot]', err);
    return res.status(502).json({ ok: false, error: 'Data gagal diambil dari database.' });
  }
}
