import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, MessageCircle } from 'lucide-react';
import csAvatarImg from '../assets/images/cs_character_avatar_1798299931045.jpg';
import { formatWhatsAppLink } from '../lib/constants';
import type { StoreSettings } from '../types';

interface FloatingWaCsButtonProps {
  settings: StoreSettings;
  hidden?: boolean;
}

type DockSide = 'left' | 'right';

interface SavedPosition {
  side: DockSide;
  yRatio: number;
}

const STORAGE_KEY = 'bizprint_wa_cs_pos_v1';
const DRAG_THRESHOLD_PX = 6;
const TOP_SAFE_MARGIN = 76;
const SIDE_MARGIN_MOBILE = 12;
const SIDE_MARGIN_DESKTOP = 20;
const BOTTOM_SAFE_MOBILE = 100; // Clears mobile LiquidNotchDock cleanly
const BOTTOM_SAFE_DESKTOP = 24;

function loadSavedPosition(): SavedPosition {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { side: 'right', yRatio: 1 };
    const parsed = JSON.parse(raw) as Partial<SavedPosition>;
    const side: DockSide = parsed.side === 'left' ? 'left' : 'right';
    const yRatio =
      typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)
        ? Math.min(1, Math.max(0, parsed.yRatio))
        : 1;
    return { side, yRatio };
  } catch {
    return { side: 'right', yRatio: 1 };
  }
}

function savePosition(pos: SavedPosition): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function getBounds(elWidth: number, elHeight: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isDesktop = vw >= 768;
  const sideMargin = isDesktop ? SIDE_MARGIN_DESKTOP : SIDE_MARGIN_MOBILE;
  const bottomMargin = isDesktop ? BOTTOM_SAFE_DESKTOP : BOTTOM_SAFE_MOBILE;

  const minX = sideMargin;
  const maxX = Math.max(sideMargin, vw - elWidth - sideMargin);
  const minY = TOP_SAFE_MARGIN;
  const maxY = Math.max(TOP_SAFE_MARGIN, vh - elHeight - bottomMargin);

  return { vw, vh, minX, maxX, minY, maxY };
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function FloatingWaCsButton({ settings, hidden = false }: FloatingWaCsButtonProps) {
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const savedRef = useRef<SavedPosition>(loadSavedPosition());
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const [side, setSide] = useState<DockSide>(savedRef.current.side);
  const [isDragging, setIsDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const waHref = formatWhatsAppLink(
    settings.whatsapp,
    `Halo CS ${settings.storeName}, saya ingin bertanya tentang produk atau pemesanan.`
  );

  const syncToViewport = useCallback(() => {
    const el = anchorRef.current;
    const width = el?.offsetWidth || 136;
    const height = el?.offsetHeight || 54;
    const { minX, maxX, minY, maxY } = getBounds(width, height);
    const saved = savedRef.current;
    const x = saved.side === 'left' ? minX : maxX;
    const y = Math.round(minY + (maxY - minY) * saved.yRatio);
    setSide(saved.side);
    setCoords({ x, y });
  }, []);

  useEffect(() => {
    if (hidden) return;
    const rafId = window.requestAnimationFrame(syncToViewport);
    window.addEventListener('resize', syncToViewport);
    window.addEventListener('orientationchange', syncToViewport);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncToViewport);
      window.removeEventListener('orientationchange', syncToViewport);
    };
  }, [hidden, syncToViewport]);

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = anchorRef.current;
    if (!el || !coords) return;

    suppressClickRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: coords.x,
      originY: coords.y,
      moved: false,
    };

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointers
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const drag = dragStateRef.current;
    const el = anchorRef.current;
    if (!drag || !el || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const distance = Math.hypot(dx, dy);

    if (!drag.moved && distance >= DRAG_THRESHOLD_PX) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      const { minX, maxX, minY, maxY } = getBounds(el.offsetWidth, el.offsetHeight);
      const nextX = clamp(drag.originX + dx, minX, maxX);
      const nextY = clamp(drag.originY + dy, minY, maxY);
      setCoords({ x: nextX, y: nextY });
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const drag = dragStateRef.current;
    const el = anchorRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    try {
      if (el?.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const wasMoved = drag.moved;
    dragStateRef.current = null;
    setIsDragging(false);

    if (wasMoved && el) {
      suppressClickRef.current = true;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const { vw, minX, maxX, minY, maxY } = getBounds(el.offsetWidth, el.offsetHeight);
      const rawX = clamp(drag.originX + dx, minX, maxX);
      const rawY = clamp(drag.originY + dy, minY, maxY);

      const centerX = rawX + el.offsetWidth / 2;
      const snapSide: DockSide = centerX < vw / 2 ? 'left' : 'right';
      const snapX = snapSide === 'left' ? minX : maxX;
      const spanY = maxY - minY;
      const yRatio = spanY > 0 ? clamp((rawY - minY) / spanY, 0, 1) : 1;

      savedRef.current = { side: snapSide, yRatio };
      savePosition(savedRef.current);
      setSide(snapSide);
      setCoords({ x: snapX, y: Math.round(rawY) });

      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  if (hidden) return null;

  const isPositioned = coords !== null;
  const fallbackClass =
    'right-3 bottom-[calc(100px+env(safe-area-inset-bottom))] md:right-5 md:bottom-6';

  return (
    <a
      ref={anchorRef}
      href={waHref}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClick={handleClick}
      aria-label={`Chat WhatsApp CS ${settings.storeName} (bisa digeser)`}
      title={`Chat WhatsApp CS ${settings.storeName} — seret untuk memindahkan posisi`}
      style={
        isPositioned
          ? {
              left: 0,
              top: 0,
              transform: `translate3d(${coords.x}px, ${coords.y}px, 0) scale(${isDragging ? 1.04 : 1})`,
              transition: isDragging
                ? 'none'
                : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease',
              touchAction: 'none',
            }
          : { touchAction: 'none' }
      }
      className={`print:hidden fixed z-40 group inline-flex items-center gap-2 rounded-full neu-mobile-fab md:bg-surface text-on-surface md:border md:border-outline md:shadow-[0_10px_28px_-6px_rgba(15,23,42,0.22)] md:dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.65)] select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
        isPositioned ? '' : fallbackClass
      } ${
        isDragging ? 'cursor-grabbing shadow-[0_18px_36px_-8px_rgba(15,23,42,0.3)]' : 'cursor-grab hover:shadow-[0_14px_32px_-6px_rgba(22,163,74,0.28)] active:scale-[0.98]'
      } ${side === 'left' ? 'flex-row-reverse pl-3 pr-1.5 py-1.5' : 'flex-row pl-1.5 pr-3 py-1.5'}`}
    >
      {/* CS Character Avatar + WhatsApp Corner Icon */}
      <span className="relative w-10 h-10 md:w-11 md:h-11 rounded-full shrink-0">
        <span className="block w-full h-full rounded-full overflow-hidden bg-[#D9F4E5] dark:bg-[#163325] border border-[#16A34A]/25">
          {!imgFailed ? (
            <img
              src={csAvatarImg}
              alt={`Karakter CS ${settings.storeName}`}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-top pointer-events-none"
            />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-[#15803D] dark:text-[#4ADE80]">
              <Headphones className="w-5 h-5" aria-hidden="true" />
            </span>
          )}
        </span>
        <span
          className={`w-5 h-5 rounded-full bg-[#16A34A] text-white flex items-center justify-center absolute -bottom-0.5 ring-2 ring-surface shadow-sm ${
            side === 'left' ? '-left-0.5' : '-right-0.5'
          }`}
          aria-hidden="true"
        >
          <MessageCircle className="w-2.5 h-2.5 fill-current" />
        </span>
      </span>

      {/* Concise Single-Line Label */}
      <span className={`flex flex-col leading-tight min-w-0 ${side === 'left' ? 'items-end' : 'items-start'}`}>
        <span className="text-[12px] md:text-[13px] font-bold tracking-tight text-on-surface whitespace-nowrap">
          Chat WA
        </span>
        <span className="text-[10px] font-medium text-[#15803D] dark:text-[#4ADE80] whitespace-nowrap">
          CS Toko
        </span>
      </span>
    </a>
  );
}
