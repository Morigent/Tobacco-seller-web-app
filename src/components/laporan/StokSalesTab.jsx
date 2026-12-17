import React, { useState } from 'react';
import { useGudangStore } from '../../context/GudangStoreContext';
import { formatPakBreakdown, formatRpCompact } from '../../utils/gudang';

export default function StokSalesTab() {
  const { data, metrics } = useGudangStore();
  const [selectedSalesId, setSelectedSalesId] = useState('ALL');

  const getProductName = (id) => data.products.find((p) => p.id === id)?.name || id;
  const selectedSummary =
    selectedSalesId !== 'ALL' ? metrics.salesSummary[selectedSalesId] : null;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-on-surface">
          Stok dan Tanggung Jawab Sales
        </h2>
        <label className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant">Pilih sales</span>
          <select
            value={selectedSalesId}
            onChange={(e) => setSelectedSalesId(e.target.value)}
            className="rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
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

      {selectedSummary && (
        <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
          <div className="px-gutter-md py-3 border-b border-outline-variant flex items-center justify-between">
            <h3 className="font-title text-title-md text-on-surface">
              Rincian Stok — {selectedSummary.name} ({selectedSummary.region})
            </h3>
            <span className="font-mono text-mono-md text-warning tabular-nums">
              Sisa piutang: {formatRpCompact(selectedSummary.receivable)}
            </span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Produk
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Diambil
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Retur
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Terjual
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Sisa Stok
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Nilai Tanggungan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {Object.values(selectedSummary.byProduct).map((bp) => {
                const retTotal = bp.returnedGoodPak + bp.returnedDamagedPak;
                return (
                  <tr key={bp.productId}>
                    <td className="px-gutter-md py-3 font-body text-body-md font-semibold text-on-surface">
                      {getProductName(bp.productId)}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-sm tabular-nums">
                      {bp.takenPak} pak
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-sm tabular-nums">
                      {retTotal} pak
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-sm text-secondary tabular-nums">
                      {bp.soldPak} pak
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-on-surface tabular-nums">
                      {bp.remainingPak} pak ({formatPakBreakdown(bp.remainingPak)})
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-primary tabular-nums">
                      {formatRpCompact(bp.remainingPak * bp.unitPrice)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Daftar stok seluruh sales */}
      <div className="bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
        <div className="px-gutter-md py-3 border-b border-outline-variant">
          <h3 className="font-title text-title-md text-on-surface">Daftar stok seluruh sales</h3>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-container-low border-b border-outline-variant">
            <tr>
              <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">
                Sales
              </th>
              <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">
                Daerah
              </th>
              <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">
                Stok Dibawa (pak)
              </th>
              <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">
                Nilai Barang Dibawa
              </th>
              <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">
                Total Dibayar
              </th>
              <th className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant text-right">
                Sisa Piutang
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {data.sales
              .filter((s) => selectedSalesId === 'ALL' || s.id === selectedSalesId)
              .map((s) => {
                const sum = metrics.salesSummary[s.id];
                return (
                  <tr key={s.id} className="hover:bg-surface-container-low/60">
                    <td className="px-gutter-md py-3 font-body text-body-md font-semibold text-on-surface">
                      {s.name}
                    </td>
                    <td className="px-gutter-md py-3 font-label text-label-md text-on-surface-variant">
                      {s.region}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums">
                      {(sum?.remainingPak || 0).toLocaleString('id-ID')} pak
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md tabular-nums">
                      {formatRpCompact(sum?.carriedValue || 0)}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-secondary tabular-nums">
                      {formatRpCompact(sum?.totalPaid || 0)}
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-warning tabular-nums">
                      {formatRpCompact(sum?.receivable || 0)}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
