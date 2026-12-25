interface MobileAdBannerProps {
  /** Hide banner automatically when any modal/overlay is open (Single Overlay Rule). */
  hidden?: boolean;
  /** Optional custom label for the ad network slot. */
  networkLabel?: string;
}

/**
 * Policy-safe mobile monetization slot (AdMob / Pangle adaptive banner, 56px fixed height).
 * Anchored flush to bottom-0 on small viewports (< md) below the floating navigation dock.
 */
export function MobileAdBanner({
  hidden = false,
  networkLabel = 'AdMob / Pangle',
}: MobileAdBannerProps) {
  if (hidden) return null;

  return (
    <aside
      aria-label="Iklan"
      data-ad-zone="mobile-bottom-banner"
      data-ad-network={networkLabel}
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface-muted/96 backdrop-blur-md border-t border-outline print:hidden"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="h-[56px] max-w-md mx-auto px-3 flex items-center justify-between gap-2.5">
        <div className="flex flex-col min-w-0">
          <span className="text-[9px] font-semibold tracking-wider uppercase text-on-surface-muted leading-none mb-0.5">
            Iklan
          </span>
          <p className="text-xs font-medium text-on-surface truncate leading-tight">
            Slot Banner Monetisasi Mobile ({networkLabel})
          </p>
        </div>
        <span className="text-[10px] font-mono text-on-surface-muted tabular-nums whitespace-nowrap shrink-0 px-2 py-1 rounded bg-secondary border border-outline">
          320×50
        </span>
      </div>
    </aside>
  );
}

interface DesktopAdSenseSlotProps {
  variant: 'sidebar-rect' | 'footer-banner';
  className?: string;
}

/**
 * Policy-safe desktop Web AdSense slot.
 * - `sidebar-rect`: 300×250 rectangle intended for right sidebar (>= 24px away from controls).
 * - `footer-banner`: wide responsive banner placed cleanly in the footer zone (>= 24px away from CTAs).
 */
export function DesktopAdSenseSlot({
  variant,
  className = '',
}: DesktopAdSenseSlotProps) {
  const isSidebar = variant === 'sidebar-rect';

  return (
    <aside
      aria-label="Advertisement"
      data-ad-zone={isSidebar ? 'desktop-sidebar-300x250' : 'desktop-footer-banner'}
      data-ad-network="AdSense"
      className={`print:hidden flex flex-col gap-1.5 ${className}`}
    >
      <span className="text-[10px] font-medium tracking-wider uppercase text-on-surface-muted px-1">
        Advertisement · Iklan
      </span>
      <div
        className={`rounded-2xl bg-surface-muted border border-dashed border-outline-strong flex flex-col items-center justify-center text-center px-5 ${
          isSidebar ? 'w-[300px] h-[250px]' : 'w-full min-h-[92px] py-5'
        }`}
      >
        <p className="text-xs font-semibold text-on-surface">
          {isSidebar ? 'Ruang Iklan AdSense' : 'Slot Banner AdSense Footer'}
        </p>
        <p className="text-[11px] font-mono text-on-surface-muted tabular-nums mt-1">
          {isSidebar ? '300 × 250 · Medium Rectangle' : 'Responsive 728 × 90'}
        </p>
        <p className="text-[11px] text-on-surface-muted mt-1.5 max-w-[240px]">
          {isSidebar
            ? 'Area khusus iklan desktop berjarak aman dari tombol interaktif.'
            : 'Siap dihubungkan dengan unit kode Google AdSense aktif Anda.'}
        </p>
      </div>
    </aside>
  );
}
