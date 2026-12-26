import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import {
  buildCarouselSlidesFromFeed,
  buildFallbackSlides,
  getSlideThumbnailUrl,
  type PromoSlide,
} from '../lib/carouselConfig';
import {
  CREATOR_CONFIG,
  fetchLatestYouTubeVideos,
} from '../lib/creatorConfig';
import { isSafeHttpUrl } from '../lib/storeService';

interface PromoCarouselBannerProps {
  /** Opsional: kirim slide manual jika ingin menimpa data otomatis. */
  slides?: PromoSlide[];
  onSlideAction?: (slide: PromoSlide) => void;
  className?: string;
}

function YouTubeMark({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
    </svg>
  );
}

function TikTokMark({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1Z" />
    </svg>
  );
}

const AUTOPLAY_INTERVAL_MS = 4000;
const SWIPE_THRESHOLD_PX = 42;
const FLICK_VELOCITY_PX_PER_MS = 0.35;

export function PromoCarouselBanner({
  slides: customSlides,
  onSlideAction,
  className = '',
}: PromoCarouselBannerProps) {
  const [liveSlides, setLiveSlides] = useState<PromoSlide[]>(() => buildFallbackSlides());
  const [activeIndex, setActiveIndex] = useState(0);
  const [tiktokCoverIdx, setTiktokCoverIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const dragDeltaRef = useRef(0);
  const dragLockedAxisRef = useRef<'x' | 'y' | null>(null);
  const didSwipeRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const slides = useMemo(
    () => (customSlides && customSlides.length > 0 ? customSlides : liveSlides),
    [customSlides, liveSlides]
  );

  // Tarik 2 video terbaru dari feed RSS YouTube (di-cache 1 jam di sessionStorage)
  useEffect(() => {
    if (customSlides && customSlides.length > 0) return;
    let cancelled = false;
    void fetchLatestYouTubeVideos(CREATOR_CONFIG.youtubeChannelId, 2).then((videos) => {
      if (cancelled || videos.length === 0) return;
      setLiveSlides(buildCarouselSlidesFromFeed(videos));
      setActiveIndex(0);
    });
    return () => {
      cancelled = true;
    };
  }, [customSlides]);

  // Bersihkan pending animation frame saat unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const count = slides.length;

  const goTo = useCallback(
    (idx: number) => {
      if (count === 0) return;
      const next = ((idx % count) + count) % count;
      // Putar cover TikTok saat meninggalkan slide TikTok agar tidak berkedip saat baru dibuka
      if (slides[activeIndex]?.platform === 'tiktok' && activeIndex !== next) {
        setTiktokCoverIdx((c) => c + 1);
      }
      setActiveIndex(next);
    },
    [activeIndex, count, slides]
  );

  // Auto-play slide tiap 4 detik (pause saat hover/touch/drag atau prefers-reduced-motion)
  useEffect(() => {
    if (count <= 1 || paused || isDragging) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      goTo(activeIndex + 1);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, isDragging, activeIndex, goTo]);

  const scheduleOffsetUpdate = useCallback((value: number) => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      setDragOffsetPx(value);
      rafRef.current = null;
    });
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    // Abaikan klik pada tombol panah atau dots agar tidak terganggu
    if ((e.target as HTMLElement).closest('button')) return;
    setPaused(true);
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    dragDeltaRef.current = 0;
    dragLockedAxisRef.current = null;
    didSwipeRef.current = false;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || dragStartYRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    const dy = e.clientY - dragStartYRef.current;

    if (!dragLockedAxisRef.current) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // Pengguna sedang scroll vertikal — biarkan browser menangani
        dragLockedAxisRef.current = 'y';
        dragStartXRef.current = null;
        dragStartYRef.current = null;
        setPaused(false);
        return;
      }
      dragLockedAxisRef.current = 'x';
      setIsDragging(true);
    }

    if (dragLockedAxisRef.current === 'x') {
      dragDeltaRef.current = dx;
      if (Math.abs(dx) > 10) {
        didSwipeRef.current = true;
      }
      // Efek elastis lembut di tepi slide pertama/terakhir
      const atStart = activeIndex === 0 && dx > 0;
      const atEnd = activeIndex === count - 1 && dx < 0;
      const visualOffset = atStart || atEnd ? dx * 0.28 : dx;
      scheduleOffsetUpdate(visualOffset);
    }
  };

  const handlePointerEnd = () => {
    if (dragLockedAxisRef.current === 'x') {
      const dx = dragDeltaRef.current;
      const elapsed = Math.max(1, performance.now() - dragStartTimeRef.current);
      const velocity = Math.abs(dx) / elapsed;
      const containerW = viewportRef.current?.offsetWidth || 320;
      const dynamicThreshold = Math.min(SWIPE_THRESHOLD_PX, containerW * 0.16);
      const shouldAdvance = Math.abs(dx) >= dynamicThreshold || velocity >= FLICK_VELOCITY_PX_PER_MS;

      if (shouldAdvance) {
        if (dx < 0 && activeIndex < count - 1) {
          goTo(activeIndex + 1);
        } else if (dx > 0 && activeIndex > 0) {
          goTo(activeIndex - 1);
        } else if (dx < 0) {
          goTo(0);
        } else if (dx > 0) {
          goTo(count - 1);
        }
      }
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    dragStartXRef.current = null;
    dragStartYRef.current = null;
    dragDeltaRef.current = 0;
    dragLockedAxisRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
    setPaused(false);
  };

  if (count === 0) return null;

  const trackTransform = `translate3d(calc(-${activeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`;

  return (
    <section
      aria-label="Banner Video YouTube dan TikTok"
      className={`w-full print:hidden ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        ref={viewportRef}
        className={`relative rounded-[20px] md:rounded-2xl overflow-hidden bg-gradient-to-r from-[#171717] via-[#222225] to-[#1A1A1D] border border-outline-strong/40 shadow-[8px_8px_18px_rgba(163,177,198,0.5),-6px_-6px_14px_rgba(255,255,255,0.85)] dark:shadow-[8px_8px_18px_rgba(10,12,16,0.72),-6px_-6px_14px_rgba(48,53,66,0.5)] md:shadow-[0_8px_22px_rgba(23,23,23,0.12)] select-none touch-pan-y ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab md:cursor-auto'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={() => {
          if (isDragging) handlePointerEnd();
        }}
      >
        {/* Track Slide — GPU compositor accelerated dengan drag 1:1 */}
        <div
          className={`flex will-change-transform ${
            isDragging
              ? 'transition-none'
              : 'transition-transform duration-[540ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{ transform: trackTransform }}
        >
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const thumb = getSlideThumbnailUrl(slide, tiktokCoverIdx);
            const safeUrl = isSafeHttpUrl(slide.url) ? slide.url : '#';
            const isYoutube = slide.platform === 'youtube';
            const isTiktok = slide.platform === 'tiktok';
            const thumbKey = `${slide.id}-${thumb}`;
            const thumbFailed = Boolean(brokenThumbs[thumbKey]);
            const showAvatar = Boolean(isTiktok && slide.avatarUrl && !brokenAvatars[slide.id]);

            return (
              <a
                key={slide.id}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                draggable={false}
                tabIndex={isActive ? 0 : -1}
                aria-hidden={!isActive}
                onClick={(e) => {
                  if (didSwipeRef.current) {
                    e.preventDefault();
                    didSwipeRef.current = false;
                    return;
                  }
                  onSlideAction?.(slide);
                }}
                className="group w-full shrink-0 h-[116px] md:h-[144px] flex items-center gap-3 md:gap-5 px-3.5 md:px-6 py-2.5 md:py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-inset"
              >
                {/* Sisi Kiri (65% lebar): Badge, Avatar kreator (TikTok), Judul maks 2 baris, CTA */}
                <div
                  className={`w-[65%] h-full flex flex-col justify-between min-w-0 py-0.5 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive || isDragging
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-45 translate-y-1'
                  }`}
                >
                  <div className="flex flex-col gap-1 md:gap-1.5 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {showAvatar && (
                        <img
                          src={slide.avatarUrl}
                          alt={CREATOR_CONFIG.tiktokHandle}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenAvatars((prev) => ({ ...prev, [slide.id]: true }))
                          }
                          className="w-5 h-5 md:w-6 md:h-6 rounded-full object-cover ring-1 ring-white/40 shrink-0"
                        />
                      )}
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] md:text-[11px] font-bold tracking-wide leading-none truncate ${
                          isYoutube
                            ? 'text-[#FF4E45]'
                            : isTiktok
                            ? 'text-white'
                            : 'text-brand-orange'
                        }`}
                      >
                        {isYoutube ? (
                          <YouTubeMark className="w-3.5 h-3.5 shrink-0" />
                        ) : isTiktok ? (
                          <TikTokMark className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{slide.badgeText}</span>
                      </span>
                    </div>

                    <p className="text-[13px] md:text-lg font-bold text-white leading-snug line-clamp-2 group-hover:text-white/90">
                      {slide.title}
                    </p>
                  </div>

                  <span
                    className={`inline-flex w-fit items-center gap-1.5 px-3 md:px-4 h-[28px] md:h-[32px] rounded-full text-[11px] md:text-xs font-bold whitespace-nowrap shrink-0 transition-transform group-active:scale-95 ${
                      isYoutube
                        ? 'bg-[#CC0000] text-white group-hover:bg-[#E00000]'
                        : isTiktok
                        ? 'bg-white text-ink group-hover:bg-white/90'
                        : 'bg-brand-orange text-on-brand-orange group-hover:bg-brand-orange-hover'
                    }`}
                  >
                    <span>{slide.ctaLabel}</span>
                  </span>
                </div>

                {/* Sisi Kanan (35% lebar): Thumbnail rounded-lg + Play overlay dengan depth scaling */}
                <div className="w-[35%] h-full flex items-center justify-end min-w-0 pb-2 md:pb-0">
                  <div
                    className={`relative w-full max-w-[190px] aspect-[16/10] max-h-full rounded-lg overflow-hidden bg-white/10 border border-white/12 shrink-0 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive || isDragging ? 'scale-100 opacity-100' : 'scale-[0.93] opacity-65'
                    }`}
                  >
                    {!thumbFailed && thumb ? (
                      <img
                        key={thumbKey}
                        src={thumb}
                        alt={slide.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenThumbs((prev) => ({ ...prev, [thumbKey]: true }))
                        }
                        className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 ${
                          isActive ? 'animate-promo-thumb' : ''
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-white/12 to-white/5 text-white/75">
                        {isYoutube ? (
                          <YouTubeMark className="w-6 h-6 text-[#FF4E45]" />
                        ) : isTiktok ? (
                          <TikTokMark className="w-6 h-6 text-white" />
                        ) : (
                          <Play className="w-6 h-6" aria-hidden="true" />
                        )}
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-black/22 group-hover:bg-black/14 transition-colors duration-300 flex items-center justify-center"
                    >
                      <span className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-black/50 backdrop-blur-[2px] border border-white/40 flex items-center justify-center text-white transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110">
                        <Play
                          className="w-3.5 h-3.5 md:w-4 md:h-4 fill-white ml-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </div>
              </a>
            );
          })}
        </div>

        {/* Tombol Panah Halus (khusus desktop) */}
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Slide sebelumnya"
              onClick={(e) => {
                e.stopPropagation();
                goTo(activeIndex - 1);
              }}
              className="hidden md:inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/45 hover:bg-black/75 text-white/90 absolute left-2 top-1/2 -translate-y-1/2 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Slide berikutnya"
              onClick={(e) => {
                e.stopPropagation();
                goTo(activeIndex + 1);
              }}
              className="hidden md:inline-flex items-center justify-center w-7 h-7 rounded-full bg-black/45 hover:bg-black/75 text-white/90 absolute right-2 top-1/2 -translate-y-1/2 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        )}

        {/* Indikator Titik (Dots) dengan progress bar auto-play halus */}
        {count > 1 && (
          <div className="absolute bottom-1.5 md:bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {slides.map((s, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Lihat slide ${idx + 1}: ${s.badgeText}`}
                  aria-current={active ? 'true' : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    goTo(idx);
                  }}
                  className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                    active ? 'w-6 bg-white/30' : 'w-1.5 bg-white/40 hover:bg-white/65'
                  }`}
                >
                  {active && (
                    <span
                      key={`progress-${activeIndex}`}
                      className="absolute inset-0 rounded-full bg-white animate-promo-progress"
                      style={{
                        animationDuration: `${AUTOPLAY_INTERVAL_MS}ms`,
                        animationPlayState: paused || isDragging ? 'paused' : 'running',
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
