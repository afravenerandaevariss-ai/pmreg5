import { createClient } from '@supabase/supabase-js';
import { resolveSupabaseConfig } from './supabaseProject.js';

// Arsip database lama; dipakai security/migrate_data.mjs sebagai sumber salinan.
export const SUPABASE_CLOUD_URL = 'https://pabnvxlvrussdfhisxzn.supabase.co';
export const SUPABASE_CLOUD_ANON_KEY = 'sb_publishable_btvgcbyES8_4w5x3dE-atg_kYfUAii4';

let envSupabaseUrl = SUPABASE_CLOUD_URL;
let envSupabaseAnonKey = SUPABASE_CLOUD_ANON_KEY;

// Check if explicit valid Supabase Cloud URL is passed in Vite or Node environment
try {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    const metaUrl = import.meta.env.VITE_SUPABASE_URL;
    const metaKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (metaUrl && metaUrl.includes('supabase.co')) {
      envSupabaseUrl = metaUrl;
    }
    if (metaKey && !metaKey.startsWith('eyJ')) {
      envSupabaseAnonKey = metaKey;
    }
  } else if (typeof process !== 'undefined' && process.env) {
    const procUrl = process.env.VITE_SUPABASE_URL;
    const procKey = process.env.VITE_SUPABASE_ANON_KEY;
    if (procUrl && procUrl.includes('supabase.co')) {
      envSupabaseUrl = procUrl;
    }
    if (procKey && !procKey.startsWith('eyJ')) {
      envSupabaseAnonKey = procKey;
    }
  }
} catch (_e) {
  // Ignore
}

// Env lama/kosong diarahkan ke project aktif (lihat supabaseProject.js).
{
  const resolved = resolveSupabaseConfig(envSupabaseUrl, envSupabaseAnonKey);
  envSupabaseUrl = resolved.url;
  envSupabaseAnonKey = resolved.key;
}

// ── Sesi login ──────────────────────────────────────────────────────────────
// Token acak dari RPC app_login. Dikirim di setiap request agar kebijakan RLS
// di database bisa mengenali pengguna (lihat security/01_auth.sql).
const SESSION_KEY = 'sapApp_session_token';

export function getSessionToken() {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}

export function setSessionToken(token) {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch { /* storage tidak tersedia */ }
}

/** fetch() yang menyertakan sesi. Hanya untuk Supabase dan /api milik sendiri. */
export function apiFetch(input, init = {}) {
  const token = getSessionToken();
  if (!token) return fetch(input, init);
  const headers = new Headers(init.headers);
  headers.set('x-app-session', token);
  return fetch(input, { ...init, headers });
}

export const supabase = createClient(envSupabaseUrl, envSupabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: apiFetch },
});

export const SUPABASE_ACTIVE_URL = envSupabaseUrl;
export const SUPABASE_ACTIVE_ANON_KEY = envSupabaseAnonKey;

// True in dev environment (by hostname or VITE_APP_ENV)
export const IS_DEV_ENV = (typeof window !== 'undefined' && (
  window.location.hostname.includes('dev') || 
  window.location.hostname === 'localhost' || 
  window.location.hostname === '127.0.0.1'
)) || (typeof import.meta !== 'undefined' && import.meta.env?.VITE_APP_ENV === 'dev') || (typeof process !== 'undefined' && process.env?.VITE_APP_ENV === 'dev');
