import React, { useState } from 'react';
import { useLedger } from '../../context/LedgerContext';
import { formatRpCompact, getTodayISO } from '../../utils/gudang';
import { api, voidLedgerDocument } from '../../services/ledgerApi';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export default function PembayaranTab() {
  const { data, metrics, addPayment, error } = useLedger();

  const [date, setDate] = useState(getTodayISO());
  const [salesId, setSalesId] = useState('');
  const [type, setType] = useState('cash');
  const [amount, setAmount] = useState('');
  const [refNumber, setRefNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [fileError, setFileError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const selectedReceivable = salesId ? metrics.salesSummary[salesId]?.receivable || 0 : null;

  const handleFileChange = (e) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) {
      setAttachment(null);
      return;
    }

    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setFileError('Format bukti harus JPG, PNG, atau PDF.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setFileError('Ukuran file maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    setAttachment(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFileError('');
    setSavedNotice(false);
    if (!salesId || !amount || Number(amount) <= 0) {
      setFileError('Pilih sales dan isi nominal lebih dari 0.');
      return;
    }
    setIsSaving(true);
    try {
      let attachmentId = null;
      if (attachment) {
        const reader = await new Promise((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => resolve(fr.result);
          fr.onerror = () => reject(new Error('Gagal membaca file bukti.'));
          fr.readAsDataURL(attachment);
        });
        const base64 = String(reader || '').split(',')[1] || '';
        const att = await api.post('/ledger/attachments', {
          name: attachment.name,
          mime: attachment.type,
          size: attachment.size,
          dataBase64: base64,
        });
        attachmentId = att.id;
      }
      const ok = await addPayment({
        date,
        salesId,
        type,
        amount: Number(amount),
        refNumber,
        customerName,
        note,
        attachmentId,
      });
      if (ok) {
        setAmount('');
        setRefNumber('');
        setCustomerName('');
        setNote('');
        setAttachment(null);
        e.target.reset();
        setSavedNotice(true);
      } else {
        setFileError(error || 'Pembayaran gagal disimpan.');
      }
    } catch (err) {
      setFileError(err.message || 'Pembayaran gagal disimpan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVoid = async (payment) => {
    if (!window.confirm(`Batalkan pembayaran ${formatRpCompact(payment.amount)}?`)) return;
    await voidLedgerDocument('payments', payment.id, 'Dibatalkan admin');
    setSavedNotice(false);
  };

  const getSalesName = (id) => data.sales.find((s) => s.id === id)?.name || id;

  return (
    <section className="flex flex-col gap-gutter-lg">
      <h2 className="font-headline text-headline-md text-on-surface">
        Pembayaran / Setoran Sales
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-md border border-outline-variant shadow-sm overflow-x-auto">
          <div className="px-gutter-md py-3 border-b border-outline-variant">
            <h3 className="font-title text-title-md text-on-surface">Riwayat pembayaran</h3>
          </div>
          {data.payments.length === 0 ? (
            <p className="p-gutter-md font-body text-body-md text-on-surface-variant">
              Belum ada riwayat pembayaran.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                    Tanggal
                  </th>
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                    Sales &amp; Jenis
                  </th>
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant">
                    Toko / Bukti
                  </th>
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                    Nominal
                  </th>
                  <th className="px-gutter-md py-2.5 font-label text-label-md text-on-surface-variant text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-gutter-md py-3 font-mono text-mono-sm text-on-surface-variant">
                      {p.date}
                    </td>
                    <td className="px-gutter-md py-3">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md font-semibold text-on-surface">
                          {getSalesName(p.salesId)}
                        </span>
                        <span className="font-label text-label-sm text-on-surface-variant">
                          {p.type === 'cicilan'
                            ? 'Pembayaran cicilan piutang'
                            : 'Setoran cash hasil penjualan'}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-3">
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-on-surface">
                          {p.customerName || '-'}
                          {p.status === 'void' && ' (Dibatalkan)'}
                        </span>
                        {p.attachmentId && (
                          <button
                            type="button"
                            onClick={async () => {
                              const att = await api.get(`/ledger/attachments/${p.attachmentId}`);
                              const link = document.createElement('a');
                              link.href = `data:${att.mime};base64,${att.dataBase64}`;
                              link.download = att.name;
                              link.click();
                            }}
                            className="font-label text-label-sm text-primary underline text-left"
                          >
                            {p.attachmentName || 'Lihat bukti'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-gutter-md py-3 text-right font-mono text-mono-md text-secondary tabular-nums">
                      {formatRpCompact(p.amount)}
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

        <aside className="lg:col-span-5">
          <article className="bg-surface-container-lowest rounded-md p-gutter-lg border border-outline-variant shadow-sm flex flex-col gap-gutter-md">
            <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit}>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Tanggal pembayaran</span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Nama sales</span>
                <select
                  required
                  value={salesId}
                  onChange={(e) => {
                    setSalesId(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
                >
                  <option value="">-- Pilih sales --</option>
                  {data.sales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.region})
                    </option>
                  ))}
                </select>
              </label>

              <div className="bg-surface-container-low rounded px-gutter-md py-2 border border-outline-variant text-body-md text-on-surface-variant">
                {selectedReceivable === null ? (
                  <span>Pilih sales untuk melihat sisa piutang.</span>
                ) : (
                  <span>
                    Sisa piutang saat ini:{' '}
                    <strong className="font-mono text-warning">
                      {formatRpCompact(selectedReceivable)}
                    </strong>
                  </span>
                )}
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Jenis pembayaran</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
                >
                  <option value="cash">Setoran cash hasil penjualan</option>
                  <option value="cicilan">Pembayaran cicilan piutang</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Nominal diterima (Rp)
                </span>
                <input
                  type="number"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Contoh: 1500000"
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 font-mono text-mono-md text-on-surface tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Nomor bukti / nota (opsional)
                </span>
                <input
                  type="text"
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Nama toko / pelanggan
                </span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Keterangan (opsional)
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded bg-surface-container-lowest border border-outline-variant px-gutter-md py-2 text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Bukti pembayaran (JPG, PNG, atau PDF; maks. 5 MB)
                </span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={handleFileChange}
                  className="text-body-md text-on-surface file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-outline-variant file:bg-surface-container-low file:font-label file:text-label-md"
                />
                {fileError && <span className="text-body-md text-error">{fileError}</span>}
              </label>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full inline-flex items-center justify-center bg-primary text-on-primary px-gutter-lg py-2.5 rounded font-label text-label-lg hover:opacity-90 disabled:opacity-50"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan pembayaran'}
              </button>

              {savedNotice && (
                <p
                  role="status"
                  className="text-body-md text-on-success-container bg-success-container px-gutter-md py-2 rounded text-center"
                >
                  Pembayaran berhasil disimpan.
                </p>
              )}
            </form>
          </article>
        </aside>
      </div>
    </section>
  );
}
