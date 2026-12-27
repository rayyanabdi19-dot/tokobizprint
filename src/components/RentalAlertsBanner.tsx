import {
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  MessageCircle,
  ReceiptText,
} from 'lucide-react';
import {
  formatRupiah,
  formatWhatsAppLink,
  type RentalAlertEntry,
  type RentalAlertsSummary,
} from '../lib/constants';
import type { ClothingRental } from '../types';

interface RentalAlertsBannerProps {
  alerts: RentalAlertsSummary;
  compact?: boolean;
  onOpenRentals?: () => void;
  onOpenReceipt?: (rental: ClothingRental) => void;
  onFilterOverdue?: () => void;
}

function formatShortIso(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

function buildReminderMessage(entry: RentalAlertEntry): string {
  const { rental, fee, kind, daysUntilDue } = entry;
  if (kind === 'overdue') {
    const overdueDays = Math.abs(daysUntilDue);
    const feeLine =
      fee.effectiveFee > 0
        ? `Estimasi denda keterlambatan: *${formatRupiah(fee.effectiveFee)}* (${fee.chargeableDays} hari kena denda).`
        : `Saat ini masih dalam masa toleransi (${overdueDays} hari lewat jadwal).`;
    return `Halo Kak ${rental.customerName}, pengingat penting untuk sewa *${rental.productName}* (${rental.rentalCode}). Jadwal pengembalian telah lewat *${overdueDays} hari* (${formatShortIso(
      rental.endDate
    )}). ${feeLine} Mohon segera konfirmasi pengembalian ya. Terima kasih!`;
  }
  const whenLabel = kind === 'due_today' ? 'HARI INI' : 'BESOK';
  return `Halo Kak ${rental.customerName}, pengingat ramah bahwa jadwal pengembalian sewa *${rental.productName}* (${rental.rentalCode}) jatuh tempo *${whenLabel}* (${formatShortIso(
    rental.endDate
  )}). Mohon kabari jika ada kendala ya. Terima kasih!`;
}

export function RentalAlertsBanner({
  alerts,
  compact = false,
  onOpenRentals,
  onOpenReceipt,
  onFilterOverdue,
}: RentalAlertsBannerProps) {
  if (alerts.totalAlertCount === 0) return null;

  const overdueShown = compact ? alerts.overdue.slice(0, 3) : alerts.overdue;
  const dueSoonShown = compact ? alerts.dueSoon.slice(0, 3) : alerts.dueSoon;

  return (
    <section
      aria-label="Notifikasi Jadwal & Keterlambatan Sewa"
      className="flex flex-col gap-3"
    >
      {alerts.overdue.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-error bg-error-container text-on-error-container p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-error shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug">
                  {alerts.overdue.length} Sewa Terlambat Dikembalikan
                </p>
                <p className="text-xs opacity-90 mt-0.5">
                  Total estimasi denda berjalan:{' '}
                  <strong className="font-mono tabular-nums">
                    {formatRupiah(alerts.totalEstimatedLateFee)}
                  </strong>
                  . Segera hubungi penyewa atau terbitkan struk tagihan.
                </p>
              </div>
            </div>

            {onFilterOverdue ? (
              <button
                type="button"
                onClick={onFilterOverdue}
                className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg bg-error text-on-error text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Tampilkan Terlambat</span>
              </button>
            ) : (
              onOpenRentals && (
                <button
                  type="button"
                  onClick={onOpenRentals}
                  className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg bg-error text-on-error text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Kelola Sewa</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )
            )}
          </div>

          <ul className="flex flex-col gap-2 pt-2 border-t border-error/25">
            {overdueShown.map((entry) => {
              const lateDays = Math.abs(entry.daysUntilDue);
              return (
                <li
                  key={entry.rental.id}
                  className="rounded-lg bg-surface/85 text-on-surface border border-error/25 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {entry.rental.customerName}{' '}
                      <span className="font-mono text-[11px] font-normal text-on-surface-muted">
                        ({entry.rental.rentalCode})
                      </span>
                    </p>
                    <p className="text-[11px] text-on-surface-muted truncate">
                      {entry.rental.productName} · Tempo {formatShortIso(entry.rental.endDate)} ·{' '}
                      <span className="text-error font-semibold">
                        Telat {lateDays} hr
                      </span>
                      {entry.fee.effectiveFee > 0 && (
                        <>
                          {' '}
                          · Denda{' '}
                          <span className="font-mono font-bold text-error tabular-nums">
                            {formatRupiah(entry.fee.effectiveFee)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenReceipt && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(entry.rental)}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-md border border-outline-strong bg-surface text-[11px] font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                      >
                        <ReceiptText className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                        <span>Struk</span>
                      </button>
                    )}
                    <a
                      href={formatWhatsAppLink(entry.rental.customerPhone, buildReminderMessage(entry))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-md bg-ink text-on-ink text-[11px] font-semibold hover:opacity-90"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                      <span>Ingatkan WA</span>
                    </a>
                  </div>
                </li>
              );
            })}
            {compact && alerts.overdue.length > overdueShown.length && (
              <li className="text-[11px] font-semibold opacity-90">
                +{alerts.overdue.length - overdueShown.length} sewa terlambat lainnya.
              </li>
            )}
          </ul>
        </div>
      )}

      {alerts.dueSoon.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-warning bg-warning-container text-on-warning-container p-4 flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <CalendarClock className="w-5 h-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug">
                  Pengingat Jadwal Pengembalian ({alerts.dueToday.length > 0
                    ? `${alerts.dueToday.length} hari ini`
                    : ''}
                  {alerts.dueToday.length > 0 && alerts.dueTomorrow.length > 0 ? ', ' : ''}
                  {alerts.dueTomorrow.length > 0
                    ? `${alerts.dueTomorrow.length} besok`
                    : ''})
                </p>
                <p className="text-xs opacity-90 mt-0.5">
                  Kirim pengingat WhatsApp ke penyewa agar pengembalian tepat waktu dan terhindar dari denda.
                </p>
              </div>
            </div>

            {onOpenRentals && (
              <button
                type="button"
                onClick={onOpenRentals}
                className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-lg bg-warning text-on-warning text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Buka Jadwal</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <ul className="flex flex-col gap-2 pt-2 border-t border-warning/25">
            {dueSoonShown.map((entry) => (
              <li
                key={entry.rental.id}
                className="rounded-lg bg-surface/85 text-on-surface border border-warning/25 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    {entry.rental.customerName}{' '}
                    <span className="font-mono text-[11px] font-normal text-on-surface-muted">
                      ({entry.rental.rentalCode})
                    </span>
                  </p>
                  <p className="text-[11px] text-on-surface-muted truncate">
                    {entry.rental.productName} ·{' '}
                    <span className="text-warning font-semibold">
                      {entry.kind === 'due_today' ? 'Jatuh tempo HARI INI' : 'Jatuh tempo BESOK'}
                    </span>{' '}
                    ({formatShortIso(entry.rental.endDate)})
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onOpenReceipt && (
                    <button
                      type="button"
                      onClick={() => onOpenReceipt(entry.rental)}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-md border border-outline-strong bg-surface text-[11px] font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                    >
                      <ReceiptText className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                      <span>Struk</span>
                    </button>
                  )}
                  <a
                    href={formatWhatsAppLink(entry.rental.customerPhone, buildReminderMessage(entry))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 min-h-[30px] rounded-md bg-ink text-on-ink text-[11px] font-semibold hover:opacity-90"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                    <span>Ingatkan WA</span>
                  </a>
                </div>
              </li>
            ))}
            {compact && alerts.dueSoon.length > dueSoonShown.length && (
              <li className="text-[11px] font-semibold opacity-90">
                +{alerts.dueSoon.length - dueSoonShown.length} jadwal pengembalian lainnya.
              </li>
            )}
          </ul>
        </div>
      )}
    </section>
  );
}
