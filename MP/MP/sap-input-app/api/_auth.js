import { createClient } from '@supabase/supabase-js';
import { resolveSupabaseConfig } from '../src/lib/supabaseProject.js';

const { url: supabaseUrl, key: supabaseKey } = resolveSupabaseConfig(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY,
);

/**
 * Memverifikasi sesi pemanggil lewat RPC app_role().
 * Mengembalikan client Supabase yang bertindak SEBAGAI pengguna itu (RLS tetap
 * berlaku), atau null setelah mengirim respons 401/403/500.
 */
export async function requireRole(req, res, roles) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!supabaseUrl || !supabaseKey) {
    res.status(500).json({ error: 'Konfigurasi server belum lengkap.' });
    return null;
  }
  const token = req.headers['x-app-session'];
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) {
    res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    return null;
  }
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-app-session': token } },
  });
  const { data: role, error } = await supabase.rpc('app_role');
  if (error) {
    console.error('[auth] app_role gagal:', error.message);
    res.status(500).json({ error: 'Gagal memverifikasi sesi.' });
    return null;
  }
  if (!role) {
    res.status(401).json({ error: 'Sesi berakhir. Silakan login ulang.' });
    return null;
  }
  if (!roles.includes(role)) {
    res.status(403).json({ error: 'Akses ditolak untuk role Anda.' });
    return null;
  }
  return supabase;
}
