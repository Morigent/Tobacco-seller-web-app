import React, { useState, useEffect } from 'react';
import AdminLayout from '../components/AdminLayout';
import { useGudangStore } from '../context/GudangStoreContext';
import RingkasanTab from '../components/laporan/RingkasanTab';
import GudangTab from '../components/laporan/GudangTab';
import PengambilanTab from '../components/laporan/PengambilanTab';
import StokSalesTab from '../components/laporan/StokSalesTab';
import ReturTab from '../components/laporan/ReturTab';
import PembayaranTab from '../components/laporan/PembayaranTab';
import TutupBukuTab from '../components/laporan/TutupBukuTab';
import LaporanRekapTab from '../components/laporan/LaporanRekapTab';
import PengaturanTab from '../components/laporan/PengaturanTab';

const TABS = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'gudang', label: 'Gudang' },
  { id: 'pengambilan', label: 'Pengambilan' },
  { id: 'stok-sales', label: 'Stok Sales' },
  { id: 'retur', label: 'Retur Barang' },
  { id: 'pembayaran', label: 'Pembayaran' },
  { id: 'tutup-buku', label: 'Tutup Buku' },
  { id: 'laporan', label: 'Laporan' },
  { id: 'pengaturan', label: 'Pengaturan' },
];

export default function AdminLaporanStokPage() {
  const { data } = useGudangStore();
  const [activeTab, setActiveTab] = useState('ringkasan');

  useEffect(() => {
    document.title = `${data.appTitle || 'Laporan Gudang'} — Sentosa Kanvas`;
  }, [data.appTitle]);

  return (
    <AdminLayout>
      {/* Top Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">
            {data.appTitle || 'Laporan Gudang'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Offline-first • Persediaan gudang &amp; pertanggungjawaban sales
          </p>
        </div>

        <div className="inline-flex items-center gap-gutter-sm bg-success-container text-on-success-container px-gutter-md py-1.5 rounded-full self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
          <span className="font-label text-label-md">Data lokal</span>
        </div>
      </header>

      {/* 9-Tab Navigation Bar */}
      <nav
        aria-label="Navigasi Laporan Gudang"
        className="print:hidden bg-surface-container-lowest border border-outline-variant rounded-md p-1.5 flex items-center gap-1 overflow-x-auto shadow-sm"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={
                isActive
                  ? 'px-3.5 py-2 rounded-sm bg-primary text-on-primary font-label text-label-md whitespace-nowrap transition-colors duration-state-change'
                  : 'px-3.5 py-2 rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface font-label text-label-md whitespace-nowrap transition-colors duration-state-change'
              }
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Active Tab Content */}
      {activeTab === 'ringkasan' && <RingkasanTab />}
      {activeTab === 'gudang' && <GudangTab />}
      {activeTab === 'pengambilan' && <PengambilanTab />}
      {activeTab === 'stok-sales' && <StokSalesTab />}
      {activeTab === 'retur' && <ReturTab />}
      {activeTab === 'pembayaran' && <PembayaranTab />}
      {activeTab === 'tutup-buku' && <TutupBukuTab />}
      {activeTab === 'laporan' && <LaporanRekapTab />}
      {activeTab === 'pengaturan' && <PengaturanTab />}
    </AdminLayout>
  );
}
