import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BIZPRINT_IMAGES } from '../lib/constants';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import type { HeroBannerSlide } from '../types';
import { SafeImage } from './SafeImage';

interface HeroBannerCarouselProps {
  slides: HeroBannerSlide[];
  fallbackBannerUrl?: string;
  storeName: string;
  onBannerClick?: () => void;
  variant?: 'mobile' | 'desktop';
}

const AUTOPLAY_INTERVAL_MS = 4500;
const SWIPE_THRESHOLD_PX = 44;
const FLICK_VELOCITY_PX_PER_MS = 0.35;

export function HeroBannerCarousel({
  slides,
  fallbackBannerUrl,
  storeName,
  onBannerClick,
  variant = 'desktop',
}: HeroBannerCarouselProps) {
  const effectiveSlides = useMemo(() => {
    const valid = slides.filter(
      (s) => s.active !== false && s.imageUrl && isSafeDisplayImageUrl(s.imageUrl)
    );
    if (valid.length > 0) return valid.slice(0, 5);
    const fb =
      fallbackBannerUrl && isSafeDisplayImageUrl(fallbackBannerUrl)
        ? fallbackBannerUrl
        : BIZPRINT_IMAGES.heroStudio;
    return [
      {
        id: 'default-hero',
        imageUrl: fb,
        altText: `Banner ${storeName}`,
        sortOrder: 0,
        active: true,
      },
    ];
  }, [slides, fallbackBannerUrl, storeName]);

  const count = effectiveSlides.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [tabHidden, setTabHidden] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const dragDeltaRef = useRef(0);
  const dragLockedAxisRef = useRef<'x' | 'y' | null>(null);
  const didSwipeRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  // Clamp activeIndex if slides shrink
  useEffect(() => {
    if (activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [activeIndex, count]);

  useEffect(() => {
    const handleVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const goTo = useCallback(
    (idx: number) => {
      if (count <= 1) return;
      const next = ((idx % count) + count) % count;
      setActiveIndex(next);
    },
    [count]
  );

  // Autoplay when more than 1 slide
  useEffect(() => {
    if (count <= 1 || paused || isDragging || tabHidden) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, isDragging, tabHidden, activeIndex]);

  const scheduleOffsetUpdate = useCallback((value: number) => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      setDragOffsetPx(value);
      rafRef.current = null;
    });
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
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
      if (Math.abs(dx) > 10) didSwipeRef.current = true;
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
      const threshold = Math.min(SWIPE_THRESHOLD_PX, containerW * 0.16);
      const shouldAdvance = Math.abs(dx) >= threshold || velocity >= FLICK_VELOCITY_PX_PER_MS;

      if (shouldAdvance) {
        if (dx < 0) goTo(activeIndex + 1);
        else if (dx > 0) goTo(activeIndex - 1);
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

  // Single banner: render cleanly at native ratio with zero letterboxing
  if (count === 1) {
    const single = effectiveSlides[0];
    return (
      <div
        role={onBannerClick ? 'button' : undefined}
        tabIndex={onBannerClick ? 0 : undefined}
        aria-label={single.altText || `Banner ${storeName}`}
        onClick={onBannerClick}
        onKeyDown={
          onBannerClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onBannerClick();
                }
              }
            : undefined
        }
        className={`w-full rounded-[20px] md:rounded-2xl p-1.5 md:p-0 neu-mobile-raised md:border md:border-outline md:bg-surface md:shadow-[0_8px_22px_rgba(23,23,23,0.08)] ${
          onBannerClick ? 'cursor-pointer hover:shadow-[0_14px_34px_rgba(23,23,23,0.12)] transition-shadow' : ''
        }`}
      >
        <div className="w-full aspect-[8/3] rounded-[14px] md:rounded-2xl overflow-hidden bg-secondary">
          <SafeImage
            src={single.imageUrl}
            alt={single.altText || `Banner ${storeName}`}
            className="w-full h-full object-cover object-center block"
            fallbackLabel={storeName}
            priority
          />
        </div>
      </div>
    );
  }

  const trackTransform = `translate3d(calc(-${activeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`;

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={`Banner Promo ${storeName}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={() => {
        if (isDragging) handlePointerEnd();
      }}
      className={`group relative w-full rounded-[20px] md:rounded-2xl p-1.5 md:p-0 neu-mobile-raised md:border md:border-outline md:bg-surface md:shadow-[0_10px_28px_rgba(23,23,23,0.08)] select-none touch-pan-y ${
        isDragging ? 'cursor-grabbing' : onBannerClick ? 'cursor-pointer' : 'cursor-grab'
      }`}
    >
      {/* Inner Clipped Frame matching exact 8:3 banner ratio */}
      <div className="relative w-full aspect-[8/3] rounded-[14px] md:rounded-2xl overflow-hidden bg-secondary">
        {/* Smooth GPU-composited Slide Track */}
        <div
          className={`flex h-full will-change-transform ${
            isDragging
              ? 'transition-none'
              : 'transition-transform duration-[620ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{ transform: trackTransform }}
        >
          {effectiveSlides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                onClick={() => {
                  if (didSwipeRef.current) {
                    didSwipeRef.current = false;
                    return;
                  }
                  onBannerClick?.();
                }}
                className="w-full h-full shrink-0 overflow-hidden bg-secondary"
              >
                <SafeImage
                  src={slide.imageUrl}
                  alt={slide.altText || `Banner ${storeName} ${idx + 1}`}
                  fallbackLabel={storeName}
                  priority={idx === 0}
                  className={`w-full h-full object-cover object-center block transition-[transform,opacity] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none ${
                    isActive || isDragging
                      ? 'opacity-100 scale-100'
                      : 'opacity-75 scale-[1.01]'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Counter Badge (compact top-right indicator) */}
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white font-mono text-[10px] font-semibold tabular-nums pointer-events-none"
        >
          {activeIndex + 1}/{count}
        </span>

      {/* Prev / Next Arrow Buttons (desktop hover-polished, always accessible) */}
      <button
        type="button"
        aria-label="Banner sebelumnya"
        onClick={(e) => {
          e.stopPropagation();
          goTo(activeIndex - 1);
        }}
        className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-sm absolute left-3 top-1/2 -translate-y-1/2 opacity-80 group-hover:opacity-100 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
      >
        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Banner berikutnya"
        onClick={(e) => {
          e.stopPropagation();
          goTo(activeIndex + 1);
        }}
        className="hidden md:inline-flex items-center justify-center w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-sm absolute right-3 top-1/2 -translate-y-1/2 opacity-80 group-hover:opacity-100 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
      >
        <ChevronRight className="w-5 h-5" aria-hidden="true" />
      </button>

      {/* Progress-Animated Indicator Dots */}
      <div className="absolute bottom-2 md:bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-sm">
        {effectiveSlides.map((slide, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              aria-label={`Tampilkan banner ${idx + 1}`}
              aria-current={active ? 'true' : undefined}
              onClick={(e) => {
                e.stopPropagation();
                goTo(idx);
              }}
              className={`relative h-1.5 rounded-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                active ? 'w-6 bg-white/35' : 'w-1.5 bg-white/55 hover:bg-white/85'
              }`}
            >
              {active && (
                <span
                  key={`hero-dot-${activeIndex}-${count}`}
                  className="absolute inset-0 rounded-full bg-white animate-promo-progress"
                  style={{
                    animationDuration: `${AUTOPLAY_INTERVAL_MS}ms`,
                    animationPlayState: paused || isDragging || tabHidden ? 'paused' : 'running',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
      </div>
    </div>
  );
}
