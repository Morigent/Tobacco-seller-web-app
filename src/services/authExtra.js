import { apiUrl } from './apiBase';

export async function changePasswordRequest(token, currentPassword, newPassword) {
  const res = await fetch(apiUrl('/auth/change-password'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  let body = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  if (!res.ok) {
    const message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    const err = new Error(message || 'Gagal mengubah kata sandi.');
    err.status = res.status;
    throw err;
  }
  return body;
}

export async function logoutAllRequest(token) {
  if (!token) return;
  await fetch(apiUrl('/auth/logout-all'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => undefined);
}
