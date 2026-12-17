import React, { useState, useMemo } from 'react';
import { useLedger } from '../../context/LedgerContext';
import { formatRpCompact, getCurrentMonthISO, getAccountStatement } from '../../utils/gudang';
export default function LaporanRekapTab() {
  const { data, metrics } = useLedger();

  const [period, setPeriod] = useState(getCurrentMonthISO());
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [salesFilter, setSalesFilter] = useState('ALL');

  const matchFilters = (itemDate, itemRegion, itemSalesId) => {
    if (period && !(itemDate || '').startsWith(period)) return false;
    if (regionFilter !== 'ALL' && itemRegion !== regionFilter) return false;
    if (salesFilter !== 'ALL' && itemSalesId !== salesFilter) return false;
    return true;
  };

  const salesRecap = useMemo(() => {
    const activeSales = data.sales.filter(
      (s) =>
        s.active !== false &&
        (regionFilter === 'ALL' || s.region === regionFilter) &&
        (salesFilter === 'ALL' || s.id === salesFilter)
    );
    return activeSales.map((s) => {
      const inPeriod = (date) => !period || (date || '').startsWith(period);
      const untilEnd = (date) => !period || (date || '') <= `${period}-31`;
      const sum = (list, pred) =>
        list
          .filter((x) => x.salesId === s.id && x.status !== 'void')
          .reduce((acc, x) => acc + (pred(x) || 0), 0);

      const takenInPeriod = sum(
        data.pickups.filter((p) => inPeriod(p.date)),
        (p) => Number(p.totalValue) || 0
      );
      const returnedInPeriod = sum(
        data.returns.filter((r) => inPeriod(r.date)),
        (r) =>
          (r.items || []).reduce(
            (a, it) => a + (Number(it.totalPak) || 0) * (Number(it.unitPrice) || 0),
            0
          )
      );
      const cashPaid = sum(
        data.payments.filter((p) => p.type !== 'cicilan' && inPeriod(p.date)),
        (p) => Number(p.amount) || 0
      );
      const cicilanPaid = sum(
        data.payments.filter((p) => p.type === 'cicilan' && inPeriod(p.date)),
        (p) => Number(p.amount) || 0
      );

      // Outstanding balance as of period end: cumulative through that date.
      const cumTaken = sum(
        data.pickups.filter((p) => untilEnd(p.date)),
        (p) => Number(p.totalValue) || 0
      );
      const cumReturned = sum(
        data.returns.filter((r) => untilEnd(r.date)),
        (r) =>
          (r.items || []).reduce(
            (a, it) => a + (Number(it.totalPak) || 0) * (Number(it.unitPrice) || 0),
            0
          )
      );
      const cumPaid = sum(
        data.payments.filter((p) => untilEnd(p.date)),
        (p) => Number(p.amount) || 0
      );
      const sisaPiutang = Math.max(0, cumTaken - cumReturned - cumPaid);

      return {
        id: s.id,
        name: s.name,
        region: s.region,
        takenValue: takenInPeriod,
        returnedValue: returnedInPeriod,
        cashPaid,
        cicilanPaid,
        totalPaid: cashPaid + cicilanPaid,
        sisaPiutang,
        allTime: getAccountStatement(metrics, s.id),
      };
    });
  }, [data.sales, data.pickups, data.returns, data.payments, metrics, period, regionFilter, salesFilter]);

  const cicilanRecords = useMemo(() => {
    return data.payments.filter(
      (p) => p.status !== 'void' && p.type === 'cicilan' && matchFilters(p.date, p.region, p.salesId)
    );
  }, [data.payments, period, regionFilter, salesFilter]);

  const mutasiGudang = useMemo(() => {
    const getProdName = (id) => data.products.find((p) => p.id === id)?.name || id;
    const rows = [];

    data.stockIn.forEach((e) => {
      if (e.status === 'void') return;
      if (regionFilter !== 'ALL' && e.region !== regionFilter) return;
      if (period && !(e.date || '').startsWith(period)) return;
      rows.push({
        id: e.id,
        date: e.date,
        region: e.region,
        type: 'Masuk',
        product: getProdName(e.productId),
        pak: `+${e.totalPak}`,
        note: e.note || 'Barang masuk',
      });
    });

    data.pickups.forEach((p) => {
      if (p.status === 'void' || !matchFilters(p.date, p.region, p.salesId)) return;
      (p.items || []).forEach((it, idx) => {
        rows.push({
          id: `${p.id}-${idx}`,
          date: p.date,
          region: p.region,
          type: 'Keluar',
          product: getProdName(it.productId),
          pak: `-${it.totalPak}`,
          note: p.noteNumber,
        });
      });
    });

    data.returns.forEach((r) => {
      if (r.status === 'void' || !matchFilters(r.date, r.region, r.salesId)) return;
      (r.items || []).forEach((it, idx) => {
        rows.push({
          id: `${r.id}-${idx}`,
          date: r.date,
          region: r.region,
          type: it.condition === 'rusak' ? 'Retur Rusak' : 'Retur Baik',
          product: getProdName(it.productId),
          pak: it.condition === 'rusak' ? `${it.totalPak} (terpisah)` : `+${it.totalPak}`,
          note: r.note || r.originNoteNumber || 'Retur sales',
        });
      });
    });

    return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [data.stockIn, data.pickups, data.returns, data.products, period, regionFilter, salesFilter]);

  const getSalesName = (id) => data.sales.find((s) => s.id === id)?.name || id;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">
          Laporan Gudang &amp; Sales
        </h2>
        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden inline-flex items-center justify-center gap-gutter-sm bg-primary text-on-primary px-gutter-md py-2 rounded font-label text-label-lg hover:opacity-90 self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            print
          </span>
          <span>Cetak Rekap Bulanan (A4 / PDF)</span>
        </button>
      </div>

      {/* Filters */}
      <div className="print:hidden bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Periode laporan</span>
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Gudang / daerah</span>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
          >
            <option value="ALL">Semua daerah</option>
            <option value="KALTARA">KALTARA</option>
            <option value="WAHAU">WAHAU</option>
          </select>
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Sales</span>
          <select
            value={salesFilter}
            onChange={(e) => setSalesFilter(e.target.value)}
            className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
          >
            <option value="ALL">Semua sales</option>
            {data.sales.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.region})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 1. Rekap cicilan per sales / global */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">
            Rekap cicilan per sales / global
          </h3>
        </div>
        {cicilanRecords.length === 0 ? (
          <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
            Tidak ada pembayaran cicilan pada periode ini.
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
                  Toko / Bukti
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Nominal Cicilan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {cicilanRecords.map((c) => (
                <tr key={c.id}>
                  <td className="px-gutter-md py-2.5 font-mono text-mono-sm">{c.date}</td>
                  <td className="px-gutter-md py-2.5 font-body text-body-md font-semibold">
                    {getSalesName(c.salesId)} ({c.region})
                  </td>
                  <td className="px-gutter-md py-2.5 font-body text-body-md">
                    {c.customerName || c.refNumber || '-'}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-md text-secondary tabular-nums">
                    {formatRpCompact(c.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 2. Nilai barang, pembayaran, dan sisa piutang */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">
            Nilai barang, pembayaran, dan sisa piutang
          </h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant">
            <tr>
              <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                Sales (Daerah)
              </th>
              <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                Nilai Barang Diambil
              </th>
              <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                Nilai Retur
              </th>
              <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                Setoran Cash
              </th>
              <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                Cicilan Piutang
              </th>
              <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                Sisa Piutang
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {salesRecap.map((row) => (
              <tr key={row.id}>
                <td className="px-gutter-md py-2.5 font-body text-body-md font-semibold">
                  {row.name} ({row.region})
                </td>
                <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                  {formatRpCompact(row.takenValue)}
                </td>
                <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                  {formatRpCompact(row.returnedValue)}
                </td>
                <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm text-secondary tabular-nums">
                  {formatRpCompact(row.cashPaid)}
                </td>
                <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm text-secondary tabular-nums">
                  {formatRpCompact(row.cicilanPaid)}
                </td>
                <td className="px-gutter-md py-2.5 text-right font-mono text-mono-md text-warning tabular-nums">
                  {formatRpCompact(row.sisaPiutang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 3. Mutasi gudang */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">Mutasi gudang</h3>
        </div>
        {mutasiGudang.length === 0 ? (
          <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
            Tidak ada mutasi gudang pada periode ini.
          </p>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Tanggal
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Daerah
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Jenis
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Produk
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Jumlah (pak)
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Referensi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {mutasiGudang.map((m) => (
                <tr key={m.id}>
                  <td className="px-gutter-md py-2.5 font-mono text-mono-sm">{m.date}</td>
                  <td className="px-gutter-md py-2.5 font-label text-label-sm">{m.region}</td>
                  <td className="px-gutter-md py-2.5 font-body text-body-md">{m.type}</td>
                  <td className="px-gutter-md py-2.5 font-body text-body-md font-semibold">
                    {m.product}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                    {m.pak}
                  </td>
                  <td className="px-gutter-md py-2.5 font-body text-body-md text-on-surface-variant">
                    {m.note}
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
