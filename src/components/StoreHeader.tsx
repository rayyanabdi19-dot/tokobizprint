import { Grid, Home, Layers, MessageCircle, Moon, PackageSearch, Play, Search, ShoppingCart, Shield, Sun } from 'lucide-react';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import type { AppRoute, StoreSettings } from '../types';
import { LiquidNotchDock, type LiquidDockItem } from './LiquidNotchDock';
import { PWAInstallButton } from './PWAInstallWidgets';

interface StoreHeaderProps {
  settings: StoreSettings;
  route: AppRoute;
  cartCount: number;
  isAuthenticatedAdmin: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenSocialPromo: () => void;
}

export function StoreHeader({
  settings,
  route,
  cartCount,
  isAuthenticatedAdmin,
  isDark,
  onToggleTheme,
  onNavigate,
  onOpenSocialPromo,
}: StoreHeaderProps) {
  const isStore = route.page === 'store';
  const isProduct = route.page === 'product';
  const isCheckout = route.page === 'checkout';
  const isStatus = route.page === 'status';
  const isContact = route.page === 'contact';
  const isAbout = route.page === 'about';

  const scrollToCatalog = (focusSearch = false) => {
    onNavigate({ page: 'store' });
    setTimeout(() => {
      if (focusSearch) {
        const input = document.getElementById('katalog-search') as HTMLInputElement | null;
        if (input) {
          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => input.focus(), 220);
          return;
        }
      }
      document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const activeDockId = isCheckout
    ? 'checkout'
    : isStatus
    ? 'status'
    : isContact || isAbout
    ? 'contact'
    : isProduct
    ? 'catalog'
    : 'store';

  const dockItems: LiquidDockItem[] = [
    {
      id: 'store',
      label: 'Beranda',
      icon: Home,
      color: '#F97316',
      glow: 'rgba(249, 115, 22, 0.55)',
    },
    {
      id: 'catalog',
      label: 'Katalog',
      icon: Grid,
      color: '#F59E0B',
      glow: 'rgba(245, 158, 11, 0.52)',
    },
    {
      id: 'checkout',
      label: 'Keranjang',
      icon: ShoppingCart,
      color: '#F97316',
      glow: 'rgba(249, 115, 22, 0.6)',
      badgeCount: cartCount,
      ariaLabel: `Keranjang (${cartCount})`,
    },
    {
      id: 'status',
      label: 'Status',
      icon: PackageSearch,
      color: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.52)',
    },
    {
      id: 'contact',
      label: 'Kontak',
      icon: MessageCircle,
      color: '#22C55E',
      glow: 'rgba(34, 197, 94, 0.52)',
    },
  ];

  const handleDockSelect = (id: string) => {
    if (id === 'store') {
      onNavigate({ page: 'store' });
    } else if (id === 'catalog') {
      scrollToCatalog();
    } else if (id === 'checkout') {
      onNavigate({ page: 'checkout' });
    } else if (id === 'status') {
      onNavigate({ page: 'status' });
    } else if (id === 'contact') {
      onNavigate({ page: 'contact' });
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-surface/92 backdrop-blur-xl border-b border-outline/80 md:border-outline w-full print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => onNavigate({ page: 'store' })}
            className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-full min-w-0"
          >
            {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
              <img
                src={settings.logoUrl.trim()}
                alt={settings.storeName}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-9 h-9 md:w-8 md:h-8 rounded-full md:rounded object-contain bg-secondary p-0.5 border border-outline shrink-0"
              />
            ) : (
              <span className="w-9 h-9 md:w-8 md:h-8 rounded-full md:rounded bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" aria-hidden="true" />
              </span>
            )}
            <span className="flex flex-col leading-tight min-w-0">
              <span className="text-sm sm:text-base font-bold tracking-tight text-on-surface whitespace-nowrap truncate max-w-[92px] sm:max-w-none">
                {settings.storeName}
              </span>
              <span className="md:hidden text-[10px] font-medium text-on-surface-muted truncate max-w-[92px]">
                {settings.tagline}
              </span>
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links (tablet/desktop) */}
          <nav aria-label="Navigasi Toko" className="hidden md:flex items-center gap-6 lg:gap-7">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'store' })}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isStore
                  ? 'text-on-surface underline underline-offset-8 decoration-brand-orange decoration-2'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => scrollToCatalog(false)}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isProduct
                  ? 'text-on-surface underline underline-offset-8 decoration-brand-orange decoration-2'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'status' })}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isStatus
                  ? 'text-on-surface underline underline-offset-8 decoration-brand-orange decoration-2'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Status Pesanan
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isContact
                  ? 'text-on-surface underline underline-offset-8 decoration-brand-orange decoration-2'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Kontak
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'about' })}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isAbout
                  ? 'text-on-surface underline underline-offset-8 decoration-brand-orange decoration-2'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Tentang &amp; Bantuan
            </button>
          </nav>

          {/* Zone 3: Install (desktop) + Theme Toggle + Social Promo Pill + Mobile search + Cart (desktop) + Admin action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden lg:inline-flex">
              <PWAInstallButton variant="pill" />
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              aria-pressed={isDark}
              className="inline-flex items-center justify-center w-9 h-9 md:w-10 md:h-10 rounded-full md:rounded-lg bg-secondary border border-outline text-on-surface hover:bg-outline/60 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSocialPromo}
              aria-label="Follow TikTok & Subscribe YouTube"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] sm:min-h-[38px] rounded-full bg-primary-container text-primary border border-brand-orange/30 text-[11px] sm:text-xs font-bold hover:bg-brand-orange hover:text-on-brand-orange transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Follow &amp; Subscribe</span>
              <span className="xl:hidden">Follow</span>
            </button>
            <button
              type="button"
              aria-label="Cari produk di katalog"
              onClick={() => scrollToCatalog(true)}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-secondary border border-outline text-on-surface hover:bg-outline/60 transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Keranjang (${cartCount})`}
              onClick={() => onNavigate({ page: 'checkout' })}
              className="hidden md:inline-flex items-center gap-2 px-3.5 min-h-[40px] rounded-lg bg-secondary text-on-secondary border border-outline text-sm font-medium hover:bg-outline/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Keranjang</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
            <button
              type="button"
              aria-label="Buka Portal Admin"
              onClick={() =>
                onNavigate(
                  isAuthenticatedAdmin ? { page: 'admin', tab: 'dashboard' } : { page: 'admin-login' }
                )
              }
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 md:w-auto md:h-auto md:px-3.5 md:min-h-[40px] rounded-full md:rounded-lg bg-secondary md:bg-ink text-on-surface md:text-on-ink border border-outline md:border-0 text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Admin</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Interactive Liquid Notch Dock (< md) */}
      <LiquidNotchDock
        className="md:hidden"
        theme={isDark ? 'dark' : 'light'}
        bottomClassName="bottom-0 pb-dock-safe"
        ariaLabel="Navigasi Mobile"
        items={dockItems}
        activeId={activeDockId}
        onSelect={handleDockSelect}
      />
    </>
  );
}
