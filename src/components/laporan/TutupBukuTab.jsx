import React, { useState, useEffect, useMemo } from 'react';
import { useLedger } from '../../context/LedgerContext';
import { formatRpCompact, getCurrentMonthISO } from '../../utils/gudang';

export default function TutupBukuTab() {
  const { data, metrics, addClosing, error } = useLedger();

  const [month, setMonth] = useState(getCurrentMonthISO());
  const [salesId, setSalesId] = useState(() => data.sales[0]?.id || '');
  const [inputs, setInputs] = useState({});
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const salesSummary = metrics.salesSummary[salesId];

  useEffect(() => {
    if (!salesSummary) return;
    const init = {};
    Object.values(salesSummary.byProduct).forEach((bp) => {
      init[bp.productId] = {
        soldPak: 0,
        physicalPak: bp.remainingPak,
      };
    });
    setInputs(init);
    setSavedNotice(false);
  }, [salesId, salesSummary]);

  const rows = useMemo(() => {
    if (!salesSummary) return [];
    return Object.values(salesSummary.byProduct).map((bp) => {
      const prodName = data.products.find((p) => p.id === bp.productId)?.name || bp.productId;
      const entry = inputs[bp.productId] || { soldPak: 0, physicalPak: bp.remainingPak };
      const soldPak = Math.max(0, Number(entry.soldPak) || 0);
      const physicalPak = Math.max(0, Number(entry.physicalPak) || 0);
      const theoreticalRemainingPak = bp.remainingPak - soldPak;
      const variancePak = physicalPak - theoreticalRemainingPak;
      const soldValue = soldPak * bp.unitPrice;
      return {
        productId: bp.productId,
        productName: prodName,
        carriedPak: bp.remainingPak,
        soldPak,
        theoreticalRemainingPak,
        physicalPak,
        variancePak,
        unitPrice: bp.unitPrice,
        soldValue,
      };
    });
  }, [salesSummary, data.products, inputs]);

  const totalSoldValue = useMemo(
    () => rows.reduce((acc, r) => acc + r.soldValue, 0),
    [rows]
  );

  const handleFieldChange = (productId, field, value) => {
    setSavedNotice(false);
    setInputs((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || { soldPak: 0, physicalPak: 0 }),
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!salesId) return;
    const invalid = rows.find((r) => r.soldPak > r.carriedPak);
    if (invalid) {
      setErrorMsg(
        `Jumlah terjual ${invalid.productName} melebihi stok dibawa (${invalid.carriedPak} pak).`
      );
      return;
    }
    setIsSaving(true);
    try {
      const ok = await addClosing({
        month,
        salesId,
        items: rows.map((r) => ({
          productId: r.productId,
          soldPak: r.soldPak,
          physicalPak: r.physicalPak,
        })),
      });
      if (ok) {
        setSavedNotice(true);
      } else {
        setErrorMsg(error || 'Tutup buku gagal disimpan.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Tutup buku gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const getSalesName = (id) => data.sales.find((s) => s.id === id)?.name || id;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">
          Tutup Buku Bulanan Sales
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Input penjualan &amp; stok fisik akhir bulan
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Bulan tutup buku</span>
            <input
              type="month"
              required
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Nama sales</span>
            <select
              value={salesId}
              onChange={(e) => setSalesId(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            >
              {data.sales.filter((s) => s.active !== false).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.region})
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="font-body text-body-md text-on-surface-variant bg-surface-container-low border border-outline-variant rounded px-gutter-md py-2.5">
          Masukkan jumlah barang yang benar-benar terjual selama bulan tersebut dan hitung stok
          fisik yang masih dipegang sales. Sistem akan membandingkan stok teoritis dengan stok
          fisik.
        </p>

        <div className="overflow-x-auto border border-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Produk
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Stok Awal (pak)
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Terjual (pak)
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Teoritis Sisa
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Stok Fisik (pak)
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Selisih
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Nilai Terjual
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((r) => (
                <tr key={r.productId}>
                  <td className="px-gutter-md py-2.5 font-body text-body-md font-semibold text-on-surface">
                    {r.productName}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                    {r.carriedPak}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right">
                    <input
                      type="number"
                      min="0"
                      max={r.carriedPak}
                      value={r.soldPak}
                      onChange={(e) => handleFieldChange(r.productId, 'soldPak', e.target.value)}
                      className="w-24 text-right rounded bg-surface-container-lowest border border-outline-variant px-2 py-1 font-mono text-mono-sm tabular-nums"
                    />
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                    {r.theoreticalRemainingPak}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right">
                    <input
                      type="number"
                      min="0"
                      value={r.physicalPak}
                      onChange={(e) =>
                        handleFieldChange(r.productId, 'physicalPak', e.target.value)
                      }
                      className="w-24 text-right rounded bg-surface-container-lowest border border-outline-variant px-2 py-1 font-mono text-mono-sm tabular-nums"
                    />
                  </td>
                  <td
                    className={`px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums ${
                      r.variancePak === 0
                        ? 'text-secondary'
                        : r.variancePak < 0
                        ? 'text-error'
                        : 'text-warning'
                    }`}
                  >
                    {r.variancePak > 0 ? `+${r.variancePak}` : r.variancePak}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm text-primary tabular-nums">
                    {formatRpCompact(r.soldValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md pt-gutter-sm border-t border-outline-variant">
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-label text-label-lg text-on-surface-variant">
              Total nilai barang terjual:
            </span>
            <span className="font-headline text-headline-md text-primary font-mono tabular-nums">
              {formatRpCompact(totalSoldValue)}
            </span>
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center bg-primary text-on-primary px-gutter-lg py-2.5 rounded font-label text-label-lg hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan tutup buku'}
          </button>
        </div>

        {errorMsg && (
          <p role="alert" className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded">
            {errorMsg}
          </p>
        )}
        {savedNotice && (
          <p
            role="status"
            className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded"
          >
            Tutup buku bulanan berhasil disimpan.
          </p>
        )}
      </form>

      {/* Riwayat tutup buku */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">Riwayat tutup buku</h3>
        </div>
        {data.closings.length === 0 ? (
          <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
            Belum ada riwayat tutup buku bulanan.
          </p>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Bulan
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Sales
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Total Terjual
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Total Nilai Terjual
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.closings.map((c) => {
                const totalSold = (c.items || []).reduce((acc, it) => acc + (it.soldPak || 0), 0);
                return (
                  <tr key={c.id}>
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-on-surface">
                      {c.month}
                    </td>
                    <td className="px-gutter-md py-3 font-body text-body-md font-semibold text-on-surface">
                      {getSalesName(c.salesId)} ({c.region})
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums">
                      {totalSold} pak
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-primary tabular-nums">
                      {formatRpCompact(c.totalSoldValue)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
