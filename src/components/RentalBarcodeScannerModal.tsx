import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  MessageCircle,
  ReceiptText,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';
import {
  DEPOSIT_STATUS_LABELS,
  RENTAL_STATUS_LABELS,
  calculateRentalLateFee,
  extractOrderCodeFromRentalNotes,
  formatRupiah,
  formatWhatsAppLink,
  getLocalTodayIso,
} from '../lib/constants';
import { updateRentalQuickStatusAdmin } from '../lib/storeService';
import type { ClothingRental, RentalStatus, StoreSettings } from '../types';

interface RentalBarcodeScannerModalProps {
  rentals: ClothingRental[];
  settings: StoreSettings;
  onClose: () => void;
  onOpenReceipt: (rental: ClothingRental) => void;
  onRefresh: () => Promise<void>;
}

function normalizeScanCode(raw: string): string {
  return raw.replace(/\*/g, '').trim().toUpperCase();
}

function formatShortIso(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

export function RentalBarcodeScannerModal({
  rentals,
  settings,
  onClose,
  onOpenReceipt,
  onRefresh,
}: RentalBarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [scanError, setScanError] = useState('');
  const [matchedRental, setMatchedRental] = useState<ClothingRental | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const todayStr = useMemo(() => getLocalTodayIso(), []);

  const stopCamera = () => {
    try {
      controlsRef.current?.stop();
    } catch {
      // ignore stop errors on unmounted tracks
    }
    controlsRef.current = null;
    if (videoRef.current?.srcObject instanceof MediaStream) {
      for (const track of videoRef.current.srcObject.getTracks()) {
        track.stop();
      }
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const findRentalByCode = (rawCode: string) => {
    const code = normalizeScanCode(rawCode);
    if (!code) {
      setScanError('Masukkan atau scan kode sewa terlebih dahulu.');
      return;
    }
    setScanError('');
    setActionNotice('');
    const found = rentals.find((r) => {
      const rc = normalizeScanCode(r.rentalCode);
      if (rc === code) return true;
      const linkedOrder = extractOrderCodeFromRentalNotes(r.notes);
      return linkedOrder ? linkedOrder.toUpperCase() === code : false;
    });
    if (!found) {
      setMatchedRental(null);
      setScanError(
        `Kode "${code}" tidak ditemukan di data sewa. Pastikan struk benar atau periksa menu Sewa Baju.`
      );
      return;
    }
    setMatchedRental(found);
    stopCamera();
  };

  const startCamera = async () => {
    setCameraError('');
    setScanError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Kamera tidak tersedia di browser ini. Gunakan scanner USB atau ketik kode sewa secara manual.'
      );
      return;
    }
    setCameraActive(true);
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      // Slight delay ensures <video> element is mounted in the DOM
      await new Promise((resolve) => window.setTimeout(resolve, 40));
      const videoEl = videoRef.current;
      if (!videoEl) {
        setCameraActive(false);
        return;
      }
      const controls = await reader.decodeFromConstraints(
        {
          video: {
            facingMode: { ideal: 'environment' },
          },
          audio: false,
        },
        videoEl,
        (result) => {
          if (result) {
            const text = result.getText();
            if (text) {
              setManualInput(normalizeScanCode(text));
              findRentalByCode(text);
            }
          }
        }
      );
      controlsRef.current = controls;
    } catch {
      stopCamera();
      setCameraError(
        'Tidak dapat mengakses kamera. Izinkan akses kamera di browser atau gunakan input manual/scanner USB.'
      );
    }
  };

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      stopCamera();
    };
  }, []);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    findRentalByCode(manualInput);
  };

  const handleResetScan = () => {
    setMatchedRental(null);
    setScanError('');
    setActionNotice('');
    setManualInput('');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const handleProcessReturn = async () => {
    if (!matchedRental) return;
    setBusy(true);
    setScanError('');
    setActionNotice('');
    try {
      const fee = calculateRentalLateFee(matchedRental, settings, todayStr);
      const patch = {
        status: 'returned' as RentalStatus,
        actualReturnDate: todayStr,
        lateDays: fee.chargeableDays,
        lateFeeAmount: fee.effectiveFee,
        lateFeeRateApplied: fee.ratePerDay,
      };
      await updateRentalQuickStatusAdmin(matchedRental, patch);
      setMatchedRental({ ...matchedRental, ...patch });
      setActionNotice(
        fee.effectiveFee > 0
          ? `Pengembalian berhasil disimpan. Denda ${formatRupiah(fee.effectiveFee)} dikunci.`
          : 'Pengembalian tepat waktu berhasil dicatat.'
      );
      await onRefresh();
    } catch {
      setScanError('Gagal memproses pengembalian. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePaid = async () => {
    if (!matchedRental) return;
    setBusy(true);
    setScanError('');
    setActionNotice('');
    try {
      const nextPaid = !matchedRental.lateFeePaid;
      await updateRentalQuickStatusAdmin(matchedRental, { lateFeePaid: nextPaid });
      setMatchedRental({ ...matchedRental, lateFeePaid: nextPaid });
      setActionNotice(
        nextPaid
          ? 'Status denda diperbarui menjadi LUNAS.'
          : 'Status denda diperbarui menjadi BELUM LUNAS.'
      );
      await onRefresh();
    } catch {
      setScanError('Gagal memperbarui status pembayaran denda.');
    } finally {
      setBusy(false);
    }
  };

  const fee = matchedRental
    ? calculateRentalLateFee(matchedRental, settings, matchedRental.status === 'returned' ? undefined : todayStr)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-barcode-title"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div
        className="w-full max-w-xl bg-surface rounded-2xl border border-outline shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-5 py-3.5 border-b border-outline bg-surface-muted flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-on-surface">
            <ScanBarcode className="w-4 h-4 text-brand-orange shrink-0" aria-hidden="true" />
            <h2 id="scan-barcode-title">Scan Barcode Struk Pengembalian</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Tutup scanner"
            className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="overflow-y-auto p-5 flex flex-col gap-4">
          {!matchedRental ? (
            <>
              {/* Camera Scanner Box */}
              <div className="rounded-xl border border-outline bg-surface-muted p-4 flex flex-col items-center gap-3">
                {cameraActive ? (
                  <div className="relative w-full aspect-[4/3] max-h-[260px] rounded-lg overflow-hidden bg-black">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 h-24 rounded-lg border-2 border-brand-orange shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]"
                    />
                    <p className="absolute bottom-2 inset-x-0 text-center text-[11px] font-medium text-white drop-shadow">
                      Arahkan kamera ke barcode CODE128 pada struk
                    </p>
                  </div>
                ) : (
                  <div className="py-5 flex flex-col items-center text-center gap-2">
                    <span className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center">
                      <Camera className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <p className="text-xs font-semibold text-on-surface">
                      Gunakan kamera HP/laptop untuk scan barcode struk
                    </p>
                    <p className="text-[11px] text-on-surface-muted max-w-xs">
                      Mendukung juga barcode scanner USB atau ketik manual kode sewa (contoh: SW-XXXXXX).
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                    >
                      <CameraOff className="w-4 h-4 text-error" aria-hidden="true" />
                      <span>Matikan Kamera</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
                    >
                      <Camera className="w-4 h-4" aria-hidden="true" />
                      <span>Aktifkan Kamera</span>
                    </button>
                  )}
                </div>

                {cameraError && (
                  <p role="alert" className="text-xs text-error text-center">
                    {cameraError}
                  </p>
                )}
              </div>

              {/* Manual / USB Barcode Gun Input */}
              <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Ketik atau scan kode struk (contoh: SW-ABC123)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs uppercase focus:border-ink focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 min-h-[42px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  Cari Data Sewa
                </button>
              </form>

              {scanError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-error-container text-on-error-container border border-error text-xs"
                >
                  {scanError}
                </div>
              )}
            </>
          ) : (
            /* Detailed Customer & Rental Match View */
            <div className="flex flex-col gap-4">
              {actionNotice && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-success-container text-on-success-container border border-success text-xs flex items-center gap-2 font-medium"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{actionNotice}</span>
                </div>
              )}
              {scanError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-error-container text-on-error-container border border-error text-xs"
                >
                  {scanError}
                </div>
              )}

              <div className="rounded-xl border border-outline bg-surface-muted p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-outline">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-primary">
                      {matchedRental.rentalCode}
                    </p>
                    <h3 className="text-base font-bold text-on-surface mt-0.5">
                      {matchedRental.customerName}
                    </h3>
                    <p className="font-mono text-xs text-on-surface-muted">
                      {matchedRental.customerPhone}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-md shrink-0 ${
                      matchedRental.status === 'returned'
                        ? 'bg-success-container text-on-success-container'
                        : fee?.isLate
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-primary-container text-on-primary-container'
                    }`}
                  >
                    {RENTAL_STATUS_LABELS[matchedRental.status]}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-on-surface-muted">Baju / Kostum</p>
                    <p className="font-semibold text-on-surface mt-0.5">
                      {matchedRental.productName}
                    </p>
                    <p className="text-[11px] text-on-surface-muted">
                      Ukuran {matchedRental.size} · {matchedRental.quantity} set
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-on-surface-muted">Jadwal Sewa</p>
                    <p className="font-medium text-on-surface mt-0.5">
                      {formatShortIso(matchedRental.startDate)} –{' '}
                      {formatShortIso(matchedRental.endDate)}
                    </p>
                    {matchedRental.actualReturnDate && (
                      <p className="text-[11px] text-success font-medium">
                        Kembali: {formatShortIso(matchedRental.actualReturnDate)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-outline text-xs">
                  <div>
                    <p className="text-on-surface-muted">Biaya Sewa</p>
                    <p className="font-mono font-bold text-on-surface tabular-nums">
                      {formatRupiah(matchedRental.rentalPrice)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-on-surface-muted">
                      Deposit ({DEPOSIT_STATUS_LABELS[matchedRental.depositStatus]})
                    </p>
                    <p className="font-mono font-bold text-on-surface tabular-nums">
                      {formatRupiah(matchedRental.depositAmount)}
                    </p>
                  </div>
                </div>

                {fee && (
                  <div
                    className={`rounded-lg border p-3 text-xs flex flex-col gap-1 ${
                      fee.effectiveFee > 0 && !fee.lateFeePaid
                        ? 'bg-error-container text-on-error-container border-error'
                        : 'bg-surface text-on-surface border-outline'
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span>Keterlambatan</span>
                      <span className="font-semibold">
                        {fee.overdueDays > 0
                          ? `${fee.overdueDays} hr (kena denda ${fee.chargeableDays} hr)`
                          : 'Tepat waktu'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Denda Keterlambatan</span>
                      <span className="font-mono font-bold tabular-nums">
                        {formatRupiah(fee.effectiveFee)}
                      </span>
                    </div>
                    {fee.amountDueFromCustomer > 0 ? (
                      <div className="flex justify-between gap-2 pt-1 border-t border-current/20 font-bold">
                        <span>Kurang Bayar (setelah deposit)</span>
                        <span className="font-mono tabular-nums">
                          {formatRupiah(fee.amountDueFromCustomer)}
                        </span>
                      </div>
                    ) : fee.refundToCustomer > 0 ? (
                      <div className="flex justify-between gap-2 pt-1 border-t border-current/20 font-bold">
                        <span>Sisa Deposit Dikembalikan</span>
                        <span className="font-mono tabular-nums text-success">
                          {formatRupiah(fee.refundToCustomer)}
                        </span>
                      </div>
                    ) : null}
                  </div>
                )}

                {matchedRental.notes && (
                  <p className="text-xs text-on-surface-muted bg-surface rounded-lg border border-outline px-3 py-2">
                    <strong className="text-on-surface">Catatan:</strong> {matchedRental.notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={handleResetScan}
                  className="px-3.5 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer mr-auto"
                >
                  Scan Lagi
                </button>
                <a
                  href={formatWhatsAppLink(
                    matchedRental.customerPhone,
                    `Halo Kak ${matchedRental.customerName}, info sewa ${matchedRental.productName} (${matchedRental.rentalCode}). Terima kasih!`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                  <span>WA</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onOpenReceipt(matchedRental);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  <ReceiptText className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                  <span>Struk Thermal</span>
                </button>
                {matchedRental.status !== 'returned' && matchedRental.status !== 'cancelled' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleProcessReturn()}
                    className="px-4 min-h-[38px] rounded-lg bg-success text-on-success text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Memproses...' : 'Proses Pengembalian'}
                  </button>
                )}
                {matchedRental.status === 'returned' && (fee?.effectiveFee ?? 0) > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleTogglePaid()}
                    className="px-4 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
                  >
                    {matchedRental.lateFeePaid ? 'Tandai Belum Lunas' : 'Tandai Denda Lunas'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
