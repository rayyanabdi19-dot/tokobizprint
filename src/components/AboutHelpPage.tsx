import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  HelpCircle,
  Info,
  Mail,
  MessageCircle,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { formatWhatsAppLink } from '../lib/constants';
import type { AppRoute, StoreSettings } from '../types';
import { PWAInstallButton } from './PWAInstallWidgets';

interface AboutHelpPageProps {
  settings: StoreSettings;
  onNavigate: (route: AppRoute) => void;
}

const APP_SUPPORT_EMAIL = 'digitalserviceprint.io@gmail.com';
const APP_VERSION = 'V1.0';
const APP_POWERED_BY = 'BizPrint Powered Microdata2r';
const APP_COPYRIGHT = 'Copyright 2026';

const HELP_FAQS = [
  {
    q: 'Bagaimana cara memesan produk atau sewa baju?',
    a: 'Pilih produk di halaman Katalog, tambahkan ke keranjang, lalu lanjutkan ke halaman Checkout. Setelah pesanan dibuat, rincian tagihan dan instruksi pembayaran langsung muncul. Anda juga bisa bertanya atau memesan langsung lewat tombol Chat WA CS.',
  },
  {
    q: 'Bagaimana cara melacak status pesanan saya?',
    a: 'Simpan kode pesanan (format BZ-XXXXXX) yang tampil di struk tagihan, lalu buka menu Status Pesanan untuk melihat progres pengerjaan, verifikasi pembayaran, hingga file hasil pesanan.',
  },
  {
    q: 'Bagaimana cara install BizPrint di HP?',
    a: 'Ketuk tombol "Install Aplikasi Sekarang" di atas pada browser Android/Chrome. Untuk pengguna iPhone atau iPad, buka lewat Safari, ketuk ikon Bagikan (Share), lalu pilih Tambahkan ke Layar Utama.',
  },
  {
    q: 'Ke mana harus menghubungi jika ada kendala aplikasi?',
    a: `Kirim email bantuan ke ${APP_SUPPORT_EMAIL} atau hubungi WhatsApp resmi toko dengan menyertakan kode pesanan bila ada.`,
  },
];

export function AboutHelpPage({ settings, onNavigate }: AboutHelpPageProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const waHref = formatWhatsAppLink(
    settings.whatsapp,
    `Halo ${settings.storeName}, saya butuh bantuan terkait penggunaan aplikasi BizPrint (${APP_VERSION}).`
  );

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(APP_SUPPORT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  return (
    <main className="flex-1 bg-surface md:bg-secondary">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-6">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'store' })}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-on-surface-muted hover:text-on-surface cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Toko</span>
        </button>

        {/* Tentang Aplikasi Card */}
        <section className="bg-surface rounded-2xl border border-outline p-5 sm:p-7 space-y-5">
          <div className="flex items-start gap-4">
            <img
              src="/pwa-192x192.png"
              alt="Logo BizPrint"
              className="w-16 h-16 rounded-2xl border border-outline shadow-sm object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-on-surface">
                  Tentang Aplikasi
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-container text-primary text-xs font-bold font-mono">
                  {APP_VERSION}
                </span>
              </div>
              <p className="text-sm font-semibold text-on-surface mt-1">{APP_POWERED_BY}</p>
              <p className="text-xs text-on-surface-muted mt-0.5">{APP_COPYRIGHT}</p>
            </div>
          </div>

          <p className="text-sm text-on-surface-muted leading-relaxed">
            BizPrint membantu pelanggan menjelajahi katalog produk fisik, produk digital, layanan
            jasa, dan sewa baju dalam satu tempat. Tersedia checkout dengan struk tagihan lengkap,
            pelacakan status pesanan, serta layanan CS 24 jam.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-surface-muted border border-outline p-3.5 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-on-surface">Versi Aplikasi</p>
                <p className="text-on-surface-muted font-mono mt-0.5">{APP_VERSION}</p>
              </div>
            </div>
            <div className="rounded-xl bg-surface-muted border border-outline p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-on-surface">Pengembang</p>
                <p className="text-on-surface-muted mt-0.5">Microdata2r</p>
              </div>
            </div>
            <div className="rounded-xl bg-surface-muted border border-outline p-3.5 flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-on-surface">Mode Aplikasi HP</p>
                <p className="text-on-surface-muted mt-0.5">Bisa di-install (Android &amp; iOS)</p>
              </div>
            </div>
          </div>

          <div className="pt-1">
            <PWAInstallButton variant="full" showManualFallback />
          </div>
        </section>

        {/* Menu Bantuan */}
        <section id="bantuan" className="bg-surface rounded-2xl border border-outline p-5 sm:p-7 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-on-surface">Bantuan</h2>
              <p className="text-xs text-on-surface-muted">
                Pertanyaan umum dan saluran dukungan resmi
              </p>
            </div>
          </div>

          {/* Email Bantuan Card */}
          <div className="rounded-xl bg-surface-muted border border-outline p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-surface border border-outline text-primary flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-on-surface-muted">Email Bantuan Resmi</p>
                <a
                  href={`mailto:${APP_SUPPORT_EMAIL}`}
                  className="text-sm font-bold text-on-surface hover:text-primary transition-colors break-all"
                >
                  {APP_SUPPORT_EMAIL}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-surface border border-outline-strong text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                    <span>Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin</span>
                  </>
                )}
              </button>
              <a
                href={`mailto:${APP_SUPPORT_EMAIL}`}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kirim Email</span>
              </a>
            </div>
          </div>

          {/* WhatsApp Support Shortcut */}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 p-4 rounded-xl bg-surface-muted border border-outline hover:border-outline-strong transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-on-surface">Butuh respon cepat?</p>
                <p className="text-xs text-on-surface-muted truncate">
                  Chat langsung ke WhatsApp resmi {settings.storeName}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-primary whitespace-nowrap shrink-0">
              Hubungi
            </span>
          </a>

          {/* FAQ Accordion */}
          <div className="divide-y divide-outline border border-outline rounded-xl overflow-hidden">
            {HELP_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="bg-surface">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-semibold text-on-surface hover:bg-surface-muted transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-muted shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs sm:text-sm text-on-surface-muted leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Attribution */}
        <footer className="text-center py-2 text-xs text-on-surface-muted space-y-1">
          <p className="font-semibold text-on-surface">
            {APP_POWERED_BY} · {APP_VERSION}
          </p>
          <p>{APP_COPYRIGHT}</p>
        </footer>
      </div>
    </main>
  );
}
