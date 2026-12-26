import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
} from 'react';

export interface LiquidDockItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  color: string;
  glow: string;
  badgeCount?: number;
  hasDot?: boolean;
  ariaLabel?: string;
}

interface LiquidNotchDockProps {
  items: LiquidDockItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel: string;
  theme?: 'light' | 'dark';
  bottomClassName?: string;
  className?: string;
}

const BAR_HEIGHT = 66;
const BAR_RADIUS = 26;
const NOTCH_HALF_W = 42;
const NOTCH_DEPTH = 33;
const BEAD_SIZE = 50;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Generates a single SVG path for the rounded dock bar containing a smooth
 * liquid notch socket centered at `cx`. `skew` bends the meniscus shoulders
 * asymmetrically based on drag/spring velocity.
 */
function buildLiquidNotchPath(
  w: number,
  h: number,
  cx: number,
  skew: number
): string {
  const r = Math.min(BAR_RADIUS, h / 2 - 2);
  const safeCx = clamp(cx, r + NOTCH_HALF_W + 2, w - r - NOTCH_HALF_W - 2);
  const stretch = Math.abs(skew) * 0.55;
  const leftW = NOTCH_HALF_W + stretch + (skew < 0 ? -skew * 0.5 : 0);
  const rightW = NOTCH_HALF_W + stretch + (skew > 0 ? skew * 0.5 : 0);

  const lStart = clamp(safeCx - leftW, r + 2, w - r - 2);
  const rEnd = clamp(safeCx + rightW, r + 2, w - r - 2);
  const depth = clamp(NOTCH_DEPTH + Math.abs(skew) * 0.14, 28, 38);

  // Inner meniscus control points bend with velocity for real liquid feel
  const lBend = lStart + leftW * 0.42;
  const rBend = rEnd - rightW * 0.42;
  const bottomCtrlOffset = 22 + Math.abs(skew) * 0.18;
  const centerBottomX = safeCx - skew * 0.25;

  return [
    `M ${r} 0`,
    `L ${lStart.toFixed(2)} 0`,
    // Left meniscus shoulder down into socket
    `C ${lBend.toFixed(2)} 0, ${(centerBottomX - bottomCtrlOffset).toFixed(2)} ${depth.toFixed(2)}, ${centerBottomX.toFixed(2)} ${depth.toFixed(2)}`,
    // Right meniscus shoulder rising back to rim
    `C ${(centerBottomX + bottomCtrlOffset).toFixed(2)} ${depth.toFixed(2)}, ${rBend.toFixed(2)} 0, ${rEnd.toFixed(2)} 0`,
    `L ${(w - r).toFixed(2)} 0`,
    `Q ${w} 0, ${w} ${r}`,
    `L ${w} ${(h - r).toFixed(2)}`,
    `Q ${w} ${h}, ${(w - r).toFixed(2)} ${h}`,
    `L ${r} ${h}`,
    `Q 0 ${h}, 0 ${(h - r).toFixed(2)}`,
    `L 0 ${r}`,
    `Q 0 0, ${r} 0`,
    'Z',
  ].join(' ');
}

function slotCenterX(index: number, count: number, width: number): number {
  const safeCount = Math.max(1, count);
  const slotW = width / safeCount;
  return slotW * index + slotW / 2;
}

function nearestIndexFromX(x: number, count: number, width: number): number {
  if (count <= 1 || width <= 0) return 0;
  const slotW = width / count;
  return clamp(Math.floor(x / slotW), 0, count - 1);
}

export function LiquidNotchDock({
  items,
  activeId,
  onSelect,
  ariaLabel,
  theme = 'light',
  bottomClassName = 'bottom-0 pb-dock-safe',
  className = '',
}: LiquidNotchDockProps) {
  const isLight = theme === 'light';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgPathRef = useRef<SVGPathElement | null>(null);
  const rimPathRef = useRef<SVGPathElement | null>(null);
  const glassClipRef = useRef<HTMLDivElement | null>(null);
  const beadRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const activeColorRef = useRef('#F97316');
  const activeGlowRef = useRef('rgba(249,115,22,0.52)');

  const [barWidth, setBarWidth] = useState(360);
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId)
  );
  const [previewIndex, setPreviewIndex] = useState(activeIndex);
  const [isDragging, setIsDragging] = useState(false);

  // Physics refs (no React re-render per frame for silky 60fps)
  const widthRef = useRef(360);
  const posRef = useRef(0);
  const velRef = useRef(0);
  const targetRef = useRef(0);
  const draggingRef = useRef(false);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragLastXRef = useRef(0);
  const dragLastTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef(0);
  const initializedRef = useRef(false);

  const paintFrame = useCallback((cx: number, velocity: number) => {
    const w = widthRef.current;
    if (w <= 0) return;
    const skew = clamp(velocity * 0.015, -18, 18);
    const d = buildLiquidNotchPath(w, BAR_HEIGHT, cx, skew);

    if (svgPathRef.current) {
      svgPathRef.current.setAttribute('d', d);
    }
    if (rimPathRef.current) {
      rimPathRef.current.setAttribute('d', d);
    }
    if (glassClipRef.current) {
      glassClipRef.current.style.clipPath = `path("${d}")`;
    }
    if (beadRef.current) {
      const stretchX = 1 + clamp(Math.abs(velocity) * 0.00018, 0, 0.24);
      const squashY = 1 / Math.sqrt(stretchX);
      const tilt = clamp(velocity * 0.012, -10, 10);
      const beadTopOffset = draggingRef.current ? -4 : 0;
      const safeCx = clamp(cx, BEAD_SIZE / 2 + 4, w - BEAD_SIZE / 2 - 4);
      beadRef.current.style.transform = `translate3d(${(safeCx - BEAD_SIZE / 2).toFixed(2)}px, ${beadTopOffset}px, 0) scale(${stretchX.toFixed(3)}, ${squashY.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`;
    }
    if (glowRef.current) {
      const safeCx = clamp(cx, BEAD_SIZE / 2 + 4, w - BEAD_SIZE / 2 - 4);
      glowRef.current.style.background = `radial-gradient(72px 40px at ${safeCx.toFixed(1)}px 28px, ${activeGlowRef.current}, transparent 76%)`;
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startSpring = useCallback(() => {
    if (rafRef.current !== null) return;
    lastFrameTimeRef.current = performance.now();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      if (draggingRef.current) {
        rafRef.current = null;
        return;
      }
      const rawDt = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;
      const dt = Math.min(rawDt, 0.05);

      if (prefersReduced) {
        posRef.current = targetRef.current;
        velRef.current = 0;
        paintFrame(posRef.current, 0);
        rafRef.current = null;
        return;
      }

      // Damped harmonic spring with crisp bounce feel
      const stiffness = 290;
      const damping = 21;
      const force = (targetRef.current - posRef.current) * stiffness;
      const dampingForce = -velRef.current * damping;
      velRef.current += (force + dampingForce) * dt;
      posRef.current += velRef.current * dt;

      const settled =
        Math.abs(targetRef.current - posRef.current) < 0.2 &&
        Math.abs(velRef.current) < 2;

      if (settled) {
        posRef.current = targetRef.current;
        velRef.current = 0;
        paintFrame(posRef.current, 0);
        rafRef.current = null;
        return;
      }

      paintFrame(posRef.current, velRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [paintFrame]);

  // Measure dock width reactively for 1:1 SVG path & CSS clip-path pixel coordinates
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.max(240, Math.round(rect.width));
      widthRef.current = nextW;
      setBarWidth(nextW);
      const targetX = slotCenterX(activeIndex, items.length, nextW);
      targetRef.current = targetX;
      if (!initializedRef.current) {
        initializedRef.current = true;
        posRef.current = targetX;
        velRef.current = 0;
        paintFrame(targetX, 0);
      } else if (!draggingRef.current) {
        paintFrame(posRef.current, velRef.current);
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeIndex, items.length, paintFrame]);

  // Spring bead & notch whenever active tab changes
  useEffect(() => {
    if (!draggingRef.current) {
      setPreviewIndex(activeIndex);
      targetRef.current = slotCenterX(activeIndex, items.length, widthRef.current);
      startSpring();
    }
  }, [activeIndex, items.length, startSpring]);

  useEffect(() => stopLoop, [stopLoop]);

  const handleBeadPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    stopLoop();
    draggingRef.current = true;
    setIsDragging(true);
    dragPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    const localX = clamp(e.clientX - rect.left, NOTCH_HALF_W, rect.width - NOTCH_HALF_W);
    dragLastXRef.current = localX;
    dragLastTimeRef.current = performance.now();
    posRef.current = localX;
    velRef.current = 0;
    paintFrame(localX, 0);
    setPreviewIndex(nearestIndexFromX(localX, items.length, rect.width));
  };

  const handleBeadPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || dragPointerIdRef.current !== e.pointerId) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const now = performance.now();
    const localX = clamp(e.clientX - rect.left, BEAD_SIZE / 2 + 4, rect.width - BEAD_SIZE / 2 - 4);
    const dt = Math.max(0.008, (now - dragLastTimeRef.current) / 1000);
    const instantVel = (localX - dragLastXRef.current) / dt;
    // Blend velocity for silky liquid meniscus damping
    velRef.current = velRef.current * 0.45 + instantVel * 0.55;
    dragLastXRef.current = localX;
    dragLastTimeRef.current = now;
    posRef.current = localX;
    paintFrame(localX, velRef.current);
    const idx = nearestIndexFromX(localX, items.length, rect.width);
    if (idx !== previewIndex) {
      setPreviewIndex(idx);
    }
  };

  const handleBeadPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || dragPointerIdRef.current !== e.pointerId) return;
    const el = containerRef.current;
    draggingRef.current = false;
    setIsDragging(false);
    dragPointerIdRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    const w = el ? el.getBoundingClientRect().width : widthRef.current;
    const snappedIdx = nearestIndexFromX(posRef.current, items.length, w);
    setPreviewIndex(snappedIdx);
    targetRef.current = slotCenterX(snappedIdx, items.length, w);
    // Preserve mild release momentum for authentic liquid spring settle
    velRef.current = clamp(velRef.current * 0.35, -700, 700);
    startSpring();
    const targetItem = items[snappedIdx];
    if (targetItem && targetItem.id !== activeId) {
      onSelect(targetItem.id);
    }
  };

  const currentItem = items[previewIndex] || items[activeIndex] || items[0];
  activeColorRef.current = currentItem.color;
  activeGlowRef.current = currentItem.glow;
  const ActiveIcon = currentItem.icon;
  const initialPath = buildLiquidNotchPath(
    barWidth,
    BAR_HEIGHT,
    slotCenterX(activeIndex, items.length, barWidth),
    0
  );

  return (
    <nav
      aria-label={ariaLabel}
      className={`fixed left-0 right-0 z-40 px-3 pointer-events-none select-none print:hidden transition-[bottom] duration-200 ${bottomClassName} ${className}`}
    >
      <div
        ref={containerRef}
        className="pointer-events-auto max-w-md mx-auto relative"
        style={{ height: `${BAR_HEIGHT}px` }}
      >
        {/* Ambient Color Glow under active liquid bead */}
        <div
          ref={glowRef}
          aria-hidden="true"
          className="absolute -top-6 left-0 right-0 h-14 pointer-events-none transition-opacity duration-300"
          style={{
            background: `radial-gradient(72px 40px at ${slotCenterX(
              previewIndex,
              items.length,
              barWidth
            )}px 28px, ${currentItem.glow}, transparent 76%)`,
          }}
        />

        {/* Layer 1: Real Frosted Glass Backdrop Clipped to the Liquid SVG Path */}
        <div
          ref={glassClipRef}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            clipPath: `path("${initialPath}")`,
            WebkitBackdropFilter: 'blur(24px) saturate(185%)',
            backdropFilter: 'blur(24px) saturate(185%)',
            background: isLight
              ? 'linear-gradient(180deg, rgba(236, 240, 243, 0.9) 0%, rgba(232, 237, 241, 0.95) 100%)'
              : 'linear-gradient(180deg, rgba(30, 33, 40, 0.84) 0%, rgba(24, 27, 33, 0.92) 100%)',
          }}
        />

        {/* Layer 2: Single SVG Path with Smooth Notch Socket & Meniscus Rim Highlight */}
        <svg
          width={barWidth}
          height={BAR_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          style={{
            filter: isLight
              ? 'drop-shadow(0 10px 22px rgba(163, 177, 198, 0.65)) drop-shadow(0 -4px 12px rgba(255, 255, 255, 0.9))'
              : 'drop-shadow(0 14px 28px rgba(10, 12, 16, 0.72)) drop-shadow(0 -4px 10px rgba(48, 53, 66, 0.42))',
          }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`liquid-rim-${ariaLabel.replace(/\s+/g, '')}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={isLight ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.16)'} />
              <stop offset="50%" stopColor={isLight ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.06)'} />
              <stop offset="100%" stopColor={isLight ? 'rgba(163,177,198,0.4)' : 'rgba(0,0,0,0.22)'} />
            </linearGradient>
          </defs>
          <path
            ref={svgPathRef}
            d={initialPath}
            fill={isLight ? 'rgba(236, 240, 243, 0.62)' : 'rgba(30, 33, 40, 0.28)'}
            stroke={`url(#liquid-rim-${ariaLabel.replace(/\s+/g, '')})`}
            strokeWidth="1.25"
          />
          <path
            ref={rimPathRef}
            d={initialPath}
            fill="none"
            stroke={currentItem.color}
            strokeOpacity={isDragging ? (isLight ? 0.5 : 0.55) : isLight ? 0.22 : 0.28}
            strokeWidth="1.1"
            className="transition-[stroke,stroke-opacity] duration-300"
          />
        </svg>

        {/* Layer 3: Draggable Liquid Glass Bead that Rides Inside the Notch */}
        <div
          ref={beadRef}
          role="presentation"
          onPointerDown={handleBeadPointerDown}
          onPointerMove={handleBeadPointerMove}
          onPointerUp={handleBeadPointerEnd}
          onPointerCancel={handleBeadPointerEnd}
          className="absolute -top-[25px] left-0 z-20 flex items-center justify-center rounded-full touch-none cursor-grab active:cursor-grabbing"
          style={{
            width: `${BEAD_SIZE}px`,
            height: `${BEAD_SIZE}px`,
            willChange: 'transform',
            background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.52) 0%, ${currentItem.color} 52%, ${currentItem.color} 100%)`,
            boxShadow: `0 10px 24px -4px ${currentItem.glow}, 0 4px 10px rgba(0,0,0,0.18), inset 0 2px 3px rgba(255,255,255,0.55)`,
            transition: 'background 280ms ease, box-shadow 280ms ease',
            transform: `translate3d(${(slotCenterX(activeIndex, items.length, barWidth) - BEAD_SIZE / 2).toFixed(2)}px, 0px, 0)`,
          }}
        >
          <ActiveIcon className="w-5 h-5 text-white drop-shadow-sm" aria-hidden={true} />
          {currentItem.badgeCount && currentItem.badgeCount > 0 ? (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-ink text-on-ink border-2 border-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
              {currentItem.badgeCount > 99 ? '99+' : currentItem.badgeCount}
            </span>
          ) : currentItem.hasDot ? (
            <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-white ring-2 ring-ink" />
          ) : null}
        </div>

        {/* Layer 4: Interactive Tab Slots & Flowing Labels */}
        <div
          className="relative z-10 grid h-full items-end pb-2.5"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((item, idx) => {
            const Icon = item.icon;
            const isCurrent = idx === previewIndex;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.ariaLabel || item.label}
                aria-current={item.id === activeId ? 'page' : undefined}
                onClick={() => {
                  setPreviewIndex(idx);
                  targetRef.current = slotCenterX(idx, items.length, widthRef.current);
                  startSpring();
                  onSelect(item.id);
                }}
                className="relative flex flex-col items-center justify-end gap-1 h-full pb-0.5 pt-2 focus-visible:outline-none cursor-pointer"
              >
                <span
                  className={`relative transition-all duration-300 dock-ease ${
                    isCurrent
                      ? 'opacity-0 -translate-y-4 scale-75 pointer-events-none'
                      : isLight
                      ? 'text-neutral-500 translate-y-0 scale-100 hover:text-neutral-900'
                      : 'opacity-80 text-white/75 translate-y-0 scale-100 hover:text-white'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px] shrink-0" aria-hidden={true} />
                  {item.badgeCount && item.badgeCount > 0 ? (
                    <span className="absolute -top-2 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-brand-orange text-on-brand-orange text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                      {item.badgeCount > 99 ? '99+' : item.badgeCount}
                    </span>
                  ) : item.hasDot ? (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-brand-orange" />
                  ) : null}
                </span>
                <span
                  className="text-[10px] font-semibold leading-none whitespace-nowrap transition-all duration-300 dock-ease"
                  style={{
                    color: isCurrent
                      ? item.color
                      : isLight
                      ? '#737373'
                      : 'rgba(255,255,255,0.68)',
                    transform: isCurrent ? 'translateY(-2px)' : 'translateY(0)',
                    textShadow:
                      isCurrent && !isLight ? `0 0 12px ${item.glow}` : 'none',
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
