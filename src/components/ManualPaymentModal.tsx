import { FormEvent, useState } from 'react';
import { Banknote, CheckCircle2, MessageCircle, X } from 'lucide-react';
import {
  buildOrderCustomerWhatsAppUrl,
  formatRupiah,
} from '../lib/constants';
import { recordManualPaymentAdmin } from '../lib/storeService';
import type { Order, PaymentProof } from '../types';

interface ManualPaymentModalProps {
  order: Order;
  pendingProofs?: PaymentProof[];
  storeName: string;
  onClose: () => void;
  onConfirmed: () => Promise<void>;
}

const MANUAL_METHODS = [
  'Tunai / Kasir',
  'Transfer Bank Langsung',
  'QRIS',
  'E-Wallet (DANA/OVO/GoPay)',
  'Lainnya',
];

export function ManualPaymentModal({
  order,
  pendingProofs = [],
  storeName,
  onClose,
  onConfirmed,
}: ManualPaymentModalProps) {
  const [method, setMethod] = useState(MANUAL_METHODS[0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await recordManualPaymentAdmin(order, method, note, pendingProofs);
      setDone(true);
      await onConfirmed();
    } catch {
      setError('Gagal mengonfirmasi pembayaran manual. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  const waHref = buildOrderCustomerWhatsAppUrl(order, 'confirmed', storeName);

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-payment-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface rounded-2xl border border-outline shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-5 py-3.5 border-b border-outline bg-surface-muted flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-on-surface">
            <Banknote className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            <h2 id="manual-payment-title">Konfirmasi Bayar Manual</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 flex flex-col gap-4">
          <div className="rounded-xl border border-outline bg-surface-muted p-4 text-xs flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-on-surface">{order.orderCode}</span>
              <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                {formatRupiah(order.totalAmount)}
              </span>
            </div>
            <p className="text-on-surface font-medium">{order.customerName}</p>
            <p className="font-mono text-[11px] text-on-surface-muted">
              {order.customerPhone} · {order.itemCount} item
            </p>
          </div>

          {done ? (
            <div className="flex flex-col gap-3">
              <div
                role="status"
                className="p-3.5 rounded-xl bg-success-container text-on-success-container border border-success text-xs flex items-start gap-2 font-medium"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Pembayaran manual ({method}) untuk pesanan <strong>{order.orderCode}</strong>{' '}
                  berhasil diverifikasi dan masuk ke laporan pendapatan.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 justify-end">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                  <span>Kirim Konfirmasi WA</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-error-container text-on-error-container border border-error text-xs"
                >
                  {error}
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Metode Pembayaran Manual</span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-xs focus:border-ink focus:outline-none"
                >
                  {MANUAL_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">
                  Catatan / Referensi (Opsional)
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Diterima kasir toko / Ref #12345"
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-xs focus:border-ink focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 min-h-[38px] rounded-lg bg-success text-on-success text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Konfirmasi Lunas'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
