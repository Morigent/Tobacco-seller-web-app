import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { useLedger } from '../context/LedgerContext';
import { useAuth } from '../context/AuthContext';
import { formatRupiah } from '../utils/format';
import { normalizeRegion } from '../utils/gudang';
import { postDailyReport } from '../services/ledgerApi';

export default function SalesCatatPenjualanPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { data, metrics, refresh } = useLedger();

  const [counts, setCounts] = useState({});
  const [note, setNote] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const salesId = user?.id;
  const region = normalizeRegion(user?.region);
  const summary = salesId ? metrics.salesSummary[salesId] : null;

  useEffect(() => {
    document.title = 'Sales: Catat Penjualan — Sentosa Kanvas';
  }, []);

  useEffect(() => {
    if (summary) {
      const init = {};
      Object.values(summary.byProduct || {}).forEach((bp) => {
        const product = data.products.find((p) => p.id === bp.productId);
        init[bp.productId] = { soldPak: 0, price: productPrice(bp, product, region) };
      });
      setCounts(init);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.salesId, data.products, region]);

  const rows = useMemo(() => {
    if (!summary) return [];
    return Object.values(summary.byProduct || {})
      .map((bp) => {
        const product = data.products.find((p) => p.id === bp.productId);
        const price = bp.unitPrice || (product ? (region === 'WAHAU' ? product.priceWahau : product.priceKaltara) : 0) || 0;
        return {
          productId: bp.productId,
          name: product?.name || bp.productId,
          carriedPak: bp.remainingPak,
          price,
          soldPak: Number(counts[bp.productId]?.soldPak) || 0,
        };
      })
      .filter((row) => row.carriedPak > 0 || row.soldPak > 0);
  }, [summary, data.products, counts]);

  const totals = useMemo(() => {
    let totalCarried = 0;
    let totalCarriedValue = 0;
    let totalSold = 0;
    let totalSoldRp = 0;
    rows.forEach((row) => {
      const sold = Math.min(row.carriedPak, Math.max(0, Number(row.soldPak) || 0));
      totalCarried += row.carriedPak;
      totalCarriedValue += row.carriedPak * row.price;
      totalSold += sold;
      totalSoldRp += sold * row.price;
    });
    return { totalCarried, totalCarriedValue, totalSold, totalLeft: totalCarried - totalSold, totalSoldRp };
  }, [rows]);

  const updateCountAt = (productId, nextValue, maxPak) => {
    const clamped = Math.min(maxPak, Math.max(0, Number(nextValue) || 0));
    setCounts((prev) => ({ ...prev, [productId]: { ...(prev[productId] || {}), soldPak: clamped } }));
    setShowToast(false);
    setErrorMsg('');
  };

  const handleSubmitSales = async () => {
    if (!salesId) return;
    const items = rows
      .filter((r) => (Number(r.soldPak) || 0) > 0)
      .map((r) => ({ productId: r.productId, soldPak: Number(r.soldPak) || 0 }));
    if (items.length === 0) {
      setErrorMsg('Masukkan minimal satu produk dengan jumlah terjual.');
      return;
    }
    setIsSaving(true);
    setErrorMsg('');
    try {
      await postDailyReport({ date: new Date().toISOString().slice(0, 10), note, items });
      await refresh();
      setShowToast(true);
      setCounts((prev) => {
        const next = {};
        Object.keys(prev).forEach((id) => {
          next[id] = { ...prev[id], soldPak: 0 };
        });
        return next;
      });
      setNote('');
    } catch (err) {
      setErrorMsg(err.message || 'Gagal menyimpan laporan penjualan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const today = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="min-h-screen max-w-[430px] mx-auto flex flex-col pb-32">
      <header className="bg-surface-container-lowest border-b border-outline-variant px-gutter-md py-gutter-md flex items-center justify-between gap-gutter-sm sticky top-0 z-20">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              storefront
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-md text-on-surface">
              {user?.name || 'Sales'}
            </span>
            <span className="font-label text-label-md text-on-surface-variant">
              {user?.id || '-'} · {user?.area || region}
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

      <main className="p-gutter-md flex flex-col gap-gutter-md">
        <section className="bg-surface-container-lowest rounded-md p-gutter-md shadow-sm border border-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-on-surface-variant">
              Sisa Stok Dibawa
            </span>
            <span className="font-label text-label-md text-on-surface-variant">{today}</span>
          </div>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-headline text-display-md-mobile text-on-surface tabular-nums">
              {totals.totalCarried} bungkus
            </p>
            <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">
              {formatRupiah(totals.totalCarriedValue)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-on-surface-variant">Terjual</span>
              <span className="font-title text-title-md text-secondary tabular-nums">
                {totals.totalSold} bungkus
              </span>
            </div>
            <div className="flex flex-col text-right">
              <span className="font-label text-label-md text-on-surface-variant">Sisa Stok</span>
              <span className="font-title text-title-md text-on-surface tabular-nums">
                {totals.totalLeft} bungkus
              </span>
            </div>
          </div>
        </section>

        {!summary && (
          <p className="text-body-md text-on-surface-variant bg-surface-container-low border border-outline-variant rounded px-gutter-md py-2.5">
            Belum ada stok yang dibawa. Hubungi admin gudang untuk membuat nota pengambilan atas nama
            Anda.
          </p>
        )}

        <div className="flex items-center justify-between pt-gutter-xs">
          <h1 className="font-title text-title-lg text-on-surface">Catat Penjualan per Bungkus</h1>
          <span className="font-label text-label-md text-on-surface-variant">
            {rows.length} Varian
          </span>
        </div>

        <section className="flex flex-col gap-gutter-md" aria-label="Daftar rokok dibawa">
          {rows.map((row) => {
            const sold = Math.min(row.carriedPak, Number(row.soldPak) || 0);
            const left = row.carriedPak - sold;
            const subtotal = sold * row.price;
            return (
              <article
                key={row.productId}
                className="bg-surface-container-lowest rounded-md p-gutter-md shadow-sm border border-outline-variant flex flex-col gap-gutter-md"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-title text-title-md text-on-surface">{row.name}</h2>
                    <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {formatRupiah(row.price)} / bungkus · Dibawa {row.carriedPak}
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
                      disabled={row.carriedPak === 0}
                      onClick={() => updateCountAt(row.productId, sold - 1, row.carriedPak)}
                      aria-label={`Kurangi jumlah terjual ${row.name}`}
                      className="w-10 h-10 rounded bg-surface-container-low border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container disabled:opacity-40"
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max={row.carriedPak}
                      value={sold}
                      disabled={row.carriedPak === 0}
                      onChange={(e) => updateCountAt(row.productId, e.target.value, row.carriedPak)}
                      aria-label={`Jumlah bungkus terjual ${row.name}`}
                      className="w-16 h-10 text-center rounded bg-surface-container-lowest border border-outline-variant font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-40"
                    />
                    <button
                      type="button"
                      disabled={row.carriedPak === 0 || sold >= row.carriedPak}
                      onClick={() => updateCountAt(row.productId, sold + 1, row.carriedPak)}
                      aria-label={`Tambah jumlah terjual ${row.name}`}
                      className="w-10 h-10 rounded bg-surface-container-low border border-outline-variant text-on-surface flex items-center justify-center hover:bg-surface-container disabled:opacity-40"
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

        {summary && (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Catatan (opsional)</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            />
          </label>
        )}
      </main>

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
          disabled={isSaving || !summary}
          onClick={handleSubmitSales}
          className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-3 rounded font-label transition-colors duration-state-change ease-state-change hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            check_circle
          </span>
          <span className="text-label-lg">
            {isSaving ? 'Menyimpan...' : 'Simpan Laporan Penjualan'}
          </span>
        </button>
        {errorMsg && (
          <p role="alert" className="text-body-md text-on-error-container bg-error-container px-gutter-md py-1.5 rounded text-center">
            {errorMsg}
          </p>
        )}
        {showToast && (
          <p
            role="status"
            className="text-body-md text-on-success-container bg-success-container px-gutter-md py-1.5 rounded text-center"
          >
            <span>Laporan penjualan tersimpan dan diteruskan ke admin.</span>
          </p>
        )}
      </footer>
    </div>
  );
}

function productPrice(bp, product, region) {
  if (region === 'WAHAU') return bp.unitPrice || product?.priceWahau || 0;
  return bp.unitPrice || product?.priceKaltara || 0;
}
