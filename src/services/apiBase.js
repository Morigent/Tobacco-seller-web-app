const envBase = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

const hostname =
  typeof window !== 'undefined' && window.location ? window.location.hostname : 'localhost';
const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '';

/**
 * Deployed backend used when VITE_API_BASE_URL is not provided at build time
 * and the app is served from a real host (Vercel preview/production).
 * Local development keeps relative /api so the Vite proxy is used.
 */
export const DEFAULT_PRODUCTION_API_BASE = 'https://tobacco-seller-web-app.onrender.com';

export const API_BASE_URL = envBase || (isLocalHost ? '' : DEFAULT_PRODUCTION_API_BASE);

export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}/api${normalized}`;
}
