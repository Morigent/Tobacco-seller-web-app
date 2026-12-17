import React, { useState } from 'react';
import { useLedger } from '../../context/LedgerContext';
import { UNIT_OPTIONS, toPak, getTodayISO } from '../../utils/gudang';
import { voidLedgerDocument } from '../../services/ledgerApi';

function createReturnRow(defaultProductId) {
  return {
    key: `ret-${Date.now()}-${Math.random()}`,
    productId: defaultProductId,
    qty: 1,
    unit: 'slop',
    condition: 'baik',
  };
}

export default function ReturTab() {
  const { data, metrics, addReturn, refresh, error } = useLedger();
  const activeSales = data.sales.filter((s) => s.active !== false);
  const activeProducts = data.products.filter((p) => p.active !== false);
  const [date, setDate] = useState(getTodayISO());
  const [salesId, setSalesId] = useState(() => data.sales[0]?.id || '');
  const [originNoteNumber, setOriginNoteNumber] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState(() => [createReturnRow(data.products[0]?.id || '')]);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const updateRow = (key, field, value) => {
    setErrorMsg('');
    setSavedNotice(false);
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(false);

    const prepared = rows
      .map((r) => ({ ...r, totalPak: toPak(r.qty, r.unit) }))
      .filter((r) => r.productId && r.totalPak > 0);
    if (prepared.length === 0) {
      setErrorMsg('Tambahkan minimal satu barang retur dengan jumlah lebih dari 0.');
      return;
    }
    if (!salesId) {
      setErrorMsg('Pilih sales terlebih dahulu.');
      return;
    }

    // Aggregate check per product (server repeats the check authoritatively).
    const requestedByProduct = {};
    prepared.forEach((it) => {
      requestedByProduct[it.productId] = (requestedByProduct[it.productId] || 0) + it.totalPak;
    });
    const salesSum = metrics.salesSummary[salesId];
    for (const [prodId, reqPak] of Object.entries(requestedByProduct)) {
      const held = salesSum?.byProduct[prodId]?.remainingPak || 0;
      if (reqPak > held) {
        const prodName = data.products.find((p) => p.id === prodId)?.name || prodId;
        setErrorMsg(
          `Jumlah retur ${prodName} (${reqPak} pak) melebihi sisa stok tanggungan sales (${held} pak).`
        );
        return;
      }
    }

    setIsSaving(true);
    try {
      const ok = await addReturn({
        date,
        salesId,
        originNoteNumber,
        note,
        items: prepared.map((it) => ({
          productId: it.productId,
          qty: Number(it.qty) || 0,
          unit: it.unit,
          condition: it.condition,
        })),
      });
      if (ok) {
        setOriginNoteNumber('');
        setNote('');
        setRows([createReturnRow(data.products[0]?.id || '')]);
        setSavedNotice(true);
      } else {
        setErrorMsg(error || 'Retur gagal disimpan.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Retur gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVoid = async (ret) => {
    if (!window.confirm('Batalkan retur ini? Stok akan dikembalikan ke posisi semula.')) return;
    try {
      await voidLedgerDocument('returns', ret.id, 'Dibatalkan admin');
      await refresh();
      setSavedNotice(false);
    } catch (err) {
      setErrorMsg(err.message || 'Gagal membatalkan retur.');
    }
  };

  const getSalesName = (id) => data.sales.find((s) => s.id === id)?.name || id;
  const getProductName = (id) => data.products.find((p) => p.id === id)?.name || id;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Retur Barang Sales</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Barang baik kembali ke gudang
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Tanggal retur</span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Sales</span>
            <select
              value={salesId}
              onChange={(e) => setSalesId(e.target.value)}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            >
              {activeSales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.region})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              Nomor nota pengambilan asal (opsional)
            </span>
            <input
              type="text"
              value={originNoteNumber}
              onChange={(e) => setOriginNoteNumber(e.target.value)}
              placeholder="Contoh: NP-261217-01"
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md text-on-surface"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Keterangan</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Alasan retur"
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            />
          </label>
        </div>

        <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-title text-title-md text-on-surface">Barang yang dikembalikan</h3>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, createReturnRow(activeProducts[0]?.id || '')])}
              className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container"
            >
              + Tambah barang retur
            </button>
          </div>

          {rows.map((r) => (
            <div
              key={r.key}
              className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-end bg-surface-container-low/60 p-gutter-sm rounded border border-outline-variant"
            >
              <label className="sm:col-span-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Produk</span>
                <select
                  value={r.productId}
                  onChange={(e) => updateRow(r.key, 'productId', e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Jumlah</span>
                <input
                  type="number"
                  min="1"
                  value={r.qty}
                  onChange={(e) => updateRow(r.key, 'qty', e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2.5 py-1.5 font-mono text-mono-sm text-on-surface"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Satuan</span>
                <select
                  value={r.unit}
                  onChange={(e) => updateRow(r.key, 'unit', e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                >
                  {UNIT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-3 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">Kondisi</span>
                <select
                  value={r.condition}
                  onChange={(e) => updateRow(r.key, 'condition', e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                >
                  <option value="baik">Baik (kembali ke gudang)</option>
                  <option value="rusak">Rusak (dicatat terpisah)</option>
                </select>
              </label>

              <div className="sm:col-span-1 flex justify-end pb-1">
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((item) => item.key !== r.key))}
                    className="text-error font-label text-label-sm px-2 py-1 rounded hover:bg-error-container"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          ))}

          <p className="font-body text-body-md text-on-surface-variant bg-surface-container-low border border-outline-variant rounded px-gutter-md py-2">
            Pilih kondisi setiap barang. Barang baik menambah stok gudang. Barang rusak dicatat
            terpisah dan tidak menambah stok siap jual. Keduanya mengurangi stok tanggungan sales.
          </p>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center bg-primary text-on-primary px-gutter-lg py-2.5 rounded font-label text-label-lg hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan retur'}
          </button>
        </div>

        {errorMsg && (
          <p className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded">
            {errorMsg}
          </p>
        )}
        {savedNotice && (
          <p className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded">
            Retur barang berhasil dicatat.
          </p>
        )}
      </form>

      {/* Riwayat retur */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">Riwayat retur</h3>
        </div>
        {data.returns.length === 0 ? (
          <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
            Belum ada riwayat retur barang.
          </p>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Tanggal
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Sales
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Barang &amp; Kondisi
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Keterangan
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.returns.map((r) => (
                <tr key={r.id}>
                  <td className="px-gutter-md py-3 font-mono text-mono-sm text-on-surface-variant">
                    {r.date}
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md font-semibold text-on-surface">
                    {getSalesName(r.salesId)} ({r.region})
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md text-on-surface">
                    {(r.items || [])
                      .map(
                        (it) =>
                          `${getProductName(it.productId)}: ${it.totalPak} pak (${
                            it.condition === 'rusak' ? 'Rusak' : 'Baik'
                          })`
                      )
                      .join(', ')}
                  </td>
                  <td className="px-gutter-md py-3 font-body text-body-md text-on-surface-variant">
                    {r.originNoteNumber ? `[${r.originNoteNumber}] ` : ''}
                    {r.note || '-'}
                    {r.status === 'void' ? ' (Dibatalkan)' : ''}
                  </td>
                  <td className="px-gutter-md py-3 text-right">
                    {r.status !== 'void' && (
                      <button
                        type="button"
                        onClick={() => handleVoid(r)}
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
