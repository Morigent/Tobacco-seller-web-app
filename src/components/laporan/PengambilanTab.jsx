import React, { useState, useMemo, useEffect } from 'react';
import { useLedger } from '../../context/LedgerContext';
import { voidLedgerDocument } from '../../services/ledgerApi';
import {
  formatRpCompact,
  getProductPriceByRegion,
  getTodayISO,
  normalizeRegion,
} from '../../utils/gudang';

function createEmptyRow(defaultProductId) {
  return {
    key: `row-${Date.now()}-${Math.random()}`,
    productId: defaultProductId,
    dus: 0,
    bal: 0,
    slop: 0,
    bungkus: 0,
  };
}

export default function PengambilanTab() {
  const { data, metrics, addPickup, refresh, error } = useLedger();
  const activeSales = data.sales.filter((s) => s.active !== false);
  const activeProducts = data.products.filter((p) => p.active !== false);

  const [noteNumber, setNoteNumber] = useState(
    `NP-${getTodayISO().replace(/-/g, '').slice(2)}-01`
  );
  const [date, setDate] = useState(getTodayISO());
  const [salesId, setSalesId] = useState(() => data.sales[0]?.id || '');
  const [rows, setRows] = useState(() => [createEmptyRow(data.products[0]?.id || '')]);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    if (salesId && !data.sales.some((s) => s.id === salesId) && data.sales[0]) {
      setSalesId(data.sales[0].id);
    }
  }, [data.sales, salesId]);

  const selectedSales = data.sales.find((s) => s.id === salesId);
  const activeRegion = normalizeRegion(selectedSales?.region);

  const computedRows = useMemo(() => {
    return rows.map((r) => {
      const prod = data.products.find((p) => p.id === r.productId);
      const totalPak =
        (Number(r.dus) || 0) * 800 +
        (Number(r.bal) || 0) * 200 +
        (Number(r.slop) || 0) * 10 +
        (Number(r.bungkus) || 0);
      const unitPrice = getProductPriceByRegion(prod, activeRegion);
      const available = metrics.warehouseStock[activeRegion]?.[r.productId] || 0;
      return {
        ...r,
        productName: prod?.name || r.productId,
        totalPak,
        unitPrice,
        subtotal: totalPak * unitPrice,
        available,
      };
    });
  }, [rows, data.products, activeRegion, metrics.warehouseStock]);

  const totalValue = useMemo(
    () => computedRows.reduce((acc, r) => acc + r.subtotal, 0),
    [computedRows]
  );

  const updateRow = (key, field, value) => {
    setErrorMsg('');
    setSavedNotice(false);
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  };

  const generateNoteNumber = () => {
    const today = getTodayISO().replace(/-/g, '').slice(2);
    const prefix = `NP-${today}-`;
    const used = new Set(data.pickups.map((p) => p.noteNumber));
    let seq = data.pickups.filter((p) => (p.noteNumber || '').startsWith(prefix)).length + 1;
    let candidate = `${prefix}${String(seq).padStart(2, '0')}`;
    while (used.has(candidate)) {
      seq += 1;
      candidate = `${prefix}${String(seq).padStart(2, '0')}`;
    }
    return candidate;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(false);
    const validItems = computedRows.filter((r) => r.productId && r.totalPak > 0);
    if (validItems.length === 0) {
      setErrorMsg('Isi minimal satu baris produk dengan jumlah pengambilan lebih dari 0.');
      return;
    }
    if (!salesId) {
      setErrorMsg('Pilih sales terlebih dahulu.');
      return;
    }
    setIsSaving(true);
    try {
      const ok = await addPickup({
        noteNumber: noteNumber.trim(),
        date,
        salesId,
        items: validItems.map((it) => ({
          productId: it.productId,
          dus: Number(it.dus) || 0,
          bal: Number(it.bal) || 0,
          slop: Number(it.slop) || 0,
          bungkus: Number(it.bungkus) || 0,
        })),
      });
      if (ok) {
        setRows([createEmptyRow(data.products[0]?.id || '')]);
        setNoteNumber(generateNoteNumber());
        setSavedNotice(true);
      } else {
        setErrorMsg(error || 'Nota pengambilan gagal disimpan.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Nota pengambilan gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVoid = async (pickup) => {
    if (!window.confirm(`Batalkan nota pengambilan ${pickup.noteNumber}? Stok gudang akan dikembalikan.`)) return;
    try {
      await voidLedgerDocument('pickups', pickup.id, 'Dibatalkan admin');
      await refresh();
      setSavedNotice(false);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal membatalkan nota.');
    }
  };

  const getSalesName = (id) => data.sales.find((s) => s.id === id)?.name || id;
  const getProductName = (id) => data.products.find((p) => p.id === id)?.name || id;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-on-surface">
            Nota Pengambilan Barang Gudang
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Stok gudang otomatis berkurang
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              Nomor nota pengambilan
            </span>
            <input
              type="text"
              required
              value={noteNumber}
              onChange={(e) => setNoteNumber(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Tanggal pengambilan</span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Nama sales</span>
            <select
              value={salesId}
              onChange={(e) => {
                setSalesId(e.target.value);
                setErrorMsg('');
                setSavedNotice(false);
              }}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
            >
              {activeSales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.region})
                </option>
              ))}
            </select>
            <span className="font-body text-body-md text-on-surface-variant">
              Daerah dan harga mengikuti sales yang dipilih ({activeRegion}).
            </span>
          </label>
        </div>

        <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-xs">
            <div>
              <h3 className="font-title text-title-md text-on-surface">Rincian barang diambil</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                Satu produk satu baris. Isi Dus, Bal, Slop, dan Bungkus sekaligus jika diperlukan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, createEmptyRow(activeProducts[0]?.id || '')])}
              className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container self-start sm:self-auto"
            >
              + Tambah baris produk
            </button>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {computedRows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-2 sm:grid-cols-12 gap-gutter-sm items-end bg-surface-container-low/60 p-gutter-sm rounded border border-outline-variant"
              >
                <label className="col-span-2 sm:col-span-4 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Produk (Tersedia: {row.available} pak)
                  </span>
                  <select
                    value={row.productId}
                    onChange={(e) => updateRow(row.key, 'productId', e.target.value)}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                  >
                    {activeProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="sm:col-span-1 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Dus</span>
                  <input
                    type="number"
                    min="0"
                    value={row.dus}
                    onChange={(e) => updateRow(row.key, 'dus', e.target.value)}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2 py-1.5 font-mono text-mono-sm text-on-surface tabular-nums"
                  />
                </label>

                <label className="sm:col-span-1 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Bal</span>
                  <input
                    type="number"
                    min="0"
                    value={row.bal}
                    onChange={(e) => updateRow(row.key, 'bal', e.target.value)}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2 py-1.5 font-mono text-mono-sm text-on-surface tabular-nums"
                  />
                </label>

                <label className="sm:col-span-1 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Slop</span>
                  <input
                    type="number"
                    min="0"
                    value={row.slop}
                    onChange={(e) => updateRow(row.key, 'slop', e.target.value)}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2 py-1.5 font-mono text-mono-sm text-on-surface tabular-nums"
                  />
                </label>

                <label className="sm:col-span-2 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">Bungkus</span>
                  <input
                    type="number"
                    min="0"
                    value={row.bungkus}
                    onChange={(e) => updateRow(row.key, 'bungkus', e.target.value)}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2 py-1.5 font-mono text-mono-sm text-on-surface tabular-nums"
                  />
                </label>

                <div className="col-span-2 sm:col-span-3 flex items-center justify-between gap-2 pb-1">
                  <div className="flex flex-col">
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {row.totalPak} pak
                    </span>
                    <span className="font-mono text-mono-sm text-primary tabular-nums">
                      {formatRpCompact(row.subtotal)}
                    </span>
                  </div>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}
                      className="text-error font-label text-label-sm px-2 py-1 rounded hover:bg-error-container"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md pt-gutter-sm border-t border-outline-variant">
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-label text-label-lg text-on-surface-variant">
              Total nilai barang diambil:
            </span>
            <span className="font-headline text-headline-md text-primary font-mono tabular-nums">
              {formatRpCompact(totalValue)}
            </span>
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center bg-primary text-on-primary px-gutter-lg py-2.5 rounded font-label text-label-lg hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan nota pengambilan'}
          </button>
        </div>

        {errorMsg && (
          <p className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded">
            {errorMsg}
          </p>
        )}
        {savedNotice && (
          <p className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded">
            Nota pengambilan tersimpan. Stok gudang {activeRegion} otomatis berkurang.
          </p>
        )}
      </form>

      {/* Riwayat nota pengambilan */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">Riwayat nota pengambilan</h3>
        </div>
        {data.pickups.length === 0 ? (
          <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
            Belum ada riwayat nota pengambilan.
          </p>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Nota &amp; Tanggal
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Sales (Daerah)
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Rincian Barang
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Total Nilai
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.pickups.map((p) => (
                <tr key={p.id}>
                  <td className="px-gutter-md py-3">
                    <div className="flex flex-col">
                      <span className="font-mono text-mono-md text-on-surface font-semibold">
                        {p.noteNumber}{p.status === 'void' ? ' (Dibatalkan)' : ''}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        {p.date}
                      </span>
                    </div>
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md text-on-surface">
                    {getSalesName(p.salesId)} ({p.region})
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md text-on-surface-variant">
                    {(p.items || [])
                      .map((it) => `${getProductName(it.productId)}: ${it.totalPak} pak`)
                      .join(', ')}
                  </td>
                  <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-primary tabular-nums">
                    {formatRpCompact(p.totalValue)}
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    {p.status !== 'void' && (
                      <button
                        type="button"
                        onClick={() => handleVoid(p)}
                        className="font-label text-label-sm text-error hover:underline"
                      >
                        Batalkan
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
