import { apiUrl } from './apiBase';

const TOKEN_KEY = 'sentosa_auth_token';
const USER_KEY = 'sentosa_auth_user';

export function getHomeRouteForRole(role) {
  return role === 'sales' ? '/sales/catat-penjualan' : '/admin/laporan-stok';
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuthStorage(token, user, remember = true) {
  try {
    clearAuthStorage();
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(TOKEN_KEY, token);
    storage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthStorage() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export async function loginRequest({ identifier, password, rememberMe }) {
  const res = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password, rememberMe }),
  });

  const body = await parseJsonSafe(res);
  if (!res.ok) {
    const message = Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message || 'Gagal masuk ke sistem.';
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }

  return body;
}

export async function fetchMeRequest(token) {
  const res = await fetch(apiUrl('/auth/me'), {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const body = await parseJsonSafe(res);
  if (!res.ok) {
    const error = new Error(body.message || 'Sesi tidak valid.');
    error.status = res.status;
    throw error;
  }

  return body;
}

export async function logoutRequest(token) {
  if (!token) return;
  await fetch(apiUrl('/auth/logout'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => undefined);
}
