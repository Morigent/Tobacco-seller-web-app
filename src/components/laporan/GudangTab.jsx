import React, { useState, useEffect } from 'react';
import { useLedger } from '../../context/LedgerContext';
import {
  REGIONS,
  UNIT_OPTIONS,
  toPak,
  formatPakBreakdown,
  formatRpCompact,
  getTodayISO,
} from '../../utils/gudang';

export default function GudangTab() {
  const { data, metrics, addStockIn, error } = useLedger();
  const activeProducts = data.products.filter((p) => p.active !== false);

  const [regionFilter, setRegionFilter] = useState('KALTARA');
  const [region, setRegion] = useState('KALTARA');
  const [date, setDate] = useState(getTodayISO());
  const [productId, setProductId] = useState(() => data.products[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [unit, setUnit] = useState('slop');
  const [modalPerPak, setModalPerPak] = useState(() => data.products[0]?.modalPerPak || 0);
  const [note, setNote] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const prod = data.products.find((p) => p.id === productId);
    if (prod) {
      setModalPerPak(prod.modalPerPak);
    } else if (data.products.length > 0) {
      setProductId(data.products[0].id);
      setModalPerPak(data.products[0].modalPerPak);
    }
  }, [productId, data.products]);

  const equivalentPak = toPak(qty, unit);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(false);
    if (!productId || equivalentPak <= 0) {
      setErrorMsg('Pilih produk dan isi jumlah lebih dari 0.');
      return;
    }
    setIsSaving(true);
    try {
      const ok = await addStockIn({
        region,
        date,
        productId,
        qty,
        unit,
        modalPerPak,
        note,
      });
      if (ok) {
        setNote('');
        setSavedNotice(true);
      } else {
        setErrorMsg(error || 'Barang masuk gagal disimpan.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Barang masuk gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const getProductName = (id) => data.products.find((p) => p.id === id)?.name || id;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-on-surface">Stok Gudang</h2>
          <p className="font-mono text-mono-sm text-on-surface-variant">
            1 slop = 10 • 1 bal = 200 • 1 dus = 800 bungkus
          </p>
        </div>
        <div className="inline-flex items-center gap-gutter-xs bg-surface-container-low p-1 rounded border border-outline-variant self-start sm:self-auto">
          {REGIONS.map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegionFilter(reg)}
              className={
                regionFilter === reg
                  ? 'px-3 py-1 rounded-sm bg-surface-container-lowest text-on-surface shadow-sm font-label text-label-md'
                  : 'px-3 py-1 rounded-sm text-on-surface-variant hover:text-on-surface font-label text-label-md'
              }
            >
              {reg}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Stok per produk + Riwayat */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <div className="px-gutter-md py-3 border-b border-outline-variant flex items-center justify-between">
              <h3 className="font-title text-title-md text-on-surface">
                Stok per produk ({regionFilter})
              </h3>
            </div>
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">
                    Produk
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">
                    Stok (pak)
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">
                    Rincian Satuan
                  </th>
                  <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">
                    Rusak
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {data.products.map((prod) => {
                  const pak = metrics.warehouseStock[regionFilter]?.[prod.id] || 0;
                  const damaged = metrics.damagedStock[regionFilter]?.[prod.id] || 0;
                  return (
                    <tr key={prod.id} className="hover:bg-surface-container-low/60">
                      <td className="px-gutter-md py-3 font-body text-body-md font-semibold text-on-surface">
                        {prod.name}
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-on-surface tabular-nums">
                        {pak.toLocaleString('id-ID')}
                      </td>
                      <td className="px-gutter-md py-3 font-body text-body-md text-on-surface-variant">
                        {formatPakBreakdown(pak)}
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-error tabular-nums">
                        {damaged > 0 ? `${damaged} pak` : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
            <div className="px-gutter-md py-3 border-b border-outline-variant">
              <h3 className="font-title text-title-md text-on-surface">
                Riwayat barang masuk dan penyesuaian
              </h3>
            </div>
            {data.stockIn.length === 0 ? (
              <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
                Belum ada riwayat barang masuk.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                      Tanggal
                    </th>
                    <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                      Daerah &amp; Produk
                    </th>
                    <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                      Masuk
                    </th>
                    <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                      Modal / pak
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {data.stockIn.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-gutter-md py-3 font-mono text-mono-sm text-on-surface-variant">
                        {entry.date}
                      </td>
                      <td className="px-gutter-md py-3">
                        <div className="flex flex-col">
                          <span className="font-body text-body-md font-semibold text-on-surface">
                            [{entry.region}] {getProductName(entry.productId)}
                          </span>
                          {entry.note && (
                            <span className="font-body text-body-md text-on-surface-variant">
                              {entry.note}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-secondary tabular-nums">
                        +{entry.totalPak.toLocaleString('id-ID')} pak
                      </td>
                      <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-on-surface tabular-nums">
                        {formatRpCompact(entry.modalPerPak)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Catat barang masuk form */}
        <aside className="lg:col-span-5">
          <article className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md">
            <h3 className="font-title text-title-lg text-on-surface pb-gutter-sm border-b border-outline-variant">
              Catat barang masuk
            </h3>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Gudang / daerah</span>
                <div className="grid grid-cols-2 gap-gutter-xs bg-surface-container-low p-1 rounded border border-outline-variant">
                  {REGIONS.map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => {
                        setRegion(reg);
                        setSavedNotice(false);
                      }}
                      className={
                        region === reg
                          ? 'py-2 rounded-sm bg-surface-container-lowest text-on-surface shadow-sm font-label text-label-md'
                          : 'py-2 rounded-sm text-on-surface-variant hover:text-on-surface font-label text-label-md'
                      }
                    >
                      {reg}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Tanggal</span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Produk</span>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Jumlah masuk</span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={qty}
                    onChange={(e) => {
                      setQty(e.target.value);
                      setSavedNotice(false);
                    }}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Satuan</span>
                  <select
                    value={unit}
                    onChange={(e) => {
                      setUnit(e.target.value);
                      setSavedNotice(false);
                    }}
                    className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    {UNIT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="bg-surface-container-low rounded px-gutter-md py-2 border border-outline-variant flex items-center justify-between">
                <span className="font-body text-body-md text-on-surface-variant">Konversi</span>
                <span className="font-mono text-mono-md text-primary tabular-nums">
                  Setara {equivalentPak.toLocaleString('id-ID')} bungkus
                </span>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Nilai internal / modal per pak (Rp)
                </span>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={modalPerPak}
                  onChange={(e) => setModalPerPak(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md text-on-surface tabular-nums focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Keterangan / nomor surat jalan
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: SJ-2026-1201"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-lg py-2.5 rounded font-label text-label-lg hover:opacity-90 disabled:opacity-50"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan barang masuk'}
              </button>

              {errorMsg && (
                <p role="alert" className="text-body-md text-on-error-container bg-error-container px-gutter-md py-2 rounded text-center">
                  {errorMsg}
                </p>
              )}
              {savedNotice && (
                <p
                  role="status"
                  className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded text-center"
                >
                  Barang masuk berhasil disimpan ke stok gudang {region}.
                </p>
              )}
            </form>
          </article>
        </aside>
      </div>
    </section>
  );
}
