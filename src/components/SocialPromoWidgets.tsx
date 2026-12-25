import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Lock,
  Play,
  Unlock,
  X,
} from 'lucide-react';
import { formatWhatsAppLink } from '../lib/constants';
import type { StoreSettings } from '../types';

export const TIKTOK_URL = 'https://www.tiktok.com/@delvpenakut';
export const TIKTOK_HANDLE = '@delvpenakut';
export const YOUTUBE_URL = 'https://www.youtube.com/channel/UCU8Ef3sc6mtEWwJh91Y1vBg';
export const YOUTUBE_CHANNEL_ID = 'UCU8Ef3sc6mtEWwJh91Y1vBg';
export const YOUTUBE_UPLOADS_EMBED_URL = `https://www.youtube-nocookie.com/embed/videoseries?list=UU${YOUTUBE_CHANNEL_ID.slice(2)}`;
export const TIKTOK_EMBED_URL = 'https://www.tiktok.com/embed/@delvpenakut';

const UNLOCK_STORAGE_KEY = 'bizprint_social_unlock_v1';
const PROMO_CODE = 'DELVHEMAT';

export interface SocialUnlockState {
  tiktokFollowed: boolean;
  youtubeSubscribed: boolean;
}

export function loadSocialUnlockState(): SocialUnlockState {
  try {
    const raw = localStorage.getItem(UNLOCK_STORAGE_KEY);
    if (!raw) return { tiktokFollowed: false, youtubeSubscribed: false };
    const parsed = JSON.parse(raw) as Partial<SocialUnlockState>;
    return {
      tiktokFollowed: Boolean(parsed.tiktokFollowed),
      youtubeSubscribed: Boolean(parsed.youtubeSubscribed),
    };
  } catch {
    return { tiktokFollowed: false, youtubeSubscribed: false };
  }
}

export function saveSocialUnlockState(state: SocialUnlockState): void {
  try {
    localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function YouTubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
    </svg>
  );
}

function TikTokIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1Z" />
    </svg>
  );
}

interface SocialShowcaseSectionProps {
  settings: StoreSettings;
  unlockState: SocialUnlockState;
  onMarkTiktok: () => void;
  onMarkYoutube: () => void;
}

/**
 * In-flow Video Showcase (YouTube & TikTok Embed cards) + SocialUnlockGate card.
 * Placed safely inside the main content flow well separated from monetization ad banners.
 */
export function SocialShowcaseSection({
  settings,
  unlockState,
  onMarkTiktok,
  onMarkYoutube,
}: SocialShowcaseSectionProps) {
  const [showYoutubeEmbed, setShowYoutubeEmbed] = useState(false);
  const [showTiktokEmbed, setShowTiktokEmbed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const isUnlocked = unlockState.tiktokFollowed && unlockState.youtubeSubscribed;
  const completedCount =
    (unlockState.tiktokFollowed ? 1 : 0) + (unlockState.youtubeSubscribed ? 1 : 0);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(PROMO_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // clipboard API unavailable
    }
  };

  const waPromoHref = formatWhatsAppLink(
    settings.whatsapp,
    `Halo ${settings.storeName}, saya sudah Follow TikTok ${TIKTOK_HANDLE} dan Subscribe YouTube Anda. Saya ingin klaim kode promo ${PROMO_CODE}.`
  );

  return (
    <section
      aria-label="Etalase Video & Komunitas"
      className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-10 flex flex-col gap-8 print:hidden"
    >
      {/* Etalase Video (YouTube & TikTok) */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-outline">
          <div>
            <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-on-surface">
              Etalase Video &amp; Kanal Resmi
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-muted mt-0.5">
              Tonton review produk, inspirasi sewa kostum, dan update terbaru langsung dari kanal resmi kami.
            </p>
          </div>
          <p className="text-xs font-medium text-on-surface-muted shrink-0">
            TikTok {TIKTOK_HANDLE} · YouTube Resmi
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* YouTube Channel Showcase Card */}
          <article className="rounded-2xl border border-outline bg-surface overflow-hidden flex flex-col">
            <div className="relative aspect-video bg-ink overflow-hidden flex items-center justify-center">
              {showYoutubeEmbed ? (
                <iframe
                  title="Video YouTube Resmi"
                  src={YOUTUBE_UPLOADS_EMBED_URL}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center gap-3 bg-gradient-to-br from-neutral-900 via-neutral-800 to-neutral-900 text-white">
                  <span className="w-12 h-12 rounded-2xl bg-[#FF0000] text-white flex items-center justify-center shadow-lg">
                    <YouTubeIcon className="w-6 h-6" />
                  </span>
                  <div className="max-w-xs">
                    <p className="text-sm font-bold">Channel YouTube Resmi</p>
                    <p className="text-xs text-white/75 mt-1">
                      Putar video unggahan terbaru tanpa meninggalkan halaman toko.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowYoutubeEmbed(true)}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full bg-white text-ink text-xs font-bold hover:bg-white/90 active:scale-95 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Muat Video YouTube</span>
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-on-surface truncate">YouTube Resmi</p>
                <p className="text-xs text-on-surface-muted truncate">
                  Katalog video, tutorial &amp; ulasan produk
                </p>
              </div>
              <a
                href={YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onMarkYoutube}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full bg-[#CC0000] text-white text-xs font-bold hover:bg-[#B30000] active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <YouTubeIcon className="w-3.5 h-3.5" />
                <span>{unlockState.youtubeSubscribed ? 'Tersubscribe' : 'Subscribe'}</span>
              </a>
            </div>
          </article>

          {/* TikTok Showcase Card */}
          <article className="rounded-2xl border border-outline bg-surface overflow-hidden flex flex-col">
            <div className="relative aspect-video bg-ink overflow-hidden flex items-center justify-center">
              {showTiktokEmbed ? (
                <iframe
                  title="Etalase TikTok @delvpenakut"
                  src={TIKTOK_EMBED_URL}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full h-full border-0 bg-white"
                />
              ) : (
                <div className="w-full h-full p-6 flex flex-col items-center justify-center text-center gap-3 bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-800 text-white">
                  <span className="w-12 h-12 rounded-2xl bg-white text-ink flex items-center justify-center shadow-lg">
                    <TikTokIcon className="w-6 h-6" />
                  </span>
                  <div className="max-w-xs">
                    <p className="text-sm font-bold">TikTok {TIKTOK_HANDLE}</p>
                    <p className="text-xs text-white/75 mt-1">
                      Lihat video pendek, showcase produk, dan info promo cepat di TikTok.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTiktokEmbed(true)}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full bg-white text-ink text-xs font-bold hover:bg-white/90 active:scale-95 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Muat Feed TikTok</span>
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-on-surface truncate">TikTok {TIKTOK_HANDLE}</p>
                <p className="text-xs text-on-surface-muted truncate">
                  Konten harian &amp; update koleksi terbaru
                </p>
              </div>
              <a
                href={TIKTOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onMarkTiktok}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full bg-ink text-on-ink text-xs font-bold hover:opacity-90 active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <TikTokIcon className="w-3.5 h-3.5" />
                <span>{unlockState.tiktokFollowed ? 'Diikuti' : 'Follow'}</span>
              </a>
            </div>
          </article>
        </div>
      </div>

      {/* SocialUnlockGate Card — Strictly inside main content flow */}
      <article
        data-social-zone="social-unlock-gate"
        className="rounded-2xl border border-outline bg-surface-muted p-5 sm:p-7 flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <span
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                isUnlocked
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-primary-container text-primary'
              }`}
            >
              {isUnlocked ? (
                <Unlock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-on-surface">
                {isUnlocked ? 'Bonus Promo Komunitas Terbuka!' : 'Buka Voucher Promo Komunitas'}
              </h3>
              <p className="text-xs sm:text-sm text-on-surface-muted mt-0.5">
                {isUnlocked
                  ? 'Terima kasih sudah mendukung kanal resmi kami. Gunakan kode di bawah saat memesan via WhatsApp.'
                  : 'Selesaikan 2 langkah mudah di bawah untuk membuka kode promo & prioritas konsultasi.'}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-on-surface tabular-nums shrink-0 self-start sm:self-center">
            {completedCount}/2 langkah
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href={TIKTOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onMarkTiktok}
            className={`flex items-center justify-between gap-3 px-4 min-h-[52px] py-3 rounded-xl border transition-all ${
              unlockState.tiktokFollowed
                ? 'border-success bg-success-container/35 text-on-surface'
                : 'border-outline-strong bg-surface hover:border-ink text-on-surface'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <TikTokIcon className="w-4 h-4 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">
                1. Follow TikTok {TIKTOK_HANDLE}
              </span>
            </span>
            {unlockState.tiktokFollowed ? (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            ) : (
              <ExternalLink className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
            )}
          </a>

          <a
            href={YOUTUBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onMarkYoutube}
            className={`flex items-center justify-between gap-3 px-4 min-h-[52px] py-3 rounded-xl border transition-all ${
              unlockState.youtubeSubscribed
                ? 'border-success bg-success-container/35 text-on-surface'
                : 'border-outline-strong bg-surface hover:border-ink text-on-surface'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <YouTubeIcon className="w-4 h-4 text-[#CC0000] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">
                2. Subscribe YouTube Resmi
              </span>
            </span>
            {unlockState.youtubeSubscribed ? (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
            ) : (
              <ExternalLink className="w-4 h-4 text-on-surface-muted shrink-0" aria-hidden="true" />
            )}
          </a>
        </div>

        {isUnlocked && (
          <div className="rounded-xl bg-surface border border-brand-orange/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-on-surface-muted">
                  Kode Promo Prioritas
                </p>
                <p className="font-mono text-base font-bold text-primary tracking-wider">
                  {PROMO_CODE}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full border border-outline-strong bg-secondary text-xs font-semibold text-on-surface hover:bg-outline/60 cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                    <span>Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Kode</span>
                  </>
                )}
              </button>
              <a
                href={waPromoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full bg-brand-orange text-on-brand-orange text-xs font-bold hover:bg-brand-orange-hover whitespace-nowrap"
              >
                <span>Klaim via WhatsApp</span>
              </a>
            </div>
          </div>
        )}
      </article>
    </section>
  );
}

interface SocialPromoModalProps {
  open: boolean;
  storeName: string;
  unlockState: SocialUnlockState;
  onMarkTiktok: () => void;
  onMarkYoutube: () => void;
  onClose: () => void;
}

/**
 * Single active overlay modal triggered from the top-right header pill ("Follow & Subscribe").
 * While open, the mobile bottom monetization ad banner is hidden automatically (Single Overlay Rule).
 */
export function SocialPromoModal({
  open,
  storeName,
  unlockState,
  onMarkTiktok,
  onMarkYoutube,
  onClose,
}: SocialPromoModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isUnlocked = unlockState.tiktokFollowed && unlockState.youtubeSubscribed;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-promo-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
    >
      <button
        type="button"
        aria-label="Tutup promosi sosial media"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[4px] animate-dock-backdrop cursor-pointer"
      />
      <div className="relative z-10 w-full sm:max-w-md bg-surface text-on-surface rounded-t-[28px] sm:rounded-3xl border border-outline p-5 sm:p-6 shadow-2xl animate-dock-sheet flex flex-col gap-4 pb-dock-safe sm:pb-6">
        <div className="w-10 h-1 rounded-full bg-outline-strong mx-auto sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="social-promo-title" className="text-lg font-bold text-on-surface">
              Follow &amp; Subscribe {storeName}
            </h2>
            <p className="text-xs text-on-surface-muted mt-0.5">
              Dukung kanal resmi kami untuk update koleksi, promo, dan video terbaru.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-secondary border border-outline flex items-center justify-center text-on-surface hover:bg-outline/60 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <a
            href={YOUTUBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onMarkYoutube}
            className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-outline bg-surface-muted hover:border-outline-strong transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-[#CC0000] text-white flex items-center justify-center shrink-0">
                <YouTubeIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-on-surface">YouTube Resmi</p>
                <p className="text-xs text-on-surface-muted truncate">
                  Subscribe untuk video &amp; review lengkap
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-[#CC0000] text-white text-xs font-bold whitespace-nowrap shrink-0">
              {unlockState.youtubeSubscribed ? 'Selesai' : 'Subscribe'}
            </span>
          </a>

          <a
            href={TIKTOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onMarkTiktok}
            className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-outline bg-surface-muted hover:border-outline-strong transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-2xl bg-ink text-on-ink flex items-center justify-center shrink-0">
                <TikTokIcon className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-on-surface">TikTok {TIKTOK_HANDLE}</p>
                <p className="text-xs text-on-surface-muted truncate">
                  Follow untuk konten harian &amp; info promo
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-ink text-on-ink text-xs font-bold whitespace-nowrap shrink-0">
              {unlockState.tiktokFollowed ? 'Selesai' : 'Follow'}
            </span>
          </a>
        </div>

        <div className="pt-2 border-t border-outline flex items-center justify-between gap-3 text-xs">
          <span className={isUnlocked ? 'text-success font-semibold' : 'text-on-surface-muted'}>
            {isUnlocked
              ? `Kode promo terbuka: ${PROMO_CODE}`
              : 'Selesaikan keduanya untuk membuka kode promo di halaman utama.'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[36px] rounded-full bg-secondary border border-outline text-xs font-semibold text-on-surface hover:bg-outline/60 shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
