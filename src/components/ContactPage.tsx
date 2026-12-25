import { ArrowLeft, ChevronRight, Clock, Globe, HelpCircle, Info, Layers, Mail, MapPin, MessageCircle, Play } from 'lucide-react';
import { formatWhatsAppLink } from '../lib/constants';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import type { AppRoute, StoreSettings } from '../types';
import { InstallAppListRow } from './PWAInstallWidgets';

interface ContactPageProps {
  settings: StoreSettings;
  onNavigate: (route: AppRoute) => void;
  onOpenSocialPromo?: () => void;
}

export function ContactPage({ settings, onNavigate, onOpenSocialPromo }: ContactPageProps) {
  const waHref = formatWhatsAppLink(
    settings.whatsapp,
    `Halo ${settings.storeName}, saya ingin berkonsultasi mengenai produk cetak, file digital, atau jasa desain.`
  );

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

        {/* Reference-inspired Store Avatar Header */}
        <header className="flex items-center gap-4 bg-surface rounded-2xl border border-outline p-5 sm:p-6">
          {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
            <img
              src={settings.logoUrl.trim()}
              alt={settings.storeName}
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-contain bg-secondary p-1 border border-outline shrink-0"
            />
          ) : (
            <span className="w-16 h-16 rounded-full bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
              <Layers className="w-7 h-7" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-on-surface truncate">
              {settings.storeName}
            </h1>
            <p className="text-xs sm:text-sm text-on-surface-muted mt-0.5 truncate">
              {settings.tagline}
            </p>
            <p className="text-[11px] text-primary font-medium mt-1">
              Layanan resmi &amp; jam operasional toko
            </p>
          </div>
        </header>

        {/* Reference-inspired Clean Interactive Contact List */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm font-bold text-on-surface px-1">Saluran Resmi Toko</h2>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline hover:border-outline-strong transition-colors active:scale-[0.99]"
          >
            <span className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">WhatsApp Resmi</p>
              <p className="text-xs text-on-surface-muted font-mono tabular-nums truncate">
                +{settings.whatsapp}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
          </a>

          <a
            href={`mailto:${settings.email}`}
            className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline hover:border-outline-strong transition-colors active:scale-[0.99]"
          >
            <span className="w-10 h-10 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">Email</p>
              <p className="text-xs text-on-surface-muted truncate">{settings.email}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
          </a>

          <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline">
            <span className="w-10 h-10 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">Jam Operasional</p>
              <p className="text-xs text-on-surface-muted">{settings.businessHours}</p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline">
            <span className="w-10 h-10 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">Alamat Toko</p>
              <p className="text-xs text-on-surface-muted leading-relaxed break-words">
                {settings.address}
              </p>
            </div>
          </div>

          {(settings.instagram || settings.facebook) && (
            <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline">
              <span className="w-10 h-10 rounded-full bg-secondary text-on-surface flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-on-surface">Media Sosial</p>
                <p className="text-xs text-on-surface-muted truncate">
                  {[
                    settings.instagram ? `IG: ${settings.instagram}` : '',
                    settings.facebook ? `FB: ${settings.facebook}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </div>
          )}
          {onOpenSocialPromo && (
            <button
              type="button"
              onClick={onOpenSocialPromo}
              className="w-full text-left flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline hover:border-outline-strong transition-colors active:scale-[0.99] cursor-pointer"
            >
              <span className="w-10 h-10 rounded-full bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-on-surface">
                  Follow TikTok &amp; Subscribe YouTube
                </p>
                <p className="text-xs text-on-surface-muted truncate">
                  TikTok @delvpenakut &amp; kanal YouTube resmi
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
            </button>
          )}
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm font-bold text-on-surface px-1">Aplikasi &amp; Bantuan</h2>

          <InstallAppListRow />

          <button
            type="button"
            onClick={() => onNavigate({ page: 'about' })}
            className="w-full text-left flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline hover:border-outline-strong transition-colors active:scale-[0.99] cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-secondary text-on-surface flex items-center justify-center shrink-0">
              <Info className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">Tentang Aplikasi</p>
              <p className="text-xs text-on-surface-muted truncate">
                BizPrint Powered Microdata2r · V1.0
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'about' })}
            className="w-full text-left flex items-center gap-3.5 p-4 rounded-2xl bg-surface-muted md:bg-surface border border-outline hover:border-outline-strong transition-colors active:scale-[0.99] cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface">Bantuan &amp; FAQ</p>
              <p className="text-xs text-on-surface-muted truncate">
                digitalserviceprint.io@gmail.com
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
          </button>
        </section>

        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] py-3 rounded-full bg-brand-orange text-on-brand-orange text-sm font-bold hover:bg-brand-orange-hover shadow-[0_8px_20px_rgba(249,115,22,0.28)] active:scale-[0.98] transition-all"
        >
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          <span>Chat Langsung via WhatsApp</span>
        </a>

        <p className="text-center text-[11px] text-on-surface-muted pt-1">
          BizPrint Powered Microdata2r · V1.0 · Copyright 2026
        </p>
      </div>
    </main>
  );
}
