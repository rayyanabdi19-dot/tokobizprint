import { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface InstallGuideModalProps {
  open: boolean;
  isIOS: boolean;
  onClose: () => void;
}

function AppInstallIcon({ fallback }: { fallback: 'smartphone' | 'download' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span className="w-10 h-10 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
        {fallback === 'smartphone' ? (
          <Smartphone className="w-5 h-5" aria-hidden="true" />
        ) : (
          <Download className="w-5 h-5" aria-hidden="true" />
        )}
      </span>
    );
  }

  return (
    <img
      src="/pwa-192x192.png"
      alt="Logo BizPrint"
      className="w-10 h-10 rounded-xl object-cover shadow-sm shrink-0"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
    />
  );
}

function InstallGuideModal({ open, isIOS, onClose }: InstallGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="print:hidden fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cara Install Aplikasi BizPrint"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-dock-backdrop"
        aria-hidden="true"
      />
      <div className="relative w-full max-w-sm rounded-2xl bg-surface border border-outline shadow-2xl p-6 space-y-4 animate-dock-sheet">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AppInstallIcon fallback="smartphone" />
            <div>
              <h3 className="text-base font-bold text-on-surface leading-tight">
                {isIOS ? 'Install di iPhone / iPad' : 'Install di Layar Utama'}
              </h3>
              <p className="text-xs text-on-surface-muted mt-0.5">BizPrint App · V1.0</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan install"
            className="p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-secondary cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-3 text-sm text-on-surface-muted leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-surface text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Buka aplikasi ini di <strong>Safari</strong>, lalu ketuk ikon{' '}
                <Share className="inline w-4 h-4 text-ink -mt-0.5" aria-hidden="true" />{' '}
                <strong>Bagikan (Share)</strong> di bilah bawah.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-surface text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Gulir ke bawah lalu pilih{' '}
                <PlusSquare className="inline w-4 h-4 text-ink -mt-0.5" aria-hidden="true" />{' '}
                <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-surface text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Ketuk <strong>Tambah</strong> di pojok kanan atas. Ikon BizPrint siap dibuka seperti aplikasi.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-on-surface-muted leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-surface text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Buka halaman ini di <strong>Chrome</strong> atau browser HP, lalu ketuk ikon{' '}
                <strong>menu titik tiga (⋮)</strong> di pojok kanan atas.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-surface text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Pilih <strong>Install aplikasi</strong> atau{' '}
                <strong>Tambahkan ke layar utama</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-secondary text-on-surface text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Konfirmasi <strong>Install</strong> agar BizPrint muncul di daftar aplikasi HP kamu.
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-xl bg-ink text-on-ink text-sm font-semibold hover:opacity-90 cursor-pointer"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
}

interface PWAInstallButtonProps {
  variant?: 'pill' | 'full';
  showManualFallback?: boolean;
}

export function PWAInstallButton({
  variant = 'pill',
  showManualFallback = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'pill') return null;
    return (
      <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-success-container text-on-success-container text-xs font-semibold">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Aplikasi sudah terinstall di perangkat ini</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && !showManualFallback) {
    return null;
  }

  return (
    <>
      {variant === 'full' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-on-brand-orange text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{isInstallable ? 'Install Aplikasi Sekarang' : 'Cara Install di HP'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Install Aplikasi BizPrint"
          className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-secondary border border-outline text-on-surface text-xs font-semibold hover:bg-outline/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Install</span>
        </button>
      )}
      <InstallGuideModal open={showGuide} isIOS={isIOS} onClose={() => setShowGuide(false)} />
    </>
  );
}

export function InstallAppListRow() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-success-container/60 border border-success/25">
        <span className="w-10 h-10 rounded-full bg-success text-on-success flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-on-success-container">Aplikasi Terinstall</p>
          <p className="text-xs text-on-success-container/80 truncate">
            BizPrint berjalan langsung dari layar utama HP
          </p>
        </div>
      </div>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full text-left flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline hover:border-brand-orange/50 transition-colors active:scale-[0.99] cursor-pointer"
      >
        <AppInstallIcon fallback="download" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-on-surface">Install Aplikasi di HP</p>
          <p className="text-xs text-on-surface-muted truncate">
            {isInstallable
              ? 'Pasang langsung ke layar utama untuk akses cepat'
              : 'Lihat panduan pasang di Android atau iPhone'}
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
      </button>
      <InstallGuideModal open={showGuide} isIOS={isIOS} onClose={() => setShowGuide(false)} />
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="print:hidden sticky top-14 sm:top-16 z-20 bg-warning text-on-warning px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Mode Offline — Menampilkan data terakhir yang tersimpan</span>
    </div>
  );
}
