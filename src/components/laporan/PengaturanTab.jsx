import React, { useState, useRef } from 'react';
import { useGudangStore } from '../../context/GudangStoreContext';
import { REGIONS, formatRpCompact } from '../../utils/gudang';

export default function PengaturanTab() {
  const {
    data,
    setAppTitle,
    upsertProduct,
    deleteProduct,
    upsertSales,
    deleteSales,
    restoreBackup,
    resetAllLocalData,
  } = useGudangStore();

  // App Title
  const [titleInput, setTitleInput] = useState(data.appTitle);
  const [titleSaved, setTitleSaved] = useState(false);

  // Product Form
  const [editProdId, setEditProdId] = useState(null);
  const [prodName, setProdName] = useState('');
  const [priceKaltara, setPriceKaltara] = useState('');
  const [priceWahau, setPriceWahau] = useState('');
  const [modalPerPak, setModalPerPak] = useState('');

  // Sales Form
  const [editSalesId, setEditSalesId] = useState(null);
  const [salesName, setSalesName] = useState('');
  const [salesRegion, setSalesRegion] = useState('KALTARA');

  // Backup
  const fileInputRef = useRef(null);
  const [backupFile, setBackupFile] = useState(null);
  const [backupStatus, setBackupStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveTitle = (e) => {
    e.preventDefault();
    setAppTitle(titleInput);
    setTitleSaved(true);
  };

  const clearProductForm = () => {
    setEditProdId(null);
    setProdName('');
    setPriceKaltara('');
    setPriceWahau('');
    setModalPerPak('');
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    upsertProduct({
      id: editProdId,
      name: prodName,
      priceKaltara,
      priceWahau,
      modalPerPak,
    });
    clearProductForm();
  };

  const clearSalesForm = () => {
    setEditSalesId(null);
    setSalesName('');
    setSalesRegion('KALTARA');
  };

  const handleSaveSales = (e) => {
    e.preventDefault();
    if (!salesName.trim()) return;
    upsertSales({
      id: editSalesId,
      name: salesName,
      region: salesRegion,
    });
    clearSalesForm();
  };

  const handleDownloadBackup = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-laporan-gudang-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSelectBackupFile = (e) => {
    const file = e.target.files?.[0] || null;
    setBackupFile(file);
    setBackupStatus('');
  };

  const handleRestoreBackup = () => {
    if (!backupFile) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        restoreBackup(parsed);
        setTitleInput(parsed.appTitle || 'Laporan Gudang');
        setBackupStatus('Backup berhasil dipulihkan.');
      } catch {
        setBackupStatus('File backup JSON tidak valid.');
      }
    };
    reader.readAsText(backupFile);
  };

  const handleResetAll = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    resetAllLocalData();
    setConfirmReset(false);
    setBackupStatus('Semua data transaksi lokal telah dihapus.');
  };

  return (
    <section className="flex flex-col gap-gutter-lg">
      <h2 className="font-headline text-headline-md text-on-surface">Pengaturan &amp; Backup</h2>

      {/* Judul aplikasi */}
      <form
        onSubmit={handleSaveTitle}
        className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
      >
        <h3 className="font-title text-title-md text-on-surface">Judul aplikasi</h3>
        <div className="flex flex-col sm:flex-row gap-gutter-sm items-end">
          <label className="flex-1 w-full flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Nama laporan</span>
            <input
              type="text"
              value={titleInput}
              onChange={(e) => {
                setTitleInput(e.target.value);
                setTitleSaved(false);
              }}
              className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
            />
          </label>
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

      {/* Daftar produk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
          <div className="px-gutter-md py-3 border-b border-outline-variant">
            <h3 className="font-title text-title-md text-on-surface">Daftar produk</h3>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Nama produk
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  KALTARA
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  WAHAU
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Modal
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.products.map((p) => (
                <tr key={p.id}>
                  <td className="px-gutter-md py-2.5 font-body text-body-md font-semibold">
                    {p.name}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                    {formatRpCompact(p.priceKaltara)}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                    {formatRpCompact(p.priceWahau)}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right font-mono text-mono-sm tabular-nums">
                    {formatRpCompact(p.modalPerPak)}
                  </td>
                  <td className="px-gutter-md py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditProdId(p.id);
                        setProdName(p.name);
                        setPriceKaltara(p.priceKaltara);
                        setPriceWahau(p.priceWahau);
                        setModalPerPak(p.modalPerPak);
                      }}
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProduct(p.id)}
                      className="font-label text-label-sm text-error hover:underline"
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="lg:col-span-5">
          <form
            onSubmit={handleSaveProduct}
            className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
          >
            <h3 className="font-title text-title-md text-on-surface">Tambah / ubah produk</h3>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Nama produk</span>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Harga KALTARA per bungkus (Rp)
              </span>
              <input
                type="number"
                min="0"
                required
                value={priceKaltara}
                onChange={(e) => setPriceKaltara(e.target.value)}
                className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Harga WAHAU per bungkus (Rp)
              </span>
              <input
                type="number"
                min="0"
                required
                value={priceWahau}
                onChange={(e) => setPriceWahau(e.target.value)}
                className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Nilai internal / modal per pak (Rp)
              </span>
              <input
                type="number"
                min="0"
                required
                value={modalPerPak}
                onChange={(e) => setModalPerPak(e.target.value)}
                className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md"
              />
            </label>
            <div className="flex gap-gutter-sm">
              <button
                type="submit"
                className="flex-1 bg-primary text-on-primary px-gutter-md py-2 rounded font-label text-label-lg hover:opacity-90"
              >
                Simpan produk
              </button>
              <button
                type="button"
                onClick={clearProductForm}
                className="px-gutter-md py-2 rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface"
              >
                Kosongkan
              </button>
            </div>
          </form>
        </aside>
      </div>

      {/* Daftar sales */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
          <div className="px-gutter-md py-3 border-b border-outline-variant">
            <h3 className="font-title text-title-md text-on-surface">Daftar sales</h3>
          </div>
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Nama sales
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                  Daerah sales
                </th>
                <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.sales.map((s) => (
                <tr key={s.id}>
                  <td className="px-gutter-md py-2.5 font-body text-body-md font-semibold">
                    {s.name}
                  </td>
                  <td className="px-gutter-md py-2.5 font-label text-label-md">{s.region}</td>
                  <td className="px-gutter-md py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditSalesId(s.id);
                        setSalesName(s.name);
                        setSalesRegion(s.region);
                      }}
                      className="font-label text-label-sm text-primary hover:underline"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSales(s.id)}
                      className="font-label text-label-sm text-error hover:underline"
                    >
                      Hapus
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="lg:col-span-5">
          <form
            onSubmit={handleSaveSales}
            className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md"
          >
            <h3 className="font-title text-title-md text-on-surface">Tambah / ubah sales</h3>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Nama sales</span>
              <input
                type="text"
                required
                value={salesName}
                onChange={(e) => setSalesName(e.target.value)}
                className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Daerah sales</span>
              <select
                value={salesRegion}
                onChange={(e) => setSalesRegion(e.target.value)}
                className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md"
              >
                {REGIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-gutter-sm">
              <button
                type="submit"
                className="flex-1 bg-primary text-on-primary px-gutter-md py-2 rounded font-label text-label-lg hover:opacity-90"
              >
                Simpan sales
              </button>
              <button
                type="button"
                onClick={clearSalesForm}
                className="px-gutter-md py-2 rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface"
              >
                Kosongkan
              </button>
            </div>
          </form>
        </aside>
      </div>

      {/* Backup & pemulihan data */}
      <div className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md">
        <h3 className="font-title text-title-md text-on-surface">Backup &amp; pemulihan data</h3>
        <p className="font-body text-body-md text-on-surface-variant">
          Backup memuat daftar produk, sales, stok gudang, nota pengambilan, tutup buku, dan
          pembayaran.
        </p>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="bg-secondary text-on-secondary px-gutter-md py-2 rounded font-label text-label-lg hover:opacity-90"
          >
            Unduh backup JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleSelectBackupFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-gutter-md py-2 rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container"
          >
            Pilih file backup
          </button>

          <span className="font-body text-body-md text-on-surface-variant">
            {backupFile ? backupFile.name : 'Belum ada file backup dipilih.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            disabled={!backupFile}
            onClick={handleRestoreBackup}
            className="px-gutter-md py-2 rounded bg-primary text-on-primary font-label text-label-md disabled:opacity-40"
          >
            Pulihkan backup
          </button>
          <button
            type="button"
            onClick={handleResetAll}
            className="px-gutter-md py-2 rounded bg-error-container text-on-error-container font-label text-label-md"
          >
            {confirmReset ? 'Klik sekali lagi untuk konfirmasi hapus' : 'Hapus semua data lokal'}
          </button>
        </div>

        {backupStatus && (
          <p className="text-body-md text-on-secondary-container bg-secondary-container px-gutter-md py-2 rounded">
            {backupStatus}
          </p>
        )}

        <p className="font-body text-body-md text-on-surface-variant pt-gutter-sm border-t border-outline-variant">
          KALTARA dan WAHAU memiliki stok, transaksi, sales, dan nilai internal yang terpisah.
          Ringkasan dapat menjumlahkan keduanya. Data lama otomatis dianggap milik KALTARA. Bukti
          pembayaran tersimpan lokal pada perangkat ini; backup secara berkala. Konversi otomatis:
          1 slop = 10 bungkus, 1 bal = 200 bungkus, dan 1 dus = 800 bungkus. Data disimpan secara
          lokal pada browser/perangkat ini. Tidak ada sinkronisasi otomatis antarperangkat. Lakukan
          backup secara berkala.
        </p>
      </div>
    </section>
  );
}
