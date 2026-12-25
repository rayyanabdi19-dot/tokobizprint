import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Layers,
  Lock,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, AUTHORIZED_OWNER_EMAIL, googleProvider } from '../lib/firebase';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import type { AppRoute, StoreSettings } from '../types';

interface AdminLoginPageProps {
  settings: StoreSettings;
  unauthorizedEmail: string | null;
  onAuthSuccess: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function AdminLoginPage({
  settings,
  unauthorizedEmail,
  onAuthSuccess,
  onNavigate,
}: AdminLoginPageProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    setError('');
    setSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        await signOut(auth);
        setError('Email akun Google ini belum terverifikasi. Gunakan akun Google pemilik yang terverifikasi.');
        return;
      }
      if (cred.user.email !== AUTHORIZED_OWNER_EMAIL) {
        setError(
          `Akun ${cred.user.email || 'ini'} tidak memiliki akses pemilik toko ${settings.storeName}.`
        );
        return;
      }
      onAuthSuccess();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setError('Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else if (code === 'auth/network-request-failed') {
        setError('Koneksi internet bermasalah. Periksa jaringan Anda lalu coba masuk kembali.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Domain ini belum terdaftar di Firebase Auth Authorized Domains.');
      } else {
        setError('Gagal masuk dengan Google. Pastikan pop-up diizinkan lalu coba lagi.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError('');
    await signOut(auth);
  };

  const displayError =
    error ||
    (unauthorizedEmail
      ? `Akun ${unauthorizedEmail} tidak memiliki otorisasi admin. Gunakan akun pemilik toko untuk mengelola dashboard.`
      : '');

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-secondary">
      {/* Left Brand Column */}
      <aside className="lg:col-span-5 bg-ink text-on-ink p-6 sm:p-8 lg:p-12 flex flex-col justify-between lg:min-h-screen gap-6">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'store' })}
          className="inline-flex items-center gap-3 text-left w-fit cursor-pointer"
        >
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
          <div>
            <p className="text-base font-bold tracking-tight text-on-ink">{settings.storeName}</p>
            <p className="text-xs text-outline-strong">{settings.tagline}</p>
          </div>
        </button>

        <div className="max-w-md flex flex-col gap-3">
          <p className="text-xs font-semibold text-brand-orange tracking-wide">
            Portal Pemilik Tunggal
          </p>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-on-ink">
            Kelola toko, pesanan, dan link bisnis Anda dalam satu kendali.
          </h1>
          <p className="text-xs sm:text-sm text-outline-strong leading-relaxed">
            Akses dashboard {settings.storeName} dilindungi autentikasi Google khusus pemilik toko dengan aturan keamanan database yang terverifikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-outline-strong">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
            Proteksi Akses Aktif
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
            Verifikasi Google Auth
          </span>
        </div>
      </aside>

      {/* Right Auth Column */}
      <main className="lg:col-span-7 flex items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="w-full max-w-md bg-surface text-on-surface rounded-xl border border-outline p-6 sm:p-8 flex flex-col gap-5 sm:gap-6">
          <header className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'store' })}
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-on-surface-muted hover:text-on-surface mb-3 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kembali ke Toko Publik</span>
            </button>
            <h2 className="text-2xl font-bold text-on-surface">Masuk ke Dashboard</h2>
            <p className="text-sm text-on-surface-muted">
              Masuk menggunakan akun Google pemilik toko {settings.storeName} untuk mengelola katalog, pesanan, dan pengaturan.
            </p>
          </header>

          {displayError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error flex flex-col gap-2 text-sm"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <p>{displayError}</p>
              </div>
              {unauthorizedEmail && (
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="w-fit text-xs font-semibold underline cursor-pointer ml-6"
                >
                  Keluar &amp; ganti akun
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{signingIn ? 'Membuka Google Sign-In...' : 'Masuk dengan Google'}</span>
          </button>

          <footer className="pt-4 border-t border-outline flex items-center justify-between text-xs text-on-surface-muted gap-4">
            <span>Pendaftaran penjual baru dinonaktifkan.</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'store' })}
              className="font-semibold text-on-surface hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Toko
            </button>
          </footer>
        </div>
      </main>
    </div>
  );
}
