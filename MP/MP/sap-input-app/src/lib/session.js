const TOKEN_KEY = 'sapApp_session_token';

export const getSessionToken = () => localStorage.getItem(TOKEN_KEY);
export const setSessionToken = (token) => localStorage.setItem(TOKEN_KEY, token);

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('sapApp_session_nik');
}

export function authHeaders() {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  try {
    const res = await fetch(path, {
      method,
      headers: { ...authHeaders(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000)
    });
    const payload = await res.json().catch(() => null);
    if (res.ok && payload) return { ...payload, error: null, status: res.status };
    return { data: null, status: res.status, error: { message: payload?.error || `Server bermasalah (HTTP ${res.status}). Hubungi admin.` } };
  } catch {
    return { data: null, status: 0, error: { message: 'Koneksi ke server gagal. Periksa jaringan internet, VPN, atau firewall Anda.' } };
  }
}
