import React, { useMemo, useState } from 'react';
import { useGudangStore } from '../../context/GudangStoreContext';
import { formatRpCompact, getCurrentMonthISO } from '../../utils/gudang';

export default function RingkasanTab() {
  const { data, metrics } = useGudangStore();
  const [regionFilter, setRegionFilter] = useState('ALL');
  const currentMonth = getCurrentMonthISO();

  const stats = useMemo(() => {
    const matchRegion = (reg) => regionFilter === 'ALL' || reg === regionFilter;

    let totalGudangPak = 0;
    Object.entries(metrics.warehouseStock).forEach(([reg, prodMap]) => {
      if (!matchRegion(reg)) return;
      Object.values(prodMap).forEach((qty) => {
        totalGudangPak += qty;
      });
    });

    let totalSalesPak = 0;
    let totalCarriedValue = 0;
    let totalReceivable = 0;
    Object.values(metrics.salesSummary).forEach((s) => {
      if (!matchRegion(s.region)) return;
      totalSalesPak += s.remainingPak;
      totalCarriedValue += s.carriedValue;
      totalReceivable += s.receivable;
    });

    let masukBulanIni = 0;
    data.stockIn.forEach((entry) => {
      if (!matchRegion(entry.region)) return;
      if ((entry.date || '').startsWith(currentMonth)) {
        masukBulanIni += Number(entry.totalPak) || 0;
      }
    });

    let keluarBulanIni = 0;
    data.pickups.forEach((pickup) => {
      if (!matchRegion(pickup.region)) return;
      if ((pickup.date || '').startsWith(currentMonth)) {
        (pickup.items || []).forEach((it) => {
          keluarBulanIni += Number(it.totalPak) || 0;
        });
      }
    });

    let cashBulanIni = 0;
    let cicilanBulanIni = 0;
    data.payments.forEach((pay) => {
      if (!matchRegion(pay.region)) return;
      if ((pay.date || '').startsWith(currentMonth)) {
        const amt = Number(pay.amount) || 0;
        if (pay.type === 'cicilan') {
          cicilanBulanIni += amt;
        } else {
          cashBulanIni += amt;
        }
      }
    });

    return {
      totalGudangPak,
      totalSalesPak,
      totalCarriedValue,
      totalReceivable,
      masukBulanIni,
      keluarBulanIni,
      cashBulanIni,
      cicilanBulanIni,
    };
  }, [data, metrics, regionFilter, currentMonth]);

  const activities = useMemo(() => {
    const findSalesName = (id) => data.sales.find((s) => s.id === id)?.name || id;
    const findProductName = (id) => data.products.find((p) => p.id === id)?.name || id;

    const list = [];
    data.stockIn.forEach((e) => {
      list.push({
        id: e.id,
        createdAt: e.createdAt || e.date,
        date: e.date,
        region: e.region,
        badge: 'Barang Masuk',
        title: `${findProductName(e.productId)} (+${e.totalPak} pak)`,
        detail: e.note || 'Penambahan stok gudang',
      });
    });
    data.pickups.forEach((p) => {
      const pak = (p.items || []).reduce((acc, it) => acc + (Number(it.totalPak) || 0), 0);
      list.push({
        id: p.id,
        createdAt: p.createdAt || p.date,
        date: p.date,
        region: p.region,
        badge: 'Pengambilan',
        title: `${p.noteNumber} • ${findSalesName(p.salesId)} (${pak} pak)`,
        detail: `Nilai ${formatRpCompact(p.totalValue)}`,
      });
    });
    data.returns.forEach((r) => {
      const pak = (r.items || []).reduce((acc, it) => acc + (Number(it.totalPak) || 0), 0);
      list.push({
        id: r.id,
        createdAt: r.createdAt || r.date,
        date: r.date,
        region: r.region,
        badge: 'Retur',
        title: `${findSalesName(r.salesId)} (${pak} pak)`,
        detail: r.note || 'Pengembalian barang sales',
      });
    });
    data.payments.forEach((pay) => {
      list.push({
        id: pay.id,
        createdAt: pay.createdAt || pay.date,
        date: pay.date,
        region: pay.region,
        badge: pay.type === 'cicilan' ? 'Cicilan' : 'Setoran Cash',
        title: `${findSalesName(pay.salesId)} • ${formatRpCompact(pay.amount)}`,
        detail: pay.customerName || pay.refNumber || 'Pembayaran diterima',
      });
    });
    data.closings.forEach((c) => {
      list.push({
        id: c.id,
        createdAt: c.createdAt || c.month,
        date: c.month,
        region: c.region,
        badge: 'Tutup Buku',
        title: `${findSalesName(c.salesId)} (${c.month})`,
        detail: `Nilai terjual ${formatRpCompact(c.totalSoldValue)}`,
      });
    });

    return list
      .filter((item) => regionFilter === 'ALL' || item.region === regionFilter)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 8);
  }, [data, regionFilter]);

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-on-surface">Ringkasan Gudang</h2>
        <div className="inline-flex items-center gap-gutter-xs bg-surface-container-low p-1 rounded border border-outline-variant self-start sm:self-auto">
          {['ALL', 'KALTARA', 'WAHAU'].map((reg) => (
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
              {reg === 'ALL' ? 'Semua daerah' : reg}
            </button>
          ))}
        </div>
      </div>

      {/* 8 KPI Cards matching laporan.md */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Total stok gudang (pak)
          </span>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums">
            {stats.totalGudangPak.toLocaleString('id-ID')}
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Total stok sales (pak)
          </span>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums">
            {stats.totalSalesPak.toLocaleString('id-ID')}
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Nilai barang dibawa sales
          </span>
          <p className="font-headline text-headline-md text-primary font-mono tabular-nums">
            {formatRpCompact(stats.totalCarriedValue)}
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Sisa piutang sales
          </span>
          <p className="font-headline text-headline-md text-warning font-mono tabular-nums">
            {formatRpCompact(stats.totalReceivable)}
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Barang masuk bulan ini
          </span>
          <p className="font-title text-title-lg text-on-surface tabular-nums">
            {stats.masukBulanIni.toLocaleString('id-ID')} pak
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Barang keluar bulan ini
          </span>
          <p className="font-title text-title-lg text-on-surface tabular-nums">
            {stats.keluarBulanIni.toLocaleString('id-ID')} pak
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Setoran cash bulan ini
          </span>
          <p className="font-title text-title-lg text-secondary font-mono tabular-nums">
            {formatRpCompact(stats.cashBulanIni)}
          </p>
        </article>

        <article className="bg-surface-container-lowest rounded-md p-gutter-md border border-outline-variant shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-variant">
            Cicilan piutang bulan ini
          </span>
          <p className="font-title text-title-lg text-secondary font-mono tabular-nums">
            {formatRpCompact(stats.cicilanBulanIni)}
          </p>
        </article>
      </div>

      {/* Aktivitas terbaru + Catatan */}
      <div className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h3 className="font-title text-title-md text-on-surface">Aktivitas terbaru</h3>
          <span className="font-label text-label-md text-on-surface-variant">
            {activities.length} entri
          </span>
        </div>

        <p className="text-body-md text-on-surface-variant bg-surface-container-low border border-outline-variant rounded px-gutter-md py-2.5">
          Catatan: input jumlah terjual dan stok fisik sales dilakukan saat tutup buku bulanan.
          Pembayaran yang dicatat sepanjang bulan akan direkap sebagai setoran cash atau cicilan
          piutang.
        </p>

        {activities.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant py-4 text-center">
            Belum ada aktivitas transaksi tercatat.
          </p>
        ) : (
          <ul className="divide-y divide-outline-variant">
            {activities.map((act) => (
              <li
                key={act.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-xs"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface font-label text-label-sm">
                      {act.badge}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
                      {act.region}
                    </span>
                    <span className="font-body text-body-md font-semibold text-on-surface">
                      {act.title}
                    </span>
                  </div>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {act.detail}
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant shrink-0">
                  {act.date}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
