// Menyalin data dari Supabase lama ke project BARU. Jalankan setelah
// 00_schema.sql dan sebelum 01_auth.sql:
//
//   node security/migrate_data.mjs --cek     (hanya membaca dan menghitung)
//   node security/migrate_data.mjs           (menyalin)
//
// Database lama hanya dibaca. Akun DEV mendapat sandi awal acak yang ditulis ke
// file CSV di luar repo; akun lain tetap memakai sandi lamanya.
// Aman diulang kalau terputus di tengah jalan.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { SUPABASE_CLOUD_URL as OLD_URL, SUPABASE_CLOUD_ANON_KEY as OLD_KEY } from '../src/lib/supabase.js';

const CHECK_ONLY = process.argv.includes('--cek');
const CSV = path.resolve(process.env.SANDI_CSV || path.join(os.homedir(), 'pmreg5-sandi-awal.csv'));
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

// page = baris per permintaan; hierarchy_data dan parsed_excel berisi JSON besar.
const TABLES = [
  { name: 'master_equipment', key: ['id'], page: 1000 },
  { name: 'daily_logs', key: ['id'], page: 1000 },
  { name: 'hierarchy_data', key: ['id'], page: 1 },
  { name: 'ba_edits', key: ['no_eq'], page: 1000 },
  { name: 'ba_unit_edits', key: ['unit_code'], page: 1000 },
  { name: 'pdf_uploads', key: ['id'], page: 1000 },
  { name: 'parsed_excel', key: ['session_id'], page: 1 },
  { name: 'excel_chunks', key: ['session_id', 'chunk_index'], page: 1 },
];

const stop = (message) => { console.error('\nBERHENTI: ' + message); process.exit(1); };

function client(url, key) {
  // Kunci model lama (JWT) juga butuh header Authorization; sb_secret_ tidak.
  const auth = key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {};
  return async (pathname, { headers, ...options } = {}) => {
    for (let attempt = 1; ; attempt++) {
      let res, failure;
      try {
        res = await fetch(`${url}/rest/v1/${pathname}`, {
          ...options, headers: { apikey: key, ...auth, 'Content-Type': 'application/json', ...headers },
        });
        if (res.ok) return res;
        failure = `HTTP ${res.status} ${(await res.text()).slice(0, 300)}`;
      } catch (e) {
        failure = e.cause?.code || e.message;
      }
      const retryable = !res || res.status >= 500 || res.status === 429;
      if (!retryable || attempt === 4) throw Object.assign(new Error(`${pathname.split('?')[0]}: ${failure}`), { status: res?.status });
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  };
}

async function count(api, table) {
  const res = await api(`${table}?select=*&limit=1`, { method: 'HEAD', headers: { Prefer: 'count=exact' } });
  return Number(res.headers.get('content-range').split('/')[1]);
}

// Menjalankan fn(0..n-1), paling banyak empat sekaligus.
async function parallel(n, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, n) }, async () => { while (next < n) await fn(next++); }));
}

async function download(api, { name, key, page }, columns = '*') {
  const total = await count(api, name);
  const rows = new Map();
  await parallel(Math.ceil(total / page), async (i) => {
    const res = await api(`${name}?select=${columns}&order=${key.join(',')}&limit=${page}&offset=${i * page}`);
    for (const row of await res.json()) rows.set(JSON.stringify(key.map((k) => row[k])), row);
  });
  if (rows.size !== total) stop(`${name} berubah saat dibaca (${rows.size} dari ${total} baris). Jalankan ulang.`);
  return [...rows.values()];
}

async function upload(api, { name, key, page }, rows) {
  await parallel(Math.ceil(rows.length / page), (i) => api(`${name}?on_conflict=${key.join(',')}`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows.slice(i * page, (i + 1) * page)),
  }));
}

// Lima kelompok empat huruf, tanpa karakter yang mirip (0/o, 1/l/i).
function randomPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => letters[crypto.randomInt(letters.length)]).join('')).join('-');
}

// Tanda kutip di depan =, +, -, @ mencegah Excel menjalankannya sebagai rumus.
const csvCell = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;

async function copyUsers(oldApi, newApi) {
  const table = { name: 'app_users', key: ['nik'], page: 1000 };
  const users = await download(oldApi, table, 'nik,role,plant,name,jabatan,unit_name,password');
  const existing = new Set((await (await newApi('app_users?select=nik')).json()).map((u) => u.nik));
  const fresh = users.filter((u) => !existing.has(u.nik));
  const reset = fresh.filter((u) => u.role?.trim().toUpperCase() === 'DEV' || !u.password);
  for (const u of reset) u.password = randomPassword();
  if (reset.length) {
    // CSV ditulis lebih dulu: kalau pengiriman gagal, tidak ada akun yang sandinya hilang.
    if (!fs.existsSync(CSV)) fs.writeFileSync(CSV, '\uFEFF"NIK","Nama","Role","Plant","Sandi awal"\r\n', { mode: 0o600 });
    fs.appendFileSync(CSV, reset.map((u) => [u.nik, u.name, u.role, u.plant, u.password].map(csvCell).join(',') + '\r\n').join(''));
  }
  if (fresh.length) {
    await newApi('app_users', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(fresh) });
  }
  return users.length;
}

async function ask(label, hidden = false) {
  let muted = false;
  const output = new Writable({ write(chunk, enc, done) { if (!muted) process.stdout.write(chunk, enc); done(); } });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  const answer = rl.question(label);
  muted = hidden;
  const value = (await answer).trim();
  rl.close();
  if (hidden) process.stdout.write('\n');
  return value;
}

const oldApi = client(OLD_URL, OLD_KEY);

if (CHECK_ONLY) {
  for (const t of [...TABLES, { name: 'app_users' }]) console.log(t.name.padEnd(18), await count(oldApi, t.name));
  process.exit(0);
}

if (!path.relative(REPO, CSV).startsWith('..') && !path.isAbsolute(path.relative(REPO, CSV))) {
  stop('File sandi tidak boleh disimpan di dalam repo.');
}
const newUrl = (process.env.NEW_SUPABASE_URL || await ask('URL project Supabase baru: ')).replace(/\/+$/, '');
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(newUrl) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(newUrl)) stop('URL harus berbentuk https://xxxx.supabase.co');
if (newUrl === OLD_URL) stop('Itu database lama. Isi dengan URL project yang baru.');
const newKey = process.env.NEW_SUPABASE_SECRET_KEY || await ask('Secret key project baru (tidak ditampilkan): ', true);
if (!newKey || newKey.startsWith('sb_publishable_')) stop('Yang dibutuhkan secret key, bukan publishable key.');
const newApi = client(newUrl, newKey);

try {
  await newApi('app_users?select=nik,password&limit=1');
} catch (e) {
  stop(`Project baru belum siap (${e.message}). Pastikan 00_schema.sql sudah dijalankan dan 02_lockdown.sql belum.`);
}
// Kolom ini baru ada setelah 01_auth.sql. Kalau sudah terisi, database baru sudah dipakai.
const inUse = await newApi('app_users?select=nik&password_changed_at=not.is.null&limit=1').then((r) => r.json(), (e) => {
  if (e.status === 400) return [];
  throw e;
});
if (inUse.length) stop('Database baru sudah dipakai. Menyalin ulang akan menimpa data yang lebih baru.');

let mismatch = 0;
const report = async (name, expected) => {
  const actual = await count(newApi, name);
  if (actual !== expected) mismatch++;
  console.log(name.padEnd(18), `lama ${expected}`.padEnd(12), `baru ${actual}`.padEnd(12), actual === expected ? 'cocok' : 'BEDA');
};
for (const t of TABLES) {
  const rows = await download(oldApi, t);
  await upload(newApi, t, rows);
  await report(t.name, rows.length);
}
await report('app_users', await copyUsers(oldApi, newApi));

if (mismatch) stop(`${mismatch} tabel jumlahnya berbeda. Jangan lanjut ke 01_auth.sql.`);
console.log(`\nSELESAI. Semua jumlah baris cocok.\nSandi awal akun DEV: ${CSV}\nFile itu rahasia. Hapus setelah sandinya dibagikan.`);
