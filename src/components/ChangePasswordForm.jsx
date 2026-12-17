import React, { useState } from 'react';
import AdminLayout from './AdminLayout';
import { useAuth } from '../context/AuthContext';

export default function ChangePasswordForm() {
  const { user, changePassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Kata sandi berhasil diubah.');
    } catch (err) {
      setError(err.message || 'Gagal mengubah kata sandi.');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md max-w-md"
    >
      <h2 className="font-title text-title-md text-on-surface">
        Ubah Kata Sandi
        {user?.mustChangePassword ? ' (wajib)' : ''}
      </h2>
      {user?.mustChangePassword && (
        <p className="text-body-md text-on-warning-container bg-warning-container px-gutter-md py-2 rounded">
          Akun ini masih memakai kata sandi awal. Ubah sekarang sebelum melanjutkan.
        </p>
      )}
      <label className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface">Kata sandi saat ini</span>
        <input
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full rounded border border-outline-variant px-gutter-md py-2 text-body-md"
        />
      </label>
      <label className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-on-surface">Kata sandi baru (min 6 karakter)</span>
        <input
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full rounded border border-outline-variant px-gutter-md py-2 text-body-md"
        />
      </label>
      <button
        type="submit"
        className="bg-primary text-on-primary px-gutter-lg py-2 rounded font-label text-label-lg hover:opacity-90"
      >
        Simpan kata sandi
      </button>
      {error && <p role="alert" className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded">{error}</p>}
      {message && <p role="status" className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded">{message}</p>}
    </form>
  );
}
