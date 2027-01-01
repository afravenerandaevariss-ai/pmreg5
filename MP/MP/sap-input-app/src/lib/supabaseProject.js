// Project Supabase aktif untuk frontend dan API.
// Database lama (pabnvxlvrussdfhisxzn) tetap disimpan sebagai arsip, tetapi kode
// aplikasi tidak boleh lagi memakainya. Kalau environment Vercel masih berisi URL
// lama atau kosong, arahkan otomatis ke project baru.
export const ACTIVE_SUPABASE_URL = 'https://btbodyqlbnsedfrkseao.supabase.co';
export const ACTIVE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Kg-fD2W2oB9CDzhAewIo6Q_4Yka5SFk';

export const RETIRED_SUPABASE_URL = 'https://pabnvxlvrussdfhisxzn.supabase.co';

// devpmreg5 memakai database dev sendiri. ACTIVE_SUPABASE_URL di atas adalah
// database PRODUCTION, jadi jangan pernah dipakai sebagai fallback di sini.
export const DEV_SUPABASE_URL = RETIRED_SUPABASE_URL;
export const DEV_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_btvgcbyES8_4w5x3dE-atg_kYfUAii4';

export function resolveSupabaseConfig(envUrl, envKey) {
  const url = String(envUrl || '').trim().replace(/\/+$/, '');
  const key = String(envKey || '').trim();

  // Env yang sudah menunjuk project Supabase valid dipakai apa adanya.
  if (url && url.includes('supabase.co')) {
    return { url, key: key || DEV_SUPABASE_PUBLISHABLE_KEY };
  }

  // Kosong atau bukan URL Supabase: jatuh ke database dev, bukan production.
  return { url: DEV_SUPABASE_URL, key: key || DEV_SUPABASE_PUBLISHABLE_KEY };
}
