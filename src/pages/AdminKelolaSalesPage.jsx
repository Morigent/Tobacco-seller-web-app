import React, { useState, useEffect } from 'react';
import AdminLayout from '../components/AdminLayout';
import StatusBadge from '../components/StatusBadge';
import { useLedger } from '../context/LedgerContext';
import {
  createLedgerSalesUser,
  listLedgerUsers,
  resetLedgerUserPassword,
  updateLedgerUser,
} from '../services/ledgerApi';
import { REGIONS } from '../utils/gudang';

export default function AdminKelolaSalesPage() {
  const { data, upsertSales, archiveSales, refresh, error } = useLedger();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', area: '', region: 'KALTARA', password: '' });
  const [successMsg, setSuccessMsg] = useState('');
  const [localError, setLocalError] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const loadUsers = async () => {
    try {
      const res = await listLedgerUsers();
      setUsers(Array.isArray(res.users) ? res.users : []);
    } catch (err) {
      setLocalError(err.message || 'Gagal memuat akun pengguna.');
    }
  };

  useEffect(() => {
    document.title = 'Admin: Kelola Akun Sales — Sentosa Kanvas';
    loadUsers();
  }, []);

  const salesUsers = users.filter((u) => u.role === 'sales');
  const visibleSales = data.sales.filter((s) => (showArchived ? true : s.active !== false));

  const handleGeneratePass = () => {
    const code = Math.floor(1000 + Math.random() * 9000);
    setForm((prev) => ({ ...prev, password: `sales${code}` }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setLocalError('');
    if (!form.name.trim() || !form.phone.trim()) {
      setLocalError('Nama dan nomor HP wajib diisi.');
      return;
    }
    try {
      const res = await createLedgerSalesUser({
        name: form.name,
        phone: form.phone,
        area: form.area || form.region,
        region: form.region,
        password: form.password,
      });
      const user = res.user;
      const salesOk = await upsertSales({ id: user.id, name: user.name, region: form.region, userId: user.id });
      if (salesOk) {
        await refresh();
        await loadUsers();
        setSuccessMsg(
          `Akun dibuat: ${user.id} / ${form.phone}. Kata sandi awal: ${res.initialPassword}`
        );
        setForm({ name: '', phone: '', area: '', region: 'KALTARA', password: '' });
      } else {
        setLocalError('Akun dibuat, tetapi data sales gagal ditautkan ke gudang. Muat ulang halaman.');
      }
    } catch (err) {
      setLocalError(err.message || 'Gagal mendaftarkan akun sales.');
    }
  };

  const handleToggleActive = async (user) => {
    try {
      await updateLedgerUser(user.id, { active: !user.active });
      const linkedSales = data.sales.find((s) => s.userId === user.id || (!s.userId && s.id === user.id));
      if (linkedSales) await archiveSales(linkedSales.id, user.active);
      await loadUsers();
      await refresh();
    } catch (err) {
      setLocalError(err.message || 'Gagal memperbarui status akun.');
    }
  };

  const handleResetPassword = async (user) => {
    const code = Math.floor(1000 + Math.random() * 9000);
    const password = `sales${code}`;
    try {
      await resetLedgerUserPassword(user.id, password);
      setSuccessMsg(`Kata sandi ${user.name} direset. Kata sandi baru: ${password}`);
    } catch (err) {
      setLocalError(err.message || 'Gagal mereset kata sandi.');
    }
  };

  return (
    <AdminLayout>
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Kelola Akun Sales</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Akun login dan data sales lapangan per daerah (KALTARA / WAHAU).
          </p>
        </div>
        <div className="inline-flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 rounded self-start sm:self-auto">
          <span className="material-symbols-outlined text-secondary text-[18px]" aria-hidden="true">
            verified_user
          </span>
          <span className="font-label text-label-lg text-on-surface">
            {salesUsers.filter((u) => u.active !== false).length} Akun Aktif
          </span>
        </div>
      </header>

      {(error || localError) && (
        <p role="alert" className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded">
          {localError || error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-on-surface">Daftar Akun Sales</h2>
            <label className="inline-flex items-center gap-gutter-xs font-body text-body-md text-on-surface-variant">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="rounded-sm" />
              Tampilkan arsip
            </label>
          </div>

          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">ID &amp; Nama</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">No. HP / Login</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Daerah</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Status</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {salesUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-gutter-md py-3">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-on-surface font-semibold">{u.name}</span>
                        <span className="font-mono text-mono-sm text-on-surface-variant">{u.id}</span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3 font-mono text-mono-md text-on-surface tabular-nums">{u.phone || '-'}</td>
                    <td className="px-gutter-md py-3 font-body text-body-md text-on-surface">{u.region || u.area || '-'}</td>
                    <td className="px-gutter-md py-3">
                      <StatusBadge variant={u.active === false ? 'warning' : 'success'}>
                        {u.active === false ? 'Nonaktif' : 'Aktif'}
                      </StatusBadge>
                    </td>
                    <td className="px-gutter-md py-3 text-right space-x-2">
                      <button type="button" onClick={() => handleResetPassword(u)} className="font-label text-label-sm text-primary hover:underline">
                        Reset sandi
                      </button>
                      <button type="button" onClick={() => handleToggleActive(u)} className="font-label text-label-sm text-error hover:underline">
                        {u.active === false ? 'Aktifkan' : 'Nonaktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
                {salesUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-gutter-md py-3 font-body text-body-md text-on-surface-variant">
                      Belum ada akun sales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <h2 className="font-title text-title-lg text-on-surface pt-gutter-sm">Daftar Sales di Gudang</h2>
          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">ID</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Nama</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Daerah</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Status</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {visibleSales.map((s) => (
                  <tr key={s.id}>
                    <td className="px-gutter-md py-3 font-mono text-mono-sm">{s.id}</td>
                    <td className="px-gutter-md py-3 font-body text-body-md font-semibold">{s.name}</td>
                    <td className="px-gutter-md py-3 font-label text-label-md">{s.region}</td>
                    <td className="px-gutter-md py-3">
                      <StatusBadge variant={s.active === false ? 'warning' : 'success'}>
                        {s.active === false ? 'Arsip' : 'Aktif'}
                      </StatusBadge>
                    </td>
                    <td className="px-gutter-md py-3 text-right space-x-2">
                      {s.active !== false && (
                        <button type="button" onClick={() => archiveSales(s.id, true)} className="font-label text-label-sm text-error hover:underline">
                          Arsipkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="lg:col-span-5">
          <article className="bg-surface-container-lowest rounded-md p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-gutter-xs pb-gutter-sm border-b border-outline-variant">
              <h2 className="font-title text-title-lg text-on-surface">Daftarkan Akun Sales Baru</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Akun disimpan di server dan langsung masuk ke daftar sales gudang.
              </p>
            </header>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleCreate}>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Nama Lengkap Sales</span>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2.5 text-body-md" />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">No. HP / WhatsApp (Untuk Login)</span>
                <input type="tel" inputMode="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2.5 font-mono text-mono-md tabular-nums" />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Daerah</span>
                <select value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2.5 text-body-md">
                  {REGIONS.map((reg) => (
                    <option key={reg} value={reg}>{reg}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Kata Sandi Awal</span>
                <div className="flex items-center gap-gutter-sm">
                  <input type="text" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="flex-1 rounded border border-outline-variant px-gutter-md py-2.5 font-mono text-mono-md" />
                  <button type="button" onClick={handleGeneratePass} className="px-gutter-md py-2.5 rounded bg-surface-container-low border border-outline-variant font-label">Acak</button>
                </div>
              </label>
              <button type="submit" className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3 rounded font-label text-label-lg hover:opacity-90">
                Daftarkan Akun Sales
              </button>
              {successMsg && (
                <p role="status" className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded">
                  {successMsg}
                </p>
              )}
            </form>
          </article>
        </aside>
      </div>
    </AdminLayout>
  );
}
