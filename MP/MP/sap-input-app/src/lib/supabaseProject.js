// Project Supabase aktif untuk frontend dan API.
// Database lama (pabnvxlvrussdfhisxzn) tetap disimpan sebagai arsip, tetapi kode
// aplikasi tidak boleh lagi memakainya. Kalau environment Vercel masih berisi URL
// lama atau kosong, arahkan otomatis ke project baru.
export const ACTIVE_SUPABASE_URL = 'https://btbodyqlbnsedfrkseao.supabase.co';
export const ACTIVE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Kg-fD2W2oB9CDzhAewIo6Q_4Yka5SFk';

export const RETIRED_SUPABASE_URL = 'https://pabnvxlvrussdfhisxzn.supabase.co';

export function resolveSupabaseConfig(envUrl, envKey) {
  const url = String(envUrl || '').trim().replace(/\/+$/, '');
  const key = String(envKey || '').trim();
  const retired = !url || !url.includes('supabase.co') || url === RETIRED_SUPABASE_URL;
  if (retired) {
    return { url: ACTIVE_SUPABASE_URL, key: ACTIVE_SUPABASE_PUBLISHABLE_KEY };
  }
  return { url, key: key || ACTIVE_SUPABASE_PUBLISHABLE_KEY };
}
