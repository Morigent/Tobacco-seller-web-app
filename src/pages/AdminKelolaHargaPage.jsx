import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '../components/AdminLayout';
import StatusBadge from '../components/StatusBadge';
import { useAppStore } from '../context/AppStoreContext';
import { formatRupiah } from '../utils/format';

export default function AdminKelolaHargaPage() {
  const { prices, upsertPrice } = useAppStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [brandName, setBrandName] = useState('');
  const [brandPrice, setBrandPrice] = useState(310000);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    document.title = 'Admin: Kelola Harga Rokok — Sentosa Kanvas';
  }, []);

  const filteredPrices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return prices;
    return prices.filter((item) => item.brand.toLowerCase().includes(q));
  }, [prices, searchQuery]);

  const packPreview = Math.round(Math.max(0, Number(brandPrice) || 0) / 10);

  const handleEdit = (item) => {
    setBrandName(item.brand);
    setBrandPrice(item.price);
    setShowSuccess(false);
  };

  const handleSavePrice = (e) => {
    e.preventDefault();
    const trimmed = brandName.trim();
    if (!trimmed) return;
    const validPrice = Math.max(10000, Number(brandPrice) || 0);
    upsertPrice(trimmed, validPrice);
    setShowSuccess(true);
  };

  return (
    <AdminLayout>
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Kelola Harga Rokok</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Daftar harga acuan per slop untuk perhitungan stok bawaan dan setoran sales lapangan.
          </p>
        </div>
        <div className="inline-flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 rounded self-start sm:self-auto">
          <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
            sell
          </span>
          <span className="font-label text-label-lg text-on-surface">
            {prices.length} Varian Terdaftar
          </span>
        </div>
      </header>

      {/* Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Cigarette Price List per Slop */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-on-surface">
              Daftar Harga Rokok per Slop
            </h2>
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined absolute left-3 text-on-surface-variant text-[18px] pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari merek rokok..."
                className="rounded bg-surface-container-lowest border border-outline-variant pl-9 pr-gutter-md py-2 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-3">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Merek / Varian Rokok
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-right">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Harga per Slop
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-right">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Per Bungkus
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Status
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3 text-right">
                    <span className="font-label text-label-md text-on-surface-variant">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredPrices.map((item) => {
                  const perPack = Math.round(item.price / 10);
                  return (
                    <tr
                      key={item.brand}
                      className="hover:bg-surface-container-low/60 transition-colors duration-state-change"
                    >
                      <td className="px-gutter-md py-3.5">
                        <div className="flex flex-col">
                          <span className="font-body text-body-md text-on-surface font-semibold">
                            {item.brand}
                          </span>
                          <span className="font-body text-body-md text-on-surface-variant">
                            10 bungkus / slop
                          </span>
                        </div>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right">
                        <span className="font-mono text-mono-md text-on-surface tabular-nums">
                          {formatRupiah(item.price)}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right">
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {formatRupiah(perPack)}
                        </span>
                      </td>
                      <td className="px-gutter-md py-3.5">
                        <StatusBadge variant="success">Aktif</StatusBadge>
                      </td>
                      <td className="px-gutter-md py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low font-label"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                          <span className="text-label-md">Ubah</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Column: Add or Update Cigarette Price Form */}
        <aside className="lg:col-span-5">
          <article className="bg-surface-container-lowest rounded-md p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-gutter-xs pb-gutter-sm border-b border-outline-variant">
              <h2 className="font-title text-title-lg text-on-surface">
                Tambah / Ubah Harga Rokok
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Tetapkan harga jual per slop. Perubahan harga langsung berlaku untuk pencatatan stok
                baru.
              </p>
            </header>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleSavePrice}>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Merek / Varian Rokok
                </span>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => {
                    setBrandName(e.target.value);
                    setShowSuccess(false);
                  }}
                  placeholder="Contoh: Marlboro Red 20"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Harga per Slop (Rp)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="10000"
                  step="500"
                  required
                  value={brandPrice}
                  onChange={(e) => {
                    setBrandPrice(e.target.value);
                    setShowSuccess(false);
                  }}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              {/* Live Pack Price Preview */}
              <div className="bg-surface-container-low rounded p-gutter-md border border-outline-variant flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Isi Standar
                  </span>
                  <span className="font-mono text-mono-md text-on-surface">
                    10 bungkus / slop
                  </span>
                </div>
                <div className="flex items-center justify-between pt-gutter-xs border-t border-outline-variant">
                  <span className="font-label text-label-lg text-on-surface">
                    Harga per Bungkus
                  </span>
                  <span className="font-title text-title-lg text-primary tabular-nums">
                    {formatRupiah(packPreview)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3 rounded font-label transition-colors duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  save
                </span>
                <span className="text-label-lg">Simpan Harga Slop</span>
              </button>

              {showSuccess && (
                <p
                  role="status"
                  className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded text-center"
                >
                  <span>Daftar harga rokok berhasil diperbarui.</span>
                </p>
              )}
            </form>
          </article>
        </aside>
      </div>
    </AdminLayout>
  );
}
