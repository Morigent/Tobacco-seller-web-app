import React, { useState, useMemo } from 'react';
import AdminLayout from '../components/AdminLayout';
import StatusBadge from '../components/StatusBadge';
import { useLedger } from '../context/LedgerContext';
import { formatRpCompact } from '../utils/gudang';

export default function AdminKelolaHargaPage() {
  const { data, upsertProduct, archiveProduct, error } = useLedger();
  const [searchQuery, setSearchQuery] = useState('');
  const [form, setForm] = useState({ id: '', name: '', priceKaltara: '', priceWahau: '', modalPerPak: '' });
  const [showSuccess, setShowSuccess] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.products
      .filter((p) => (showArchived ? !p.active : p.active !== false))
      .filter((p) => !q || p.name.toLowerCase().includes(q));
  }, [data.products, searchQuery, showArchived]);

  const handleEdit = (item) => {
    setForm({
      id: item.id,
      name: item.name,
      priceKaltara: item.priceKaltara,
      priceWahau: item.priceWahau,
      modalPerPak: item.modalPerPak,
    });
    setShowSuccess('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    const ok = await upsertProduct({
      id: form.id || undefined,
      name,
      priceKaltara: Number(form.priceKaltara) || 0,
      priceWahau: Number(form.priceWahau) || 0,
      modalPerPak: Number(form.modalPerPak) || 0,
    });
    if (ok) {
      setShowSuccess('Produk dan harga berhasil disimpan.');
      setForm({ id: '', name: '', priceKaltara: '', priceWahau: '', modalPerPak: '' });
    }
  };

  const handleArchive = async (item) => {
    const ok = await archiveProduct(item.id, true);
    if (ok) setShowSuccess(`Produk ${item.name} diarsipkan; transaksi lama tetap aman.`);
  };

  return (
    <AdminLayout>
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Kelola Harga Rokok</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Harga per bungkus per daerah. Perubahan harga hanya berlaku untuk nota pengambilan berikutnya.
          </p>
        </div>
        <div className="inline-flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 rounded self-start sm:self-auto">
          <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
            sell
          </span>
          <span className="font-label text-label-lg text-on-surface">
            {data.products.filter((p) => p.active !== false).length} Produk Aktif
          </span>
        </div>
      </header>

      {error && (
        <p role="alert" className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-on-surface">Daftar Harga per Bungkus</h2>
            <div className="flex items-center gap-gutter-sm">
              <label className="inline-flex items-center gap-gutter-xs font-body text-body-md text-on-surface-variant">
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="rounded-sm" />
                Tampilkan arsip
              </label>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari merek rokok..."
                className="rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
              />
            </div>
          </div>

          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Produk</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">KALTARA / bungkus</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">WAHAU / bungkus</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">Modal / bungkus</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">Status</th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="px-gutter-md py-3 font-body text-body-md text-on-surface font-semibold">{item.name}</td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums">{formatRpCompact(item.priceKaltara)}</td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums">{formatRpCompact(item.priceWahau)}</td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-on-surface-variant tabular-nums">{formatRpCompact(item.modalPerPak)}</td>
                    <td className="px-gutter-md py-3">
                      <StatusBadge variant={item.active === false ? 'warning' : 'success'}>
                        {item.active === false ? 'Arsip' : 'Aktif'}
                      </StatusBadge>
                    </td>
                    <td className="px-gutter-md py-3 text-right space-x-2">
                      <button type="button" onClick={() => handleEdit(item)} className="font-label text-label-sm text-primary hover:underline">
                        Ubah
                      </button>
                      {item.active !== false && (
                        <button type="button" onClick={() => handleArchive(item)} className="font-label text-label-sm text-error hover:underline">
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
          <form onSubmit={handleSave} className="bg-surface-container-lowest rounded-md p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-lg text-on-surface">{form.id ? 'Ubah Produk' : 'Tambah Produk'}</h2>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Nama produk</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2 text-body-md" />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Harga KALTARA per bungkus (Rp)</span>
              <input type="number" min="0" required value={form.priceKaltara} onChange={(e) => setForm({ ...form, priceKaltara: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2 font-mono text-mono-md tabular-nums" />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Harga WAHAU per bungkus (Rp)</span>
              <input type="number" min="0" required value={form.priceWahau} onChange={(e) => setForm({ ...form, priceWahau: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2 font-mono text-mono-md tabular-nums" />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Nilai internal / modal per bungkus (Rp)</span>
              <input type="number" min="0" value={form.modalPerPak} onChange={(e) => setForm({ ...form, modalPerPak: e.target.value })} className="w-full rounded border border-outline-variant px-gutter-md py-2 font-mono text-mono-md tabular-nums" />
            </label>
            <div className="flex gap-gutter-sm">
              <button type="submit" className="flex-1 bg-primary text-on-primary px-gutter-md py-2 rounded font-label text-label-lg hover:opacity-90">
                Simpan produk
              </button>
              <button type="button" onClick={() => setForm({ id: '', name: '', priceKaltara: '', priceWahau: '', modalPerPak: '' })} className="px-gutter-md py-2 rounded bg-surface-container-low border border-outline-variant font-label text-label-md">
                Kosongkan
              </button>
            </div>
            {showSuccess && (
              <p role="status" className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded text-center">
                {showSuccess}
              </p>
            )}
          </form>
        </aside>
      </div>
    </AdminLayout>
  );
}
