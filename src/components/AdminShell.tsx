import { ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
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
  rentalAlertCount?: number;
  rentalOverdueCount?: number;
  onSelectTab: (tab: AdminTab) => void;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => void;
  children: ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'bizprint_admin_sidebar_collapsed';

interface NavItemDef {
  id: AdminTab;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_GROUPS: { id: string; label: string; items: NavItemDef[] }[] = [
  {
    id: 'main',
    label: 'Utama',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'catalog',
    label: 'Katalog',
    items: [
      { id: 'products', label: 'Produk', icon: Package },
      { id: 'categories', label: 'Kategori', icon: Tags },
      { id: 'rentals', label: 'Sewa Baju', icon: Shirt },
    ],
  },
  {
    id: 'sales',
    label: 'Transaksi',
    items: [
      { id: 'orders', label: 'Pesanan', icon: ShoppingBag },
      { id: 'payments', label: 'Pembayaran', icon: CreditCard },
      { id: 'customers', label: 'Pelanggan', icon: Users },
      { id: 'reports', label: 'Laporan', icon: FileSpreadsheet },
    ],
  },
  {
    id: 'system',
    label: 'Sistem',
    items: [
      { id: 'settings', label: 'Pengaturan Toko', icon: Store },
      { id: 'profile', label: 'Profil Admin', icon: UserCog },
    ],
  },
];

const NAV_ITEMS: NavItemDef[] = NAV_GROUPS.flatMap((group) => group.items);

function loadCollapsedState(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AdminShell({
  settings,
  activeTab,
  pendingPaymentsCount,
  rentalAlertCount = 0,
  rentalOverdueCount = 0,
  onSelectTab,
  onNavigate,
  onSignOut,
  children,
}: AdminShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(loadCollapsedState);
  const [indicator, setIndicator] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 40,
    ready: false,
  });
  const sidebarRef = useRef<HTMLElement | null>(null);
  const navContainerRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Partial<Record<AdminTab, HTMLButtonElement | null>>>({});

  const currentLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  const measureIndicator = useCallback(() => {
    const container = navContainerRef.current;
    const activeBtn = itemRefs.current[activeTab];
    if (!container || !activeBtn) return;
    const containerRect = container.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    setIndicator({
      top: btnRect.top - containerRect.top,
      height: btnRect.height,
      ready: true,
    });
  }, [activeTab]);

  useLayoutEffect(() => {
    measureIndicator();
    const timer = window.setTimeout(measureIndicator, 390);
    return () => window.clearTimeout(timer);
  }, [measureIndicator, collapsed, pendingPaymentsCount, rentalAlertCount]);

  useEffect(() => {
    const onResize = () => measureIndicator();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measureIndicator]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleSidebarPointerMove = (e: PointerEvent<HTMLElement>) => {
    const el = sidebarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--glass-mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--glass-my', `${e.clientY - rect.top}px`);
  };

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
      hasDot: rentalAlertCount > 0,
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
    <div className="min-h-screen flex flex-col lg:flex-row admin-glass-canvas w-full min-w-0">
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
                    {item.id === 'rentals' && rentalAlertCount > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold tabular-nums leading-none ${
                          rentalOverdueCount > 0
                            ? 'bg-error text-on-error'
                            : 'bg-warning text-on-warning'
                        }`}
                      >
                        {rentalAlertCount}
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

      {/* Desktop Persistent Liquid Glass Sidebar (lg+) */}
      <div className="hidden lg:block sticky top-0 h-screen shrink-0 p-3.5 pr-1 z-30">
        <aside
          ref={sidebarRef}
          onPointerMove={handleSidebarPointerMove}
          aria-label="Sidebar Admin"
          className={`liquid-sidebar h-full rounded-[26px] flex flex-col justify-between relative ${
            collapsed ? 'w-[80px] px-3 py-5' : 'w-[264px] px-4 py-5'
          }`}
        >
          {/* Ambient optical refraction orbs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[26px] overflow-hidden"
          >
            <div className="absolute -top-12 -left-10 w-36 h-36 rounded-full bg-brand-orange/20 blur-3xl dark:bg-brand-orange/22" />
            <div className="absolute -bottom-14 -right-10 w-40 h-40 rounded-full bg-sky-400/15 blur-3xl dark:bg-sky-400/14" />
            <div className="liquid-sidebar-sheen absolute inset-0" />
          </div>

          {/* Floating Collapse / Expand Toggle */}
          <button
            type="button"
            onClick={handleToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="liquid-toggle-btn absolute -right-3 top-7 z-20 w-6 h-6 rounded-full flex items-center justify-center text-on-surface hover:scale-110 active:scale-95 cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {/* Brand + Scrollable Grouped Navigation */}
          <div className="relative z-10 flex flex-col gap-5 min-h-0 flex-1 overflow-y-auto no-scrollbar">
            {/* Brand Header */}
            <div
              className={`flex items-center gap-3 min-w-0 pb-4 border-b border-black/[0.06] dark:border-white/[0.1] ${
                collapsed ? 'justify-center px-0' : 'px-1.5'
              }`}
            >
              {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
                <img
                  src={settings.logoUrl.trim()}
                  alt={settings.storeName}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl object-contain bg-surface/90 p-1 shadow-sm border border-black/[0.06] dark:border-white/15 shrink-0"
                />
              ) : (
                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 via-brand-orange to-orange-600 text-on-brand-orange flex items-center justify-center shadow-[0_8px_18px_-4px_rgba(249,115,22,0.45)] shrink-0">
                  <Layers className="w-5 h-5" aria-hidden="true" />
                </span>
              )}
              {!collapsed && (
                <div className="min-w-0 transition-opacity duration-200">
                  <p className="text-sm font-bold tracking-tight text-on-surface truncate">
                    {settings.storeName}
                  </p>
                  <p className="text-[11px] text-on-surface-muted truncate">
                    {settings.tagline || 'Panel Admin'}
                  </p>
                </div>
              )}
            </div>

            {/* Grouped Navigation with Gliding Liquid Capsule */}
            <nav
              ref={navContainerRef}
              aria-label="Navigasi Admin"
              className="relative flex flex-col gap-4"
            >
              {indicator.ready && (
                <span
                  aria-hidden="true"
                  className="liquid-nav-pill pointer-events-none absolute left-0 right-0 rounded-2xl"
                  style={{
                    height: `${indicator.height}px`,
                    transform: `translate3d(0, ${indicator.top}px, 0)`,
                  }}
                />
              )}

              {NAV_GROUPS.map((group, groupIdx) => (
                <div
                  key={group.id}
                  className={`flex flex-col gap-1 ${
                    groupIdx > 0 && collapsed
                      ? 'pt-3 border-t border-black/[0.06] dark:border-white/[0.08]'
                      : ''
                  }`}
                >
                  {!collapsed && (
                    <span className="px-3 mb-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-on-surface-muted/80 select-none">
                      {group.label}
                    </span>
                  )}
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    const hasPaymentBadge = item.id === 'payments' && pendingPaymentsCount > 0;
                    const hasRentalBadge = item.id === 'rentals' && rentalAlertCount > 0;
                    const badgeCount = hasPaymentBadge ? pendingPaymentsCount : rentalAlertCount;
                    const hasBadge = hasPaymentBadge || hasRentalBadge;
                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          itemRefs.current[item.id] = el;
                        }}
                        type="button"
                        onClick={() => onSelectTab(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        title={collapsed ? item.label : undefined}
                        className={`group relative z-10 flex items-center rounded-2xl text-[13px] font-semibold transition-all duration-200 dock-ease active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                          collapsed
                            ? 'justify-center h-11 w-full px-0'
                            : 'justify-between gap-2.5 px-3 py-2.5'
                        } ${
                          isActive
                            ? 'text-white'
                            : 'text-on-surface-muted hover:text-on-surface hover:bg-black/[0.045] dark:hover:bg-white/[0.08]'
                        }`}
                      >
                        <span
                          className={`inline-flex items-center min-w-0 ${
                            collapsed ? 'justify-center' : 'gap-2.5 truncate'
                          }`}
                        >
                          <Icon
                            className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 ${
                              isActive
                                ? 'scale-105 drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]'
                                : 'group-hover:scale-105'
                            }`}
                            aria-hidden="true"
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </span>

                        {hasBadge && !collapsed && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold tabular-nums leading-none ${
                              isActive
                                ? 'bg-white/25 text-white'
                                : hasRentalBadge
                                ? rentalOverdueCount > 0
                                  ? 'bg-error text-on-error'
                                  : 'bg-warning text-on-warning'
                                : 'bg-brand-orange/15 text-primary dark:bg-brand-orange/25 dark:text-orange-300'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}

                        {hasBadge && collapsed && (
                          <span
                            aria-hidden="true"
                            className={`absolute top-2 right-2.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-zinc-900 ${
                              hasRentalBadge
                                ? rentalOverdueCount > 0
                                  ? 'bg-error'
                                  : 'bg-warning'
                                : 'bg-brand-orange'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          {/* Bottom Glass Action Deck */}
          <div className="relative z-10 flex flex-col gap-2 pt-4 mt-3 border-t border-black/[0.06] dark:border-white/[0.1] shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'store' })}
              title={collapsed ? 'Buka Toko Publik' : undefined}
              aria-label={collapsed ? 'Buka Toko Publik' : undefined}
              className={`liquid-action-glass group flex items-center rounded-2xl text-on-surface text-xs font-semibold active:scale-[0.97] cursor-pointer ${
                collapsed
                  ? 'justify-center h-10 w-full px-0'
                  : 'justify-between px-3.5 py-2.5'
              }`}
            >
              {!collapsed && <span className="truncate">Buka Toko Publik</span>}
              <ExternalLink
                className="w-4 h-4 text-primary shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onSignOut}
              title={collapsed ? 'Keluar' : undefined}
              aria-label={collapsed ? 'Keluar' : undefined}
              className={`group flex items-center rounded-2xl text-on-surface-muted hover:text-error hover:bg-error-container/70 text-xs font-semibold transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                collapsed ? 'justify-center h-10 w-full px-0' : 'gap-2.5 px-3.5 py-2.5'
              }`}
            >
              <LogOut
                className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              {!collapsed && <span>Keluar</span>}
            </button>
          </div>
        </aside>
      </div>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-dock-clearance lg:pb-8 max-w-7xl mx-auto w-full flex flex-col gap-5 sm:gap-6 min-w-0">
        {children}
      </main>
    </div>
  );
}
