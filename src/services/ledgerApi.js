import { getStoredToken } from './authApi';
import { apiUrl } from './apiBase';

async function request(path, { method = 'GET', body, token } = {}) {
  const authToken = token || getStoredToken();
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(apiUrl(path), {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    const err = new Error(message || `Permintaan gagal (${res.status}).`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
};

export function saveLedgerProduct(payload) {
  return api.post('/ledger/products', payload);
}

export function archiveLedgerProduct(id, archived) {
  return api.post(`/ledger/products/${encodeURIComponent(id)}/archive`, { archived });
}

export function saveLedgerSales(payload) {
  return api.post('/ledger/sales', payload);
}

export function archiveLedgerSales(id, archived) {
  return api.post(`/ledger/sales/${encodeURIComponent(id)}/archive`, { archived });
}

export function postStockIn(payload) {
  return api.post('/ledger/stock-in', payload);
}

export function postPickup(payload) {
  return api.post('/ledger/pickups', payload);
}

export function postReturn(payload) {
  return api.post('/ledger/returns', payload);
}

export function postPayment(payload) {
  return api.post('/ledger/payments', payload);
}

export function postClosing(payload) {
  return api.post('/ledger/closings', payload);
}

export function postDailyReport(payload) {
  return api.post('/ledger/daily-reports', payload);
}

export function postAttachment(payload) {
  return api.post('/ledger/attachments', payload);
}

export function voidLedgerDocument(entity, id, reason = '') {
  return api.post(`/ledger/void/${entity}/${encodeURIComponent(id)}`, { reason });
}

export function listLedgerUsers() {
  return api.get('/users');
}

export function createLedgerSalesUser(payload) {
  return api.post('/users', payload);
}

export function updateLedgerUser(id, payload) {
  return api.patch(`/users/${encodeURIComponent(id)}`, payload);
}

export function resetLedgerUserPassword(id, password) {
  return api.post(`/users/${encodeURIComponent(id)}/reset-password`, { password });
}
