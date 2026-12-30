import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { createClient } from '@supabase/supabase-js';

const scryptAsync = promisify(scrypt);
const SESSION_SECONDS = 7 * 24 * 60 * 60;
const MIN_ADMIN_PASSWORD = 12;
const HASH_PREFIX = 'scrypt$';
const NIK_PATTERN = /^[A-Za-z0-9._-]{1,32}$/;

export const MIN_PASSWORD = 8;
export const MANAGER_ROLES = ['ADMIN', 'REGIONAL', 'DEV'];

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const sha256 = (value) => createHash('sha256').update(String(value)).digest();
const sameText = (a, b) => timingSafeEqual(sha256(a), sha256(b));
export const roleOf = (user) => String(user?.role || '').trim().toUpperCase();

function sessionSecret() {
  const secret = process.env.SESSION_SECRET || '';
  if (secret.length < 32) throw new HttpError(500, 'Konfigurasi server tidak lengkap. Hubungi admin.');
  return secret;
}

// No fallback to the public key: app_users must only be reachable from the server.
export function getServiceClient() {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new HttpError(500, 'Konfigurasi server tidak lengkap. Hubungi admin.');
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.trim(), salt, 32);
  return `${HASH_PREFIX}${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export const isHashed = (stored) => String(stored ?? '').startsWith(HASH_PREFIX);

export async function verifyPassword(stored, password) {
  const saved = String(stored ?? '');
  if (!saved || !password) return false;
  if (isHashed(saved)) {
    const [, salt, key] = saved.split('$');
    if (!salt || !key) return false;
    const expected = Buffer.from(key, 'base64url');
    const actual = await scryptAsync(password.trim(), Buffer.from(salt, 'base64url'), 32);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }
  return sameText(saved.trim(), password.trim());
}

export function isMasterAdmin(nik) {
  return String(nik).toLowerCase() === 'admin' && (process.env.ADMIN_PASSWORD || '').length >= MIN_ADMIN_PASSWORD;
}

export function masterAdmin() {
  return {
    nik: 'Admin',
    name: 'Administrator DEV',
    role: 'ADMIN',
    plant: 'ALL',
    jabatan: 'Admin',
    unit_name: 'DEV',
    password: process.env.ADMIN_PASSWORD
  };
}

export function cleanNik(value) {
  const nik = String(value ?? '').trim();
  if (!nik) throw new HttpError(400, 'NIK wajib diisi');
  if (!NIK_PATTERN.test(nik)) throw new HttpError(400, 'Format NIK tidak valid');
  return nik;
}

export async function findUser(db, nik) {
  const { data, error } = await db
    .from('app_users')
    .select('*')
    .ilike('nik', nik.replace(/_/g, '\\_'))
    .maybeSingle();
  if (error?.code === 'PGRST116') throw new HttpError(409, 'Data NIK duplikat di database. Hubungi admin.');
  if (error) throw new Error(`app_users: ${error.code || error.message}`);
  return data;
}

export function publicUser(user) {
  const { nik, name, role, plant, jabatan, unit_name } = user;
  return { nik, name, role, plant, jabatan, unit_name };
}

// Tied to the stored password, so changing the password ends every older session.
const passwordMark = (user) => createHmac('sha256', sessionSecret()).update(`pw:${user.password ?? ''}`).digest('base64url').slice(0, 16);
const sign = (payload) => createHmac('sha256', sessionSecret()).update(`session:${payload}`).digest('base64url');

export function createSession(user) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = Buffer.from(JSON.stringify({ nik: user.nik, mark: passwordMark(user), exp })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export async function requireUser(req, db, roles) {
  const expired = new HttpError(401, 'Sesi berakhir. Silakan login ulang.');
  const match = /^Bearer ([\w-]+)\.([\w-]+)$/.exec(String(req.headers?.authorization || ''));
  if (!match || !sameText(match[2], sign(match[1]))) throw expired;

  const session = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
  if (!(session.exp > Date.now() / 1000)) throw expired;

  const user = isMasterAdmin(session.nik) ? masterAdmin() : await findUser(db, cleanNik(session.nik));
  if (!user || !sameText(session.mark, passwordMark(user))) throw expired;
  if (roles && !roles.includes(roleOf(user))) throw new HttpError(403, 'Akun Anda tidak punya akses untuk tindakan ini.');
  return user;
}

export function readBody(req) {
  if (typeof req.body !== 'string') return req.body && typeof req.body === 'object' ? req.body : {};
  try {
    const body = JSON.parse(req.body || '{}');
    return body && typeof body === 'object' ? body : {};
  } catch {
    throw new HttpError(400, 'Format request tidak valid');
  }
}

export function withErrors(name, methods, handler) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!methods.includes(req.method)) {
      res.setHeader('Allow', methods.join(', '));
      return res.status(405).json({ data: null, error: 'Method Not Allowed' });
    }
    try {
      return await handler(req, res);
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ data: null, error: err.message });
      console.error(`[/api/${name}]`, err);
      return res.status(502).json({ data: null, error: 'Server sedang bermasalah. Coba lagi atau hubungi admin.' });
    }
  };
}
