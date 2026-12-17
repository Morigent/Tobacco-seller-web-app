import React, { useState } from 'react';
import { useLedger } from '../../context/LedgerContext';

export default function PengaturanTab() {
  const { data, setAppTitle } = useLedger();
  const [titleInput, setTitleInput] = useState(data.appTitle);
  const [titleSaved, setTitleSaved] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');

  const handleSaveTitle = (e) => {
    e.preventDefault();
    setAppTitle(titleInput);
    setTitleSaved(true);
  };

  const handleDownloadBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      appTitle: data.appTitle,
      products: data.products,
      sales: data.sales,
      stockIn: data.stockIn,
      pickups: data.pickups,
      returns: data.returns,
      payments: data.payments,
      closings: data.closings,
      dailyReports: data.dailyReports,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-laporan-gudang-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus('Backup JSON berhasil diunduh.');
  };

  return (
    <section className="flex flex-col gap-gutter-lg">
      <h2 className="font-headline text-headline-md text-on-surface">Pengaturan &amp; Backup</h2>

      <form
        onSubmit={handleSaveTitle}
        className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
      >
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Judul aplikasi / nama laporan</span>
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
          />
        </label>
        <div className="flex flex-col sm:flex-row gap-gutter-sm items-start">
          <button
            type="submit"
            className="bg-primary text-on-primary px-gutter-lg py-2 rounded font-label text-label-lg hover:opacity-90 shrink-0"
          >
            Simpan judul
          </button>
        </div>
        {titleSaved && (
          <p className="text-body-md text-on-success-container">Judul laporan diperbarui.</p>
        )}
      </form>

      <div className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md">
        <h3 className="font-title text-title-md text-on-surface">Backup &amp; pemulihan data</h3>
        <p className="font-body text-body-md text-on-surface-variant">
          Data produk, sales, stok, dan transaksi kini tersimpan di server. Unduh salinan JSON untuk
          arsip di luar server. Kelola produk dan harga melalui menu{' '}
          <strong>Kelola Harga Rokok</strong>, dan akun sales melalui menu{' '}
          <strong>Kelola Akun Sales</strong>.
        </p>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="bg-secondary text-on-secondary px-gutter-md py-2 rounded font-label text-label-lg hover:opacity-90"
          >
            Unduh backup JSON
          </button>
        </div>
        {backupStatus && (
          <p className="text-body-md text-on-secondary-container bg-secondary-container px-gutter-md py-2 rounded">
            {backupStatus}
          </p>
        )}
        <p className="font-body text-body-md text-on-surface-variant pt-gutter-sm border-t border-outline-variant">
          KALTARA dan WAHAU memiliki stok, transaksi, sales, dan nilai internal yang terpisah.
          Konversi otomatis: 1 slop = 10 bungkus, 1 bal = 200 bungkus, 1 dus = 800 bungkus. Data
          transaksi tersimpan di server; lakukan backup database server secara berkala.
        </p>
      </div>
    </section>
  );
}
