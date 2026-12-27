import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Copy,
  MessageCircle,
  Printer,
  ReceiptText,
  X,
} from 'lucide-react';
import {
  DEPOSIT_STATUS_LABELS,
  RENTAL_STATUS_LABELS,
  calculateRentalLateFee,
  diffCalendarDays,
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

type ThermalWidth = '58' | '80';

function formatReceiptDate(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '-';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatPrintTimestamp(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function formatRpPlain(amount: number): string {
  const safe = Math.round(Number(amount) || 0);
  return `Rp${Math.abs(safe).toLocaleString('id-ID')}`;
}

const THERMAL_WIDTH_KEY = 'bizprint_thermal_width';

function loadSavedThermalWidth(): ThermalWidth {
  try {
    return localStorage.getItem(THERMAL_WIDTH_KEY) === '58' ? '58' : '80';
  } catch {
    return '80';
  }
}

function padCenter(text: string, width: number): string {
  const clean = text.trim().slice(0, width);
  const left = Math.max(0, Math.floor((width - clean.length) / 2));
  return ' '.repeat(left) + clean;
}

function padRow(left: string, right: string, width: number): string {
  const r = right.trim();
  const maxLeft = Math.max(4, width - r.length - 1);
  const l = left.trim().slice(0, maxLeft);
  const spaces = Math.max(1, width - l.length - r.length);
  return `${l}${' '.repeat(spaces)}${r}`;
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
  const [copiedText, setCopiedText] = useState(false);
  const [paperWidth, setPaperWidth] = useState<ThermalWidth>(loadSavedThermalWidth);
  const [printedAt] = useState(() => new Date());
  const barcodeRef = useRef<SVGSVGElement | null>(null);

  const fee = calculateRentalLateFee(rental, settings);
  const hasBank = Boolean(settings.bankName || settings.bankAccountNumber);
  const plannedDays = Math.max(1, diffCalendarDays(rental.startDate, rental.endDate) + 1);
  const unitPricePerSet = Math.round((Number(rental.rentalPrice) || 0) / Math.max(1, rental.quantity));
  const grandTotal = (Number(rental.rentalPrice) || 0) + fee.effectiveFee;
  const isNarrow = paperWidth === '58';
  const charCols = isNarrow ? 32 : 42;

  const handleSelectWidth = (next: ThermalWidth) => {
    setPaperWidth(next);
    try {
      localStorage.setItem(THERMAL_WIDTH_KEY, next);
    } catch {
      // ignore storage quota errors
    }
  };

  useEffect(() => {
    let active = true;
    const svg = barcodeRef.current;
    if (!svg || !rental.rentalCode) return;
    void import('jsbarcode')
      .then((mod) => {
        if (!active || !barcodeRef.current) return;
        const JsBarcode = mod.default;
        JsBarcode(barcodeRef.current, rental.rentalCode, {
          format: 'CODE128',
          displayValue: false,
          height: isNarrow ? 36 : 46,
          width: isNarrow ? 1.25 : 1.75,
          margin: isNarrow ? 2 : 4,
          background: '#ffffff',
          lineColor: '#000000',
        });
      })
      .catch(() => {
        // Fallback safely if barcode module fails or code has unsupported chars
      });
    return () => {
      active = false;
    };
  }, [rental.rentalCode, isNarrow]);

  useEffect(() => {
    const cleanup = () => {
      document.body.classList.remove('printing-thermal-receipt');
      const existingStyle = document.getElementById('thermal-page-size-style');
      existingStyle?.remove();
    };
    window.addEventListener('afterprint', cleanup);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      cleanup();
    };
  }, []);

  const handlePrint = () => {
    const prevStyle = document.getElementById('thermal-page-size-style');
    prevStyle?.remove();
    const pageStyle = document.createElement('style');
    pageStyle.id = 'thermal-page-size-style';
    // Exact Bluetooth POS roll width with zero browser margins
    pageStyle.textContent = `@media print { @page { size: ${paperWidth}mm auto; margin: 0mm; } }`;
    document.head.appendChild(pageStyle);
    document.body.classList.add('printing-thermal-receipt');
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(rental.rentalCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  const buildThermalPlainText = (): string => {
    const rule = '-'.repeat(charCols);
    const dbl = '='.repeat(charCols);
    const lines: string[] = [
      padCenter(settings.storeName.toUpperCase(), charCols),
      ...(settings.address ? [padCenter(settings.address, charCols)] : []),
      ...(settings.whatsapp ? [padCenter(`WA: ${settings.whatsapp}`, charCols)] : []),
      rule,
      padCenter('STRUK TAGIHAN SEWA & DENDA', charCols),
      padCenter(`NO: ${rental.rentalCode}`, charCols),
      rule,
      padRow('TGL CETAK', formatPrintTimestamp(printedAt), charCols),
      padRow('PENYEWA', rental.customerName, charCols),
      padRow('NO. WA', rental.customerPhone, charCols),
      padRow('STATUS', RENTAL_STATUS_LABELS[rental.status].toUpperCase(), charCols),
      padRow('AMBIL', formatReceiptDate(rental.startDate), charCols),
      padRow('J. TEMPO', formatReceiptDate(rental.endDate), charCols),
      padRow(
        rental.status === 'returned' && rental.actualReturnDate ? 'KEMBALI' : 'TGL HITUNG',
        formatReceiptDate(fee.referenceDate),
        charCols
      ),
      padRow('DURASI', `${plannedDays} HARI`, charCols),
      rule,
      rental.productName.toUpperCase().slice(0, charCols),
      padRow(
        `${rental.quantity}x${rental.size} @${formatRpPlain(unitPricePerSet)}`,
        formatRpPlain(rental.rentalPrice),
        charCols
      ),
      rule,
      padCenter('RINCIAN DENDA', charCols),
      ...(fee.effectiveFee > 0 || fee.overdueDays > 0
        ? [
            padRow('TERLAMBAT', `${fee.overdueDays} HARI`, charCols),
            padRow('TOLERANSI', `-${fee.graceDays} HARI`, charCols),
            padRow('KENA DENDA', `${fee.chargeableDays} HARI`, charCols),
            padRow('TARIF/HR/SET', formatRpPlain(fee.ratePerDay), charCols),
            padRow(
              `${fee.chargeableDays}hr x ${fee.quantity}set`,
              formatRpPlain(fee.calculatedFee),
              charCols
            ),
            ...(fee.isCustomFee
              ? [padRow('PENYESUAIAN', formatRpPlain(fee.effectiveFee), charCols)]
              : []),
            padRow('TOTAL DENDA', formatRpPlain(fee.effectiveFee), charCols),
          ]
        : [padRow('TEPAT WAKTU', 'Rp0', charCols)]),
      dbl,
      padRow('TOTAL SEWA', formatRpPlain(rental.rentalPrice), charCols),
      padRow('TOTAL DENDA', formatRpPlain(fee.effectiveFee), charCols),
      padRow('TOTAL TAGIHAN', formatRpPlain(grandTotal), charCols),
      rule,
      padRow(
        `DEPOSIT (${DEPOSIT_STATUS_LABELS[rental.depositStatus].toUpperCase()})`,
        formatRpPlain(rental.depositAmount),
        charCols
      ),
      ...(fee.depositApplied > 0
        ? [padRow('POTONG DENDA', `-${formatRpPlain(fee.depositApplied)}`, charCols)]
        : []),
      fee.amountDueFromCustomer > 0
        ? padRow('KURANG BAYAR', formatRpPlain(fee.amountDueFromCustomer), charCols)
        : fee.refundToCustomer > 0
        ? padRow('KEMBALI DEP', formatRpPlain(fee.refundToCustomer), charCols)
        : padRow('SISA TAGIHAN', 'Rp0', charCols),
      padRow(
        'STATUS DENDA',
        fee.effectiveFee > 0 ? (fee.lateFeePaid ? '[LUNAS]' : '[BELUM LUNAS]') : '[NIHIL]',
        charCols
      ),
      ...(fee.amountDueFromCustomer > 0 && hasBank
        ? [
            rule,
            padCenter('TRANSFER PEMBAYARAN DENDA', charCols),
            padCenter(`${settings.bankName || 'BANK'} ${settings.bankAccountNumber || ''}`, charCols),
            ...(settings.bankAccountHolder
              ? [padCenter(`A/N ${settings.bankAccountHolder.toUpperCase()}`, charCols)]
              : []),
          ]
        : []),
      ...(rental.notes ? [rule, `CATATAN: ${rental.notes}`] : []),
      rule,
      padCenter(`*${rental.rentalCode}*`, charCols),
      padCenter('Simpan struk sebagai bukti sah', charCols),
      padCenter('TERIMA KASIH & SAMPAI JUMPA!', charCols),
      '',
      '',
    ];
    return lines.join('\n');
  };

  const handleCopyPlainText = async () => {
    try {
      await navigator.clipboard.writeText(buildThermalPlainText());
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  const sep = '--------------------------------';
  const waLines = [
    `*${settings.storeName.toUpperCase()}*`,
    ...(settings.address ? [settings.address] : []),
    ...(settings.whatsapp ? [`WA: ${settings.whatsapp}`] : []),
    sep,
    '*STRUK TAGIHAN SEWA & DENDA*',
    `No. Struk : ${rental.rentalCode}`,
    `Tgl Cetak : ${formatPrintTimestamp(printedAt)}`,
    `Penyewa   : ${rental.customerName}`,
    `No. WA    : ${rental.customerPhone}`,
    `Status    : ${RENTAL_STATUS_LABELS[rental.status].toUpperCase()}`,
    `Ambil     : ${formatReceiptDate(rental.startDate)}`,
    `J. Tempo  : ${formatReceiptDate(rental.endDate)}`,
    `Kembali   : ${formatReceiptDate(fee.referenceDate)}${
      rental.status === 'returned' && rental.actualReturnDate ? '' : ' (Perhitungan)'
    }`,
    sep,
    '*RINCIAN SEWA*',
    `${rental.productName.toUpperCase()}`,
    `${rental.quantity} set x Uk.${rental.size} @ ${formatRupiah(unitPricePerSet)}`,
    `Durasi    : ${plannedDays} hari`,
    `Biaya Sewa: ${formatRupiah(rental.rentalPrice)}`,
    sep,
    '*RINCIAN DENDA KETERLAMBATAN*',
    ...(fee.effectiveFee > 0 || fee.overdueDays > 0
      ? [
          `Total Telat     : ${fee.overdueDays} hari`,
          `Toleransi Toko  : -${fee.graceDays} hari`,
          `Hari Kena Denda : ${fee.chargeableDays} hari`,
          `Tarif /Hr /Set  : ${formatRupiah(fee.ratePerDay)}`,
          `Hitung          : ${fee.chargeableDays} hr x ${fee.quantity} set x ${formatRupiah(fee.ratePerDay)}`,
          `Denda Hitung    : ${formatRupiah(fee.calculatedFee)}`,
          ...(fee.isCustomFee
            ? [`Penyesuaian Adm : ${formatRupiah(fee.effectiveFee)}`]
            : []),
          `Total Denda     : ${formatRupiah(fee.effectiveFee)}`,
        ]
      : ['Status          : Tepat waktu (0 hari)', 'Total Denda     : Rp 0']),
    sep,
    '*RINGKASAN PEMBAYARAN*',
    `Total Sewa      : ${formatRupiah(rental.rentalPrice)}`,
    `Total Denda     : ${formatRupiah(fee.effectiveFee)}`,
    `*TOTAL TAGIHAN  : ${formatRupiah(grandTotal)}*`,
    `Deposit (${DEPOSIT_STATUS_LABELS[rental.depositStatus]}): ${formatRupiah(rental.depositAmount)}`,
    ...(fee.depositApplied > 0 ? [`Potong Deposit  : -${formatRupiah(fee.depositApplied)}`] : []),
    ...(fee.amountDueFromCustomer > 0
      ? [`*KURANG BAYAR DENDA: ${formatRupiah(fee.amountDueFromCustomer)}*`]
      : fee.refundToCustomer > 0
      ? [`*KEMBALI DEPOSIT: ${formatRupiah(fee.refundToCustomer)}*`]
      : ['*SISA TAGIHAN DENDA: Rp 0*']),
    `Status Denda    : ${
      fee.effectiveFee > 0 ? (fee.lateFeePaid ? 'LUNAS' : 'BELUM LUNAS') : 'NIHIL'
    }`,
    ...(fee.amountDueFromCustomer > 0 && hasBank
      ? [
          sep,
          'TRANSFER PEMBAYARAN DENDA:',
          `${settings.bankName || 'Transfer Bank'} ${settings.bankAccountNumber || ''}`,
          ...(settings.bankAccountHolder ? [`a/n ${settings.bankAccountHolder}`] : []),
        ]
      : []),
    ...(rental.notes ? [sep, `Catatan: ${rental.notes}`] : []),
    sep,
    'Simpan struk ini sebagai bukti sah.',
    `Terima kasih, ${settings.storeName}!`,
  ];

  const waHref = formatWhatsAppLink(rental.customerPhone, waLines.join('\n'));

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/65 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto print:static print:bg-transparent print:p-0 print:block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rental-receipt-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-surface rounded-2xl border border-outline shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col print:max-h-none print:shadow-none print:border-0 print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar with 58mm / 80mm Paper Toggle (Hidden on Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-3 border-b border-outline bg-surface-muted print:hidden">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-on-surface">
            <ReceiptText className="w-4 h-4 text-brand-orange shrink-0" aria-hidden="true" />
            <h2 id="rental-receipt-title">Struk Thermal Sewa &amp; Denda</h2>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Lebar kertas thermal"
              className="inline-flex items-center rounded-lg border border-outline-strong bg-surface p-0.5 text-[11px] font-semibold"
            >
              <button
                type="button"
                onClick={() => handleSelectWidth('58')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  paperWidth === '58'
                    ? 'bg-ink text-on-ink'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => handleSelectWidth('80')}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  paperWidth === '80'
                    ? 'bg-ink text-on-ink'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                80mm
              </button>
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
        </div>

        {/* Printer Calibration Hint (Hidden on Print) */}
        <div className="px-4 py-1.5 bg-surface border-b border-outline flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-muted print:hidden">
          <span>
            Kertas <strong className="font-mono text-on-surface">{paperWidth}mm</strong> · Area cetak efektif{' '}
            <strong className="font-mono text-on-surface">{isNarrow ? '48mm' : '72mm'}</strong> ·{' '}
            <strong className="font-mono text-on-surface">{charCols} kolom</strong>
          </span>
          <span>Margin otomatis 0mm · Hitam pekat POS</span>
        </div>

        {/* Receipt Roll Preview Area */}
        <div className="overflow-y-auto bg-secondary/90 px-3 py-5 sm:py-6 flex justify-center print:bg-white print:p-0 print:overflow-visible">
          <div
            id="thermal-receipt-print-area"
            data-thermal-width={paperWidth}
            className="shrink-0 transition-all duration-200 drop-shadow-md print:drop-shadow-none"
          >
            <div className="thermal-paper-serrated-top" aria-hidden="true" />

            <article
              className={`thermal-paper flex flex-col gap-2 tabular-nums ${
                isNarrow ? 'thermal-paper-58' : 'thermal-paper-80'
              }`}
            >
              {/* Store Header (Centered Supermarket Style) */}
              <header className="text-center flex flex-col items-center gap-0.5 pb-2 border-b border-dashed border-neutral-500">
                {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) && (
                  <img
                    src={settings.logoUrl.trim()}
                    alt={settings.storeName}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 object-contain grayscale contrast-125 mb-1"
                  />
                )}
                <p className={`font-bold tracking-wide uppercase ${isNarrow ? 'text-xs' : 'text-sm'}`}>
                  {settings.storeName}
                </p>
                {settings.address && (
                  <p className="text-neutral-700 max-w-[95%] leading-tight">{settings.address}</p>
                )}
                {settings.whatsapp && (
                  <p className="text-neutral-700">TELP/WA: {settings.whatsapp}</p>
                )}
                {settings.email && (
                  <p className="text-neutral-700 truncate max-w-full">{settings.email}</p>
                )}
              </header>

              {/* Document Title */}
              <div className="text-center py-0.5 border-b border-dashed border-neutral-500 pb-2">
                <p className="font-bold uppercase tracking-wider">
                  STRUK TAGIHAN SEWA &amp; DENDA
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="mt-0.5 inline-flex items-center justify-center gap-1 font-bold text-xs tracking-widest cursor-pointer print:cursor-default"
                  title="Salin nomor struk"
                >
                  <span>NO: {rental.rentalCode}</span>
                  {copiedCode ? (
                    <Check className="w-3 h-3 text-emerald-700 print:hidden" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3 h-3 text-neutral-500 print:hidden" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Transaction Metadata */}
              <section className="flex flex-col gap-0.5 pb-2 border-b border-dashed border-neutral-500">
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">TGL CETAK</span>
                  <span className="text-right">{formatPrintTimestamp(printedAt)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">PENYEWA</span>
                  <span className="text-right font-semibold truncate">{rental.customerName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">NO. WA</span>
                  <span className="text-right">{rental.customerPhone}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">STATUS</span>
                  <span className="text-right font-semibold uppercase">
                    {RENTAL_STATUS_LABELS[rental.status]}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1 mt-0.5 border-t border-dotted border-neutral-300">
                  <span className="text-neutral-600">TGL AMBIL</span>
                  <span>{formatReceiptDate(rental.startDate)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">JATUH TEMPO</span>
                  <span className="font-semibold">{formatReceiptDate(rental.endDate)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">
                    {rental.status === 'returned' && rental.actualReturnDate
                      ? 'TGL KEMBALI'
                      : 'TGL HITUNG'}
                  </span>
                  <span className="font-semibold">{formatReceiptDate(fee.referenceDate)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">DURASI SEWA</span>
                  <span>{plannedDays} HARI</span>
                </div>
              </section>

              {/* Itemized Rental Charge */}
              <section className="flex flex-col gap-1 pb-2 border-b border-dashed border-neutral-500">
                <div className="flex justify-between font-bold text-neutral-700 border-b border-dotted border-neutral-300 pb-0.5">
                  <span>ITEM / DESKRIPSI</span>
                  <span>SUBTOTAL</span>
                </div>

                <div className="pt-0.5">
                  <p className="font-bold uppercase break-words">{rental.productName}</p>
                  <div className="flex justify-between gap-2 text-neutral-700">
                    <span>
                      {rental.quantity} SET x Uk.{rental.size} @{formatRpPlain(unitPricePerSet)}
                    </span>
                    <span className="font-semibold text-black shrink-0">
                      {formatRpPlain(rental.rentalPrice)}
                    </span>
                  </div>
                </div>
              </section>

              {/* Detailed Late Fee Section */}
              <section className="flex flex-col gap-0.5 pb-2 border-b border-dashed border-neutral-500">
                <p className="font-bold uppercase text-center pb-0.5">
                  -- RINCIAN DENDA KETERLAMBATAN --
                </p>

                {fee.effectiveFee > 0 || fee.overdueDays > 0 ? (
                  <>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600">TOTAL TERLAMBAT</span>
                      <span>{fee.overdueDays} HARI</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600">MASA TOLERANSI</span>
                      <span>-{fee.graceDays} HARI</span>
                    </div>
                    <div className="flex justify-between gap-2 font-semibold">
                      <span>HARI KENA DENDA</span>
                      <span>{fee.chargeableDays} HARI</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600">TARIF /HR /SET</span>
                      <span>{formatRpPlain(fee.ratePerDay)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600">QTY DISEWA</span>
                      <span>{fee.quantity} SET</span>
                    </div>
                    <div className="flex justify-between gap-2 pt-1 mt-0.5 border-t border-dotted border-neutral-300">
                      <span className="text-neutral-700">
                        {fee.chargeableDays}hr x {fee.quantity}set x {formatRpPlain(fee.ratePerDay)}
                      </span>
                      <span className="shrink-0">{formatRpPlain(fee.calculatedFee)}</span>
                    </div>
                    {fee.isCustomFee && (
                      <div className="flex justify-between gap-2 font-semibold">
                        <span>PENYESUAIAN ADM</span>
                        <span className="shrink-0">{formatRpPlain(fee.effectiveFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2 font-bold pt-0.5">
                      <span>SUBTOTAL DENDA</span>
                      <span className="shrink-0">{formatRpPlain(fee.effectiveFee)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-700">TEPAT WAKTU (0 HARI)</span>
                    <span className="font-semibold">Rp0</span>
                  </div>
                )}
              </section>

              {/* Totals & Deposit Reconciliation */}
              <section className="flex flex-col gap-0.5 pb-2 border-b border-dashed border-neutral-500">
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">TOTAL ITEM</span>
                  <span>{rental.quantity} SET</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">BIAYA SEWA</span>
                  <span>{formatRpPlain(rental.rentalPrice)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">TOTAL DENDA</span>
                  <span>{formatRpPlain(fee.effectiveFee)}</span>
                </div>

                <div className="flex justify-between gap-2 font-bold text-xs py-1.5 my-1 border-y-2 border-dashed border-black">
                  <span>TOTAL TAGIHAN</span>
                  <span>{formatRpPlain(grandTotal)}</span>
                </div>

                <div className="flex justify-between gap-2">
                  <span className="text-neutral-600">
                    DEPOSIT ({DEPOSIT_STATUS_LABELS[rental.depositStatus].toUpperCase()})
                  </span>
                  <span>{formatRpPlain(rental.depositAmount)}</span>
                </div>

                {fee.depositApplied > 0 && (
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-600">POTONGAN DENDA</span>
                    <span>-{formatRpPlain(fee.depositApplied)}</span>
                  </div>
                )}

                <div className="flex justify-between gap-2 font-bold text-xs pt-1.5 mt-1 border-t border-dashed border-neutral-500">
                  {fee.amountDueFromCustomer > 0 ? (
                    <>
                      <span>KURANG BAYAR</span>
                      <span>{formatRpPlain(fee.amountDueFromCustomer)}</span>
                    </>
                  ) : fee.refundToCustomer > 0 ? (
                    <>
                      <span>KEMBALI DEPOSIT</span>
                      <span>{formatRpPlain(fee.refundToCustomer)}</span>
                    </>
                  ) : (
                    <>
                      <span>SISA TAGIHAN</span>
                      <span>Rp0</span>
                    </>
                  )}
                </div>

                <div className="flex justify-between gap-2 pt-1">
                  <span className="text-neutral-600">STATUS DENDA</span>
                  <span className="font-bold uppercase">
                    {fee.effectiveFee > 0
                      ? fee.lateFeePaid
                        ? '[ LUNAS ]'
                        : '[ BELUM LUNAS ]'
                      : '[ NIHIL ]'}
                  </span>
                </div>
              </section>

              {/* Transfer Destination (if customer owes balance) */}
              {fee.amountDueFromCustomer > 0 && hasBank && (
                <section className="text-center pb-2 border-b border-dashed border-neutral-500 leading-tight">
                  <p className="font-bold uppercase">TRANSFER PEMBAYARAN DENDA:</p>
                  <p className="mt-0.5 font-semibold">
                    {settings.bankName || 'BANK'} {settings.bankAccountNumber}
                  </p>
                  {settings.bankAccountHolder && (
                    <p className="text-neutral-700">A/N {settings.bankAccountHolder.toUpperCase()}</p>
                  )}
                </section>
              )}

              {/* Notes */}
              {rental.notes && (
                <section className="pb-2 border-b border-dashed border-neutral-500">
                  <p className="font-bold uppercase">CATATAN:</p>
                  <p className="text-neutral-700 break-words">{rental.notes}</p>
                </section>
              )}

              {/* Scannable CODE128 Supermarket Barcode & Closing Footer */}
              <footer className="pt-1 flex flex-col items-center text-center gap-1.5">
                <div className="w-full flex justify-center overflow-hidden bg-white">
                  <svg
                    ref={barcodeRef}
                    role="img"
                    aria-label={`Barcode kode sewa ${rental.rentalCode}`}
                    className={`h-auto ${isNarrow ? 'max-w-[44mm]' : 'max-w-[66mm]'}`}
                  />
                </div>
                <p className="font-bold tracking-[0.16em]">*{rental.rentalCode}*</p>

                <div className="pt-1 text-neutral-700 leading-tight">
                  <p>Simpan struk ini sebagai bukti</p>
                  <p>transaksi &amp; pengembalian yang sah.</p>
                  <p className="font-bold text-black mt-1.5 uppercase">
                    TERIMA KASIH &amp; SAMPAI JUMPA!
                  </p>
                </div>
              </footer>
            </article>

            <div className="thermal-paper-serrated-bottom" aria-hidden="true" />
          </div>
        </div>

        {/* Action Footer (Hidden on Print) */}
        <footer className="px-4 sm:px-5 py-3 border-t border-outline bg-surface-muted flex flex-wrap items-center gap-2 justify-end print:hidden">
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
              className="px-3.5 min-h-[38px] rounded-lg bg-success text-on-success text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              Simpan Kembali &amp; Kunci Denda
            </button>
          )}
          {fee.effectiveFee > 0 && onToggleLateFeePaid && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onToggleLateFeePaid(rental, !fee.lateFeePaid)}
              className="px-3.5 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary disabled:opacity-60 cursor-pointer"
            >
              {fee.lateFeePaid ? 'Tandai Belum Lunas' : 'Tandai Denda Lunas'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyPlainText()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
            title={`Salin teks ${charCols} kolom untuk aplikasi printer Bluetooth (RawBT / Thermal Print)`}
          >
            {copiedText ? (
              <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
            ) : (
              <ClipboardCopy className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            )}
            <span>{copiedText ? 'Tersalin!' : `Salin Teks ${paperWidth}mm`}</span>
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90"
          >
            <MessageCircle className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
            <span>Kirim WA</span>
          </a>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak POS {paperWidth}mm</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
