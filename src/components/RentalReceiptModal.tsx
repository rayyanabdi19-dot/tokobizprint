import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  MessageCircle,
  Printer,
  ReceiptText,
  X,
} from 'lucide-react';
import {
  DEPOSIT_STATUS_LABELS,
  RENTAL_STATUS_LABELS,
  calculateRentalLateFee,
  formatRupiah,
  formatWhatsAppLink,
} from '../lib/constants';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import type { ClothingRental, StoreSettings } from '../types';

interface RentalReceiptModalProps {
  rental: ClothingRental;
  settings: StoreSettings;
  busy?: boolean;
  onClose: () => void;
  onToggleLateFeePaid?: (rental: ClothingRental, nextPaid: boolean) => Promise<void>;
  onMarkReturnedWithFee?: (
    rental: ClothingRental,
    returnDate: string,
    lateDays: number,
    lateFeeAmount: number,
    rateApplied: number
  ) => Promise<void>;
}

function formatIsoDateId(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

export function RentalReceiptModal({
  rental,
  settings,
  busy = false,
  onClose,
  onToggleLateFeePaid,
  onMarkReturnedWithFee,
}: RentalReceiptModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const fee = calculateRentalLateFee(rental, settings);
  const hasBank = Boolean(settings.bankName || settings.bankAccountNumber);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(rental.rentalCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  const waLines = [
    `*STRUK TAGIHAN SEWA — ${settings.storeName}*`,
    `Kode Sewa: ${rental.rentalCode}`,
    `Penyewa: ${rental.customerName}`,
    `Item: ${rental.productName} (Ukuran ${rental.size}, ${rental.quantity} set)`,
    `Periode: ${formatIsoDateId(rental.startDate)} s/d ${formatIsoDateId(rental.endDate)}`,
    `Tanggal Kembali/Hitung: ${formatIsoDateId(fee.referenceDate)}`,
    '',
    `Harga Sewa: ${formatRupiah(rental.rentalPrice)}`,
    ...(fee.effectiveFee > 0 || fee.overdueDays > 0
      ? [
          `Keterlambatan: ${fee.overdueDays} hari (toleransi ${fee.graceDays} hari → kena denda ${fee.chargeableDays} hari)`,
          `Tarif Denda: ${formatRupiah(fee.ratePerDay)} / hari / set`,
          `Total Denda: ${formatRupiah(fee.effectiveFee)}${fee.isCustomFee ? ' (nominal disesuaikan)' : ''}`,
          `Status Denda: ${fee.lateFeePaid ? 'LUNAS' : 'BELUM LUNAS'}`,
        ]
      : ['Keterlambatan: Tepat waktu (Rp 0)']),
    `Deposit: ${formatRupiah(rental.depositAmount)} (${DEPOSIT_STATUS_LABELS[rental.depositStatus]})`,
    ...(fee.depositApplied > 0 ? [`Potongan dari Deposit: -${formatRupiah(fee.depositApplied)}`] : []),
    ...(fee.amountDueFromCustomer > 0
      ? [`*Total Kurang Bayar Denda: ${formatRupiah(fee.amountDueFromCustomer)}*`]
      : fee.refundToCustomer > 0
      ? [`*Sisa Deposit Dikembalikan: ${formatRupiah(fee.refundToCustomer)}*`]
      : ['*Sisa Tagihan Denda: Rp 0*']),
    ...(fee.amountDueFromCustomer > 0 && hasBank
      ? [
          '',
          `Transfer ke: ${settings.bankName || '-'} ${settings.bankAccountNumber || ''}${
            settings.bankAccountHolder ? ` a/n ${settings.bankAccountHolder}` : ''
          }`,
        ]
      : []),
    '',
    'Terima kasih atas kepercayaan Anda.',
  ];

  const waHref = formatWhatsAppLink(rental.customerPhone, waLines.join('\n'));

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto print:static print:bg-transparent print:p-0 print:block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rental-receipt-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface rounded-2xl border border-outline shadow-xl overflow-hidden my-auto max-h-[92vh] flex flex-col print:max-h-none print:shadow-none print:border-0 print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar (Hidden on Print) */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-outline bg-surface-muted print:hidden">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface">
            <ReceiptText className="w-4 h-4 text-brand-orange" aria-hidden="true" />
            <h2 id="rental-receipt-title">Struk Tagihan Sewa &amp; Denda</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div className="overflow-y-auto p-5 sm:p-6 flex flex-col gap-5 print:p-0 print:overflow-visible">
          {/* Store Header */}
          <header className="bg-ink text-on-ink rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:bg-surface print:text-on-surface print:border-b print:border-outline print:rounded-none">
            <div className="flex items-center gap-3 min-w-0">
              {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
                <img
                  src={settings.logoUrl.trim()}
                  alt={settings.storeName}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-lg object-contain bg-surface p-0.5 shrink-0"
                />
              ) : (
                <span className="w-10 h-10 rounded-lg bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-base font-bold tracking-tight truncate">{settings.storeName}</p>
                {settings.address && (
                  <p className="text-[11px] opacity-75 truncate">{settings.address}</p>
                )}
              </div>
            </div>
            <div className="flex flex-col sm:items-end gap-0.5 text-xs">
              <span className="font-semibold opacity-90">STRUK SEWA &amp; DENDA</span>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1.5 font-mono text-lg font-bold tracking-wider cursor-pointer print:cursor-default"
              >
                <span>{rental.rentalCode}</span>
                {copiedCode ? (
                  <Check className="w-4 h-4 text-success print:hidden" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 opacity-70 print:hidden" aria-hidden="true" />
                )}
              </button>
            </div>
          </header>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pb-4 border-b border-dashed border-outline-strong">
            <div>
              <p className="text-on-surface-muted">Penyewa</p>
              <p className="font-semibold text-on-surface mt-0.5">{rental.customerName}</p>
              <p className="font-mono text-[11px] text-on-surface-muted">{rental.customerPhone}</p>
            </div>
            <div>
              <p className="text-on-surface-muted">Jadwal Sewa</p>
              <p className="font-medium text-on-surface mt-0.5">
                {formatIsoDateId(rental.startDate)}
              </p>
              <p className="text-[11px] text-on-surface-muted">
                s/d {formatIsoDateId(rental.endDate)}
              </p>
            </div>
            <div>
              <p className="text-on-surface-muted">
                {rental.status === 'returned' && rental.actualReturnDate
                  ? 'Tgl Kembali Aktual'
                  : 'Tgl Perhitungan'}
              </p>
              <p className="font-medium text-on-surface mt-0.5">
                {formatIsoDateId(fee.referenceDate)}
              </p>
            </div>
            <div>
              <p className="text-on-surface-muted">Status Sewa</p>
              <p className="font-semibold text-on-surface mt-0.5">
                {RENTAL_STATUS_LABELS[rental.status]}
              </p>
              <p className="text-[11px] text-on-surface-muted">
                Deposit: {DEPOSIT_STATUS_LABELS[rental.depositStatus]}
              </p>
            </div>
          </div>

          {/* Item Detail */}
          <div className="rounded-xl border border-outline bg-surface-muted p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-on-surface-muted">Item Disewa</p>
              <p className="text-sm font-bold text-on-surface break-words mt-0.5">
                {rental.productName}
              </p>
              <p className="text-xs text-on-surface-muted mt-0.5">
                Ukuran {rental.size} · {rental.quantity} set
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-on-surface-muted">Biaya Sewa</p>
              <p className="font-mono text-sm font-bold text-on-surface tabular-nums mt-0.5">
                {formatRupiah(rental.rentalPrice)}
              </p>
            </div>
          </div>

          {/* Late Fee Calculation Breakdown */}
          <section className="rounded-xl border border-outline overflow-hidden">
            <div
              className={`px-4 py-2.5 border-b border-outline flex items-center justify-between gap-2 text-xs font-semibold ${
                fee.effectiveFee > 0
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {fee.effectiveFee > 0 ? (
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Rincian Perhitungan Denda Keterlambatan</span>
              </span>
              {fee.effectiveFee > 0 && (
                <span>{fee.lateFeePaid ? 'Denda Lunas' : 'Belum Lunas'}</span>
              )}
            </div>

            <div className="p-4 flex flex-col gap-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-muted">Jatuh tempo pengembalian</span>
                <span className="font-medium text-on-surface">
                  {formatIsoDateId(rental.endDate)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-muted">Tanggal kembali / perhitungan</span>
                <span className="font-medium text-on-surface">
                  {formatIsoDateId(fee.referenceDate)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-muted">Selisih keterlambatan</span>
                <span className={`font-semibold ${fee.overdueDays > 0 ? 'text-error' : 'text-success'}`}>
                  {fee.overdueDays > 0 ? `${fee.overdueDays} hari` : 'Tepat waktu (0 hari)'}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-muted">Masa toleransi toko</span>
                <span className="font-medium text-on-surface">{fee.graceDays} hari</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-muted">Hari dikenakan denda</span>
                <span className="font-semibold text-on-surface">{fee.chargeableDays} hari</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-on-surface-muted">Tarif denda per hari per set</span>
                <span className="font-mono font-medium text-on-surface tabular-nums">
                  {formatRupiah(fee.ratePerDay)}
                </span>
              </div>
              <div className="flex justify-between gap-3 pt-2 mt-1 border-t border-dashed border-outline-strong">
                <span className="text-on-surface-muted">
                  Rumus ({fee.chargeableDays} hr × {fee.quantity} set × {formatRupiah(fee.ratePerDay)})
                </span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {formatRupiah(fee.calculatedFee)}
                </span>
              </div>
              {fee.isCustomFee && (
                <div className="flex justify-between gap-3 text-warning">
                  <span>Penyesuaian nominal manual admin</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatRupiah(fee.effectiveFee)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Financial Summary & Deposit Offset */}
          <section className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3 text-xs">
              <span className="text-on-surface-muted">Total Denda Keterlambatan</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {formatRupiah(fee.effectiveFee)}
              </span>
            </div>
            <div className="flex justify-between gap-3 text-xs">
              <span className="text-on-surface-muted">
                Deposit Tercatat ({DEPOSIT_STATUS_LABELS[rental.depositStatus]})
              </span>
              <span className="font-mono font-medium text-on-surface tabular-nums">
                {formatRupiah(rental.depositAmount)}
              </span>
            </div>
            {fee.depositApplied > 0 && (
              <div className="flex justify-between gap-3 text-xs text-on-surface-muted">
                <span>Potongan Denda dari Deposit</span>
                <span className="font-mono font-semibold text-error tabular-nums">
                  − {formatRupiah(fee.depositApplied)}
                </span>
              </div>
            )}

            <div className="pt-3 mt-1 border-t border-outline-strong flex items-center justify-between gap-3">
              {fee.amountDueFromCustomer > 0 ? (
                <>
                  <span className="font-bold text-on-surface">Total Kurang Bayar Denda</span>
                  <span className="font-mono text-lg font-bold text-error tabular-nums">
                    {formatRupiah(fee.amountDueFromCustomer)}
                  </span>
                </>
              ) : fee.refundToCustomer > 0 ? (
                <>
                  <span className="font-bold text-on-surface">Sisa Deposit Dikembalikan</span>
                  <span className="font-mono text-lg font-bold text-success tabular-nums">
                    {formatRupiah(fee.refundToCustomer)}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-bold text-on-surface">Sisa Tagihan Denda</span>
                  <span className="font-mono text-lg font-bold text-success tabular-nums">
                    Rp 0
                  </span>
                </>
              )}
            </div>

            {fee.amountDueFromCustomer > 0 && hasBank && (
              <div className="mt-2 rounded-lg bg-surface-muted border border-outline p-3 text-xs">
                <p className="text-on-surface-muted">Tujuan Transfer Pembayaran Denda:</p>
                <p className="font-semibold text-on-surface mt-0.5">
                  {settings.bankName || 'Transfer Bank'}{' '}
                  <span className="font-mono">{settings.bankAccountNumber}</span>
                  {settings.bankAccountHolder ? ` a/n ${settings.bankAccountHolder}` : ''}
                </p>
              </div>
            )}
          </section>

          {rental.notes && (
            <p className="text-xs text-on-surface-muted bg-surface-muted border border-outline rounded-lg px-3.5 py-2.5">
              <strong className="text-on-surface">Catatan:</strong> {rental.notes}
            </p>
          )}
        </div>

        {/* Action Footer (Hidden on Print) */}
        <footer className="px-5 py-3.5 border-t border-outline bg-surface-muted flex flex-wrap items-center gap-2 justify-end print:hidden">
          {rental.status === 'picked_up' && onMarkReturnedWithFee && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void onMarkReturnedWithFee(
                  rental,
                  fee.referenceDate,
                  fee.chargeableDays,
                  fee.effectiveFee,
                  fee.ratePerDay
                )
              }
              className="px-4 min-h-[40px] rounded-lg bg-success text-on-success text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              Simpan Kembali &amp; Kunci Denda
            </button>
          )}
          {fee.effectiveFee > 0 && onToggleLateFeePaid && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onToggleLateFeePaid(rental, !fee.lateFeePaid)}
              className="px-4 min-h-[40px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary disabled:opacity-60 cursor-pointer"
            >
              {fee.lateFeePaid ? 'Tandai Belum Lunas' : 'Tandai Denda Lunas'}
            </button>
          )}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90"
          >
            <MessageCircle className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
            <span>Kirim ke WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak / PDF</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
