import { ReactNode, useState } from 'react';
import {
  CreditCard,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Shirt,
  ShoppingBag,
  Store,
  Tags,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import type { AdminTab, AppRoute, StoreSettings } from '../types';
import { LiquidNotchDock, type LiquidDockItem } from './LiquidNotchDock';

interface AdminShellProps {
  settings: StoreSettings;
  activeTab: AdminTab;
  pendingPaymentsCount: number;
  onSelectTab: (tab: AdminTab) => void;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Produk', icon: Package },
  { id: 'categories', label: 'Kategori', icon: Tags },
  { id: 'rentals', label: 'Sewa Baju', icon: Shirt },
  { id: 'orders', label: 'Pesanan', icon: ShoppingBag },
  { id: 'payments', label: 'Pembayaran', icon: CreditCard },
  { id: 'customers', label: 'Pelanggan', icon: Users },
  { id: 'settings', label: 'Pengaturan Toko', icon: Store },
  { id: 'profile', label: 'Profil Admin', icon: UserCog },
];

export function AdminShell({
  settings,
  activeTab,
  pendingPaymentsCount,
  onSelectTab,
  onNavigate,
  onSignOut,
  children,
}: AdminShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  const handleTabClick = (tab: AdminTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const activeDockId = mobileMenuOpen
    ? 'menu'
    : activeTab === 'products' || activeTab === 'categories' || activeTab === 'rentals'
    ? 'products'
    : activeTab === 'orders'
    ? 'orders'
    : activeTab === 'payments'
    ? 'payments'
    : 'dashboard';

  const dockItems: LiquidDockItem[] = [
    {
      id: 'dashboard',
      label: 'Ringkas',
      icon: LayoutDashboard,
      color: '#F97316',
      glow: 'rgba(249, 115, 22, 0.55)',
    },
    {
      id: 'products',
      label: 'Produk',
      icon: Package,
      color: '#F59E0B',
      glow: 'rgba(245, 158, 11, 0.52)',
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: mobileMenuOpen ? X : Menu,
      color: '#FB923C',
      glow: 'rgba(251, 146, 60, 0.58)',
      ariaLabel: mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka semua menu admin',
    },
    {
      id: 'orders',
      label: 'Pesanan',
      icon: ShoppingBag,
      color: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.52)',
    },
    {
      id: 'payments',
      label: 'Bayar',
      icon: CreditCard,
      color: '#22C55E',
      glow: 'rgba(34, 197, 94, 0.52)',
      hasDot: pendingPaymentsCount > 0,
    },
  ];

  const handleDockSelect = (id: string) => {
    if (id === 'menu') {
      setMobileMenuOpen((prev) => !prev);
      return;
    }
    if (id === 'dashboard' || id === 'products' || id === 'orders' || id === 'payments') {
      handleTabClick(id);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-secondary w-full min-w-0">
        {/* Mobile & Tablet Compact Sticky Header (< lg) */}
      <header className="lg:hidden sticky top-0 z-30 bg-ink text-on-ink border-b border-white/10">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
              <img
                src={settings.logoUrl.trim()}
                alt={settings.storeName}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-contain bg-surface p-0.5 shrink-0"
              />
            ) : (
              <span className="w-8 h-8 rounded-lg bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-bold text-on-ink truncate">{settings.storeName}</p>
              <p className="text-[11px] text-outline-strong truncate">{currentLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'store' })}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-white/10 hover:bg-white/20 text-on-ink text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Toko</span>
          </button>
        </div>
      </header>

      {/* Mobile/Tablet Glassmorphism Bottom Sheet Drawer triggered by Notch Dock Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/45 backdrop-blur-[4px] animate-dock-backdrop cursor-pointer"
          />
          <div className="glass-sheet text-on-ink rounded-t-[28px] px-4 pt-3 pb-dock-safe max-h-[82vh] overflow-y-auto animate-dock-sheet">
            <div className="w-10 h-1 rounded-full bg-white/30 mx-auto mb-3" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/12">
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">Menu Admin {settings.storeName}</p>
                <p className="text-[11px] text-white/65 truncate">Pilih modul pengelolaan toko</p>
              </div>
              <button
                type="button"
                aria-label="Tutup menu navigasi"
                onClick={() => setMobileMenuOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-all duration-200 active:scale-90 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav aria-label="Navigasi Admin Mobile" className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    className={`flex items-center justify-between gap-2 px-3 min-h-[46px] rounded-2xl text-xs font-semibold transition-all duration-300 dock-ease active:scale-95 whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-brand-orange text-on-brand-orange shadow-[0_6px_18px_rgba(249,115,22,0.35)]'
                        : 'bg-white/8 text-white/80 border border-white/8 hover:bg-white/14 hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'payments' && pendingPaymentsCount > 0 && (
                      <span className="font-mono text-[10px] tabular-nums">
                        ({pendingPaymentsCount})
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mt-4 pt-3 border-t border-white/12 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate({ page: 'store' });
                }}
                className="flex items-center justify-center gap-2 px-3 min-h-[44px] rounded-2xl bg-white/10 border border-white/10 text-on-ink text-xs font-semibold hover:bg-white/20 transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Toko Publik</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="flex items-center justify-center gap-2 px-3 min-h-[44px] rounded-2xl bg-error/25 border border-error/30 text-on-ink text-xs font-semibold hover:bg-error/35 transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile/Tablet Interactive Liquid Notch Admin Dock (< lg) */}
      <LiquidNotchDock
        className="lg:hidden"
        theme="light"
        ariaLabel="Dock Admin Mobile"
        items={dockItems}
        activeId={activeDockId}
        onSelect={handleDockSelect}
      />

      {/* Desktop Persistent BizPrint Sidebar (lg+) */}
      <aside className="hidden lg:flex w-64 bg-ink text-on-ink shrink-0 flex-col justify-between p-6 sticky top-0 h-screen">
        <div className="flex flex-col gap-6 min-h-0 overflow-y-auto no-scrollbar">
          <div className="flex items-center gap-2.5 min-w-0">
            {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
              <img
                src={settings.logoUrl.trim()}
                alt={settings.storeName}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-contain bg-surface p-0.5 shrink-0"
              />
            ) : (
              <span className="w-9 h-9 rounded-lg bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-on-ink truncate">
                {settings.storeName}
              </p>
              <p className="text-xs text-outline-strong truncate">{settings.tagline}</p>
            </div>
          </div>

          <nav aria-label="Navigasi Admin" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-brand-orange text-on-brand-orange'
                      : 'text-outline-strong hover:bg-white/10 hover:text-on-ink'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'payments' && pendingPaymentsCount > 0 && (
                    <span className="font-mono text-[11px] tabular-nums">
                      ({pendingPaymentsCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 pt-5 border-t border-white/15 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'store' })}
            className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-white/10 text-on-ink text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer"
          >
            <span>Buka Toko Publik</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-outline-strong hover:text-on-ink text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-dock-clearance lg:pb-8 max-w-7xl mx-auto w-full flex flex-col gap-5 sm:gap-6 min-w-0">
        {children}
      </main>
    </div>
  );
}
