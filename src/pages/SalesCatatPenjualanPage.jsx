import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { DEFAULT_SALES_PRODUCTS, useAppStore } from '../context/AppStoreContext';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../utils/format';

export default function SalesCatatPenjualanPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { salesSoldCounts, saveSalesSoldCounts } = useAppStore();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const [counts, setCounts] = useState(salesSoldCounts);
  const [showToast, setShowToast] = useState(false);

  useEffect(() => {
    document.title = 'Sales: Catat Penjualan — Sentosa Kanvas';
  }, []);

  const totals = useMemo(() => {
    let totalCarried = 0;
    let totalCarriedValue = 0;
    let totalSold = 0;
    let totalSoldRp = 0;

    DEFAULT_SALES_PRODUCTS.forEach((product, idx) => {
      const sold = Math.min(product.carried, Math.max(0, Number(counts[idx]) || 0));
      totalCarried += product.carried;
      totalCarriedValue += product.carried * product.price;
      totalSold += sold;
      totalSoldRp += sold * product.price;
    });

    return {
      totalCarried,
      totalCarriedValue,
      totalSold,
      totalLeft: totalCarried - totalSold,
      totalSoldRp,
    };
  }, [counts]);

  const updateCountAt = (idx, nextValue) => {
    const maxCarried = DEFAULT_SALES_PRODUCTS[idx].carried;
    const clamped = Math.min(maxCarried, Math.max(0, Number(nextValue) || 0));
    setCounts((prev) => prev.map((v, i) => (i === idx ? clamped : v)));
    setShowToast(false);
  };

  const handleSubmitSales = () => {
    saveSalesSoldCounts(counts);
    setShowToast(true);
  };

  return (
    <div className="min-h-screen max-w-[430px] mx-auto flex flex-col pb-32">
      {/* Mobile Top Header */}
      <header className="bg-surface-container-lowest border-b border-outline-variant px-gutter-md py-gutter-md flex items-center justify-between gap-gutter-sm sticky top-0 z-20">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              storefront
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-md text-on-surface">
              {user?.name || 'Budi Santoso'}
            </span>
            <span className="font-label text-label-md text-on-surface-variant">
              {user?.id || 'SLS-014'} · {user?.area || 'Semarang Barat'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Keluar dari akun sales"
          className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant text-on-surface-variant hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            logout
          </span>
        </button>
      </header>

      {/* Main Mobile Content */}
      <main className="p-gutter-md flex flex-col gap-gutter-md">
        {/* Daily Carry Summary Card */}
        <section className="bg-surface-container-lowest rounded-md p-gutter-md shadow-sm border border-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">
              Stok Dibawa Hari Ini
            </span>
            <span className="font-label text-label-md text-on-surface-variant">Kamis, 17 Des</span>
          </div>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-headline text-display-md-mobile text-on-surface tabular-nums">
              {totals.totalCarried} Slop
            </p>
            <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">
              {formatRupiah(totals.totalCarriedValue)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-on-surface-variant">Terjual</span>
              <span className="font-title text-title-md text-secondary tabular-nums">
                {totals.totalSold} Slop
              </span>
            </div>
            <div className="flex flex-col text-right">
              <span className="font-label text-label-md text-on-surface-variant">Sisa Stok</span>
              <span className="font-title text-title-md text-on-surface tabular-nums">
                {totals.totalLeft} Slop
              </span>
            </div>
          </div>
        </section>

        {/* Section Title */}
        <div className="flex items-center justify-between pt-gutter-xs">
          <h1 className="font-title text-title-lg text-on-surface">Catat Penjualan per Slop</h1>
          <span className="font-label text-label-md text-on-surface-variant">
            {DEFAULT_SALES_PRODUCTS.length} Varian
          </span>
        </div>

        {/* Product Sales Input Cards */}
        <section className="flex flex-col gap-gutter-md" aria-label="Daftar rokok dibawa">
          {DEFAULT_SALES_PRODUCTS.map((product, idx) => {
            const sold = counts[idx] ?? 0;
            const left = product.carried - sold;
            const subtotal = sold * product.price;

            return (
              <article
                key={product.id}
                className="bg-surface-container-lowest rounded-md p-gutter-md shadow-sm border border-outline-variant flex flex-col gap-gutter-md"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-title text-title-md text-on-surface">{product.name}</h2>
                    <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {formatRupiah(product.price)} / slop · Dibawa {product.carried}
                    </p>
                  </div>
                  <StatusBadge variant={left === 0 ? 'success' : 'warning'} className="shrink-0">
                    {left === 0 ? 'Habis' : `Sisa ${left}`}
                  </StatusBadge>
                </div>

                <div className="flex items-center justify-between gap-gutter-md pt-gutter-sm border-t border-outline-variant">
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-on-surface-variant">
                      Subtotal Terjual
                    </span>
                    <span className="font-mono text-mono-md text-secondary tabular-nums">
                      {formatRupiah(subtotal)}
                    </span>
                  </div>

                  <div className="flex items-center gap-gutter-xs">
                    <button
                      type="button"
                      onClick={() => updateCountAt(idx, sold - 1)}
                      aria-label={`Kurangi jumlah terjual ${product.name}`}
                      className="w-10 h-10 rounded bg-surface-container-low border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max={product.carried}
                      value={sold}
                      onChange={(e) => updateCountAt(idx, e.target.value)}
                      aria-label={`Jumlah slop terjual ${product.name}`}
                      className="w-16 h-10 text-center rounded bg-surface-container-lowest border border-outline-variant font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => updateCountAt(idx, sold + 1)}
                      aria-label={`Tambah jumlah terjual ${product.name}`}
                      className="w-10 h-10 rounded bg-surface-container-low border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        add
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      {/* Sticky Bottom Action Bar */}
      <footer className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto bg-surface-container-lowest border-t border-outline-variant p-gutter-md z-20 flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <span className="font-body text-body-md text-on-surface-variant">
            Total Setoran Penjualan
          </span>
          <span className="font-title text-title-lg text-primary tabular-nums">
            {formatRupiah(totals.totalSoldRp)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleSubmitSales}
          className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3 rounded font-label transition-colors duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            check_circle
          </span>
          <span className="text-label-lg">Simpan Laporan Penjualan</span>
        </button>
        {showToast && (
          <p
            role="status"
            className="text-body-md text-on-success-container bg-success-container px-gutter-md py-1.5 rounded text-center"
          >
            <span>Laporan penjualan hari ini tersimpan.</span>
          </p>
        )}
      </footer>
    </div>
  );
}
