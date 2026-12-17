import React, { useState, useEffect, useMemo } from 'react';
import AdminLayout from '../components/AdminLayout';
import StatusBadge from '../components/StatusBadge';
import { DEFAULT_SALES, useAppStore } from '../context/AppStoreContext';

const ROUTE_AREAS = [
  'Semarang Barat',
  'Semarang Timur',
  'Ungaran',
  'Kendal',
  'Demak',
];

export default function AdminKelolaSalesPage() {
  const { salesAccounts, registerSalesAccount } = useAppStore();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('Semarang Barat');
  const [password, setPassword] = useState('kanvas2026');
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    document.title = 'Admin: Kelola Akun Sales — Sentosa Kanvas';
  }, []);

  const orderedSales = useMemo(() => {
    const extra = salesAccounts.slice(DEFAULT_SALES.length).reverse();
    const base = salesAccounts.slice(0, DEFAULT_SALES.length);
    return [...extra, ...base];
  }, [salesAccounts]);

  const handleGeneratePass = () => {
    const code = Math.floor(1000 + Math.random() * 9000);
    setPassword(`sales${code}`);
  };

  const handleRegister = (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    registerSalesAccount({
      name: name.trim(),
      phone: phone.trim(),
      area,
    });
    setName('');
    setPhone('');
    setShowSuccess(true);
  };

  return (
    <AdminLayout>
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Kelola Akun Sales</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Daftarkan sales lapangan baru untuk mendapatkan ID masuk dan akses pencatatan penjualan.
          </p>
        </div>
        <div className="inline-flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 rounded self-start sm:self-auto">
          <span className="material-symbols-outlined text-secondary text-[18px]" aria-hidden="true">
            verified_user
          </span>
          <span className="font-label text-label-lg text-on-surface">
            {salesAccounts.length} Akun Aktif
          </span>
        </div>
      </header>

      {/* Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Registered Sales List */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-lg text-on-surface">
            Daftar Akun Sales Terdaftar
          </h2>

          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-3">
                    <span className="font-label text-label-md text-on-surface-variant">
                      ID &amp; Nama Sales
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3">
                    <span className="font-label text-label-md text-on-surface-variant">
                      No. HP / Login
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Area Rute
                    </span>
                  </th>
                  <th scope="col" className="px-gutter-md py-3">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Status
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {orderedSales.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-surface-container-low/60 transition-colors duration-state-change"
                  >
                    <td className="px-gutter-md py-3.5">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-on-surface font-semibold">
                          {item.name}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          {item.id}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <span className="font-mono text-mono-md text-on-surface tabular-nums">
                        {item.phone}
                      </span>
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <span className="font-body text-body-md text-on-surface">{item.area}</span>
                    </td>
                    <td className="px-gutter-md py-3.5">
                      <StatusBadge variant="success">Aktif</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Column: Register New Sales Account Form */}
        <aside className="lg:col-span-5">
          <article className="bg-surface-container-lowest rounded-md p-gutter-lg shadow-sm border border-outline-variant flex flex-col gap-gutter-md">
            <header className="flex flex-col gap-gutter-xs pb-gutter-sm border-b border-outline-variant">
              <h2 className="font-title text-title-lg text-on-surface">
                Daftarkan Akun Sales Baru
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Sales akan menerima ID akun dan kata sandi untuk masuk dari HP.
              </p>
            </header>

            <form className="flex flex-col gap-gutter-md" onSubmit={handleRegister}>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Nama Lengkap Sales
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setShowSuccess(false);
                  }}
                  placeholder="Contoh: Arif Nugroho"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  No. HP / WhatsApp (Untuk Login)
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setShowSuccess(false);
                  }}
                  placeholder="Contoh: 0812-8877-6655"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-on-surface tabular-nums placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Area Rute Kanvas</span>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2.5 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  {ROUTE_AREAS.map((route) => (
                    <option key={route} value={route}>
                      {route}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Kata Sandi Awal</span>
                <div className="flex items-center gap-gutter-sm">
                  <input
                    type="text"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2.5 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGeneratePass}
                    className="px-gutter-md py-2.5 rounded bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container font-label"
                  >
                    <span className="text-label-md">Acak</span>
                  </button>
                </div>
              </label>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3 rounded font-label transition-colors duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary mt-gutter-xs"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  person_add
                </span>
                <span className="text-label-lg">Daftarkan Akun Sales</span>
              </button>

              {showSuccess && (
                <p
                  role="status"
                  className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2.5 rounded text-center"
                >
                  <span>Akun sales baru berhasil dibuat dan siap digunakan.</span>
                </p>
              )}
            </form>
          </article>
        </aside>
      </div>
    </AdminLayout>
  );
}
