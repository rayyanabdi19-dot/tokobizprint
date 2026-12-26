import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertCircle, Check } from 'lucide-react';
import { DEFAULT_STORE_SETTINGS, OLD_HERO_BANNER_PATH } from './lib/constants';
import {
  auth,
  AUTHORIZED_OWNER_EMAIL,
  isTransientFirestoreError,
  testConnection,
} from './lib/firebase';
import {
  fetchActiveProducts,
  fetchActivityLogsAdmin,
  fetchAllOrdersAdmin,
  fetchAllPaymentProofsAdmin,
  fetchAllProductsAdmin,
  fetchAllRentalsAdmin,
  fetchCategories,
  fetchHeroBanners,
  fetchOrCreateAdminProfile,
  fetchProductById,
  fetchStoreSettings,
  seedSampleCatalog,
  syncOrderRentalsAdmin,
  syncOrderReviewsAdmin,
} from './lib/storeService';
import type {
  ActivityLog,
  AdminTab,
  AdminUser,
  AppRoute,
  CartItem,
  Category,
  ClothingRental,
  HeroBannerSlide,
  Order,
  PaymentProof,
  Product,
  StoreSettings,
} from './types';
import { AdminDashboardTab } from './components/AdminDashboardTab';
import { AdminLoginPage } from './components/AdminLoginPage';
import { AdminOrdersTab, AdminPaymentsTab } from './components/AdminOrdersPaymentsTab';
import { AdminProductsTab } from './components/AdminProductsTab';
import { AdminRentalsTab } from './components/AdminRentalsTab';
import {
  AdminCustomersTab,
  AdminProfileTab,
  AdminSettingsTab,
} from './components/AdminCustomersSettingsProfileTab';
import { AboutHelpPage } from './components/AboutHelpPage';
import { AdminShell } from './components/AdminShell';
import { CheckoutPage } from './components/CheckoutPage';
import { ContactPage } from './components/ContactPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingWaCsButton } from './components/FloatingWaCsButton';
import { OrderStatusPage } from './components/OrderStatusPage';
import { OfflineIndicator } from './components/PWAInstallWidgets';
import { ProductDetailPage } from './components/ProductDetailPage';
import { PublicStorePage } from './components/PublicStorePage';
import {
  SocialPromoModal,
  loadSocialUnlockState,
  saveSocialUnlockState,
  type SocialUnlockState,
} from './components/SocialPromoWidgets';
import { StoreHeader } from './components/StoreHeader';
import { useTheme } from './hooks/useTheme';

const CART_STORAGE_KEY = 'bizprint_cart_v1';
const PUBLIC_CACHE_KEY = 'bizprint_public_cache_v1';

interface PublicStoreCache {
  settings: StoreSettings;
  products: Product[];
  categories: Category[];
  cachedAt: number;
}

function reviveDates<T extends { createdAt?: Date | string | null; updatedAt?: Date | string | null }>(
  item: T
): T {
  return {
    ...item,
    createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
    updatedAt: item.updatedAt ? new Date(item.updatedAt) : undefined,
  };
}

function loadPublicCache(): PublicStoreCache | null {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicStoreCache>;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.products) || !Array.isArray(parsed.categories)) {
      return null;
    }
    const s = parsed.settings as StoreSettings & { updatedAt?: string | null };
    return {
      settings: {
        ...DEFAULT_STORE_SETTINGS,
        ...s,
        bannerUrl:
          !s.bannerUrl || s.bannerUrl === OLD_HERO_BANNER_PATH
            ? DEFAULT_STORE_SETTINGS.bannerUrl
            : s.bannerUrl,
        updatedAt: s.updatedAt ? new Date(s.updatedAt) : undefined,
      },
      products: parsed.products.map((p) => reviveDates(p)),
      categories: parsed.categories.map((c) => reviveDates(c)),
      cachedAt: typeof parsed.cachedAt === 'number' ? parsed.cachedAt : 0,
    };
  } catch {
    return null;
  }
}

function savePublicCache(settings: StoreSettings, products: Product[], categories: Category[]): void {
  const payload = {
    settings,
    products,
    categories,
    cachedAt: Date.now(),
  };
  try {
    localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Fallback if base64 banner pushes past localStorage quota: keep fast metadata + logo + products
    try {
      const slimSettings: StoreSettings = {
        ...settings,
        bannerUrl: settings.bannerUrl?.startsWith('data:image/') ? '' : settings.bannerUrl,
      };
      localStorage.setItem(
        PUBLIC_CACHE_KEY,
        JSON.stringify({ ...payload, settings: slimSettings })
      );
    } catch {
      // ignore quota errors
    }
  }
}

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { page: 'store' };
  const [segment, param] = hash.split('/');
  if (segment === 'produk' && param) return { page: 'product', productId: param };
  if (segment === 'checkout') return { page: 'checkout' };
  if (segment === 'status') return { page: 'status', orderCode: param || undefined };
  if (segment === 'kontak') return { page: 'contact' };
  if (segment === 'tentang' || segment === 'bantuan') return { page: 'about' };
  if (segment === 'admin-login') return { page: 'admin-login' };
  if (segment === 'admin') {
    const validTabs: AdminTab[] = [
      'dashboard',
      'products',
      'categories',
      'rentals',
      'orders',
      'payments',
      'customers',
      'settings',
      'profile',
    ];
    const tab = validTabs.includes(param as AdminTab) ? (param as AdminTab) : 'dashboard';
    return { page: 'admin', tab };
  }
  return { page: 'store' };
}

function routeToHash(route: AppRoute): string {
  switch (route.page) {
    case 'store':
      return '#/';
    case 'product':
      return `#/produk/${route.productId}`;
    case 'checkout':
      return '#/checkout';
    case 'status':
      return route.orderCode ? `#/status/${route.orderCode}` : '#/status';
    case 'contact':
      return '#/kontak';
    case 'about':
      return '#/tentang';
    case 'admin-login':
      return '#/admin-login';
    case 'admin':
      return `#/admin/${route.tab}`;
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function BizPrintApp() {
  const [initialCache] = useState<PublicStoreCache | null>(() => loadPublicCache());
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [settings, setSettings] = useState<StoreSettings>(
    () => initialCache?.settings || DEFAULT_STORE_SETTINGS
  );
  const [heroBanners, setHeroBanners] = useState<HeroBannerSlide[]>([]);
  const [publicProducts, setPublicProducts] = useState<Product[]>(
    () => initialCache?.products || []
  );
  const [categories, setCategories] = useState<Category[]>(
    () => initialCache?.categories || []
  );
  const [loadingPublic, setLoadingPublic] = useState(() => !initialCache);
  const [publicError, setPublicError] = useState('');

  // Direct URL product lookup state
  const [directProduct, setDirectProduct] = useState<Product | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [productError, setProductError] = useState('');

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [toast, setToast] = useState<string | null>(null);

  // Single Overlay Rule state + Social Unlock persistence
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'social_promo'>('none');
  const [unlockState, setUnlockState] = useState<SocialUnlockState>(loadSocialUnlockState);
  const { isDark, toggleTheme } = useTheme();

  const handleMarkTiktok = useCallback(() => {
    setUnlockState((prev) => {
      const next = { ...prev, tiktokFollowed: true };
      saveSocialUnlockState(next);
      return next;
    });
  }, []);

  const handleMarkYoutube = useCallback(() => {
    setUnlockState((prev) => {
      const next = { ...prev, youtubeSubscribed: true };
      saveSocialUnlockState(next);
      return next;
    });
  }, []);

  // Auth & Admin state
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUser | null>(null);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminRentals, setAdminRentals] = useState<ClothingRental[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminProofs, setAdminProofs] = useState<PaymentProof[]>([]);
  const [adminLogs, setAdminLogs] = useState<ActivityLog[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [seeding, setSeeding] = useState(false);

  const isAuthorizedAdmin =
    Boolean(currentUser?.emailVerified) && currentUser?.email === AUTHORIZED_OWNER_EMAIL;

  // Apply dynamic store accent color
  useEffect(() => {
    if (/^#[0-9A-Fa-f]{6}$/.test(settings.themeColor)) {
      document.documentElement.style.setProperty('--bizprint-accent', settings.themeColor);
      document.documentElement.style.setProperty('--bizprint-accent-hover', settings.themeColor);
    }
    document.title = `${settings.storeName} — ${settings.tagline || 'Your Business, One Link'}`;
  }, [settings.themeColor, settings.storeName, settings.tagline]);

  // Persist cart in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota errors
    }
  }, [cart]);

  // Listen to browser hash changes
  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Boot Firestore connection check & public storefront data (SWR: silent refresh if cached)
  const refreshPublicData = useCallback(
    async (options?: { silent?: boolean; retry?: number; isCancelled?: () => boolean }) => {
      const attempt = options?.retry ?? 0;
      const isCancelled = options?.isCancelled ?? (() => false);
      if (!options?.silent && attempt === 0) {
        setLoadingPublic(true);
      }
      if (attempt === 0) {
        setPublicError('');
      }

      try {
        const [sRes, pRes, cRes, bRes] = await Promise.allSettled([
          fetchStoreSettings(),
          fetchActiveProducts(),
          fetchCategories(),
          fetchHeroBanners(),
        ]);

        if (isCancelled()) return;

        const nextSettings = sRes.status === 'fulfilled' ? sRes.value : null;
        const nextProducts = pRes.status === 'fulfilled' ? pRes.value : null;
        const nextCategories = cRes.status === 'fulfilled' ? cRes.value : null;
        const nextBanners = bRes.status === 'fulfilled' ? bRes.value : null;

        if (nextSettings) setSettings(nextSettings);
        if (nextProducts) setPublicProducts(nextProducts);
        if (nextCategories) setCategories(nextCategories);
        if (nextBanners) setHeroBanners(nextBanners);

        if (nextSettings && nextProducts && nextCategories) {
          savePublicCache(nextSettings, nextProducts, nextCategories);
        }

        const criticalFailures = [sRes, pRes, cRes].filter(
          (r): r is PromiseRejectedResult => r.status === 'rejected'
        );

        if (criticalFailures.length > 0) {
          const hasTransient = criticalFailures.some((f) => isTransientFirestoreError(f.reason));
          if (hasTransient && attempt < 1) {
            await new Promise((resolve) => window.setTimeout(resolve, 1500));
            if (isCancelled()) return;
            await refreshPublicData({
              silent: options?.silent,
              retry: attempt + 1,
              isCancelled,
            });
            return;
          }

          if (import.meta.env.DEV) {
            console.error('Public data fetch failed:', criticalFailures[0].reason);
          }
          const allFailed = criticalFailures.length === 3;
          if (!options?.silent && allFailed) {
            setPublicError(
              'Koneksi ke database sedang terganggu. Periksa internet Anda lalu coba muat ulang.'
            );
          }
        }
      } finally {
        if (attempt === 0 && !isCancelled()) {
          setLoadingPublic(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;
    void testConnection();
    void refreshPublicData({
      silent: Boolean(initialCache),
      isCancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
    };
  }, [refreshPublicData, initialCache]);

  useEffect(() => {
    const onOnline = () => {
      void refreshPublicData({ silent: true });
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [refreshPublicData]);

  // Direct product detail fetch when navigating straight to #/produk/:id
  const loadDirectProduct = useCallback(async (productId: string) => {
    setLoadingProduct(true);
    setProductError('');
    try {
      const found = await fetchProductById(productId);
      setDirectProduct(found);
    } catch {
      setProductError('Koneksi ke database terganggu saat memuat detail produk.');
    } finally {
      setLoadingProduct(false);
    }
  }, []);

  useEffect(() => {
    if (route.page !== 'product') {
      setDirectProduct(null);
      setProductError('');
      return;
    }
    const cached =
      publicProducts.find((p) => p.id === route.productId) ||
      adminProducts.find((p) => p.id === route.productId);
    if (cached) {
      setDirectProduct(cached);
      setLoadingProduct(false);
      setProductError('');
    } else if (!loadingPublic) {
      void loadDirectProduct(route.productId);
    }
  }, [route, publicProducts, adminProducts, loadingPublic, loadDirectProduct]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load admin workspace data when authenticated as owner
  const refreshAdminData = useCallback(async () => {
    if (!currentUser || !currentUser.emailVerified || currentUser.email !== AUTHORIZED_OWNER_EMAIL) {
      return;
    }
    setAdminLoading(true);
    setAdminError('');
    try {
      const [profile, prods, cats, rentals, orders, proofs, logs, storeCfg, banners] = await Promise.all([
        fetchOrCreateAdminProfile(
          currentUser.uid,
          currentUser.email || '',
          currentUser.displayName || 'Pemilik BizPrint'
        ),
        fetchAllProductsAdmin(),
        fetchCategories(),
        fetchAllRentalsAdmin(),
        fetchAllOrdersAdmin(),
        fetchAllPaymentProofsAdmin(),
        fetchActivityLogsAdmin(),
        fetchStoreSettings(),
        fetchHeroBanners().catch(() => [] as HeroBannerSlide[]),
      ]);
      const [syncedRentals, reviewSync] = await Promise.all([
        syncOrderRentalsAdmin(orders, rentals, prods),
        syncOrderReviewsAdmin(orders, prods),
      ]);
      const refreshedProds = reviewSync.syncedCount > 0 ? await fetchAllProductsAdmin() : prods;
      const refreshedActiveProds = refreshedProds.filter((p) => p.active);
      setAdminProfile(profile);
      setAdminProducts(refreshedProds);
      setCategories(cats);
      setPublicProducts(refreshedActiveProds);
      setAdminRentals(syncedRentals);
      setAdminOrders(orders);
      setAdminProofs(proofs);
      setAdminLogs(logs);
      setSettings(storeCfg);
      setHeroBanners(banners);
      savePublicCache(storeCfg, refreshedActiveProds, cats);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Admin data load failed:', err);
      }
      setAdminError('Gagal memuat sebagian data dashboard. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setAdminLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (authReady && isAuthorizedAdmin) {
      void refreshAdminData();
    }
  }, [authReady, isAuthorizedAdmin, refreshAdminData]);

  const navigate = useCallback((next: AppRoute) => {
    window.location.hash = routeToHash(next);
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const handleAddToCart = useCallback(
    (product: Product, quantity = 1) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.product.id === product.id);
        if (idx === -1) return [...prev, { product, quantity }];
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Math.min(99, next[idx].quantity + quantity) };
        return next;
      });
      showToast(`${product.name} ditambahkan ke keranjang.`);
    },
    [showToast]
  );

  const handleUpdateQty = useCallback((productId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) =>
        i.product.id === productId ? { ...i, quantity: Math.min(99, qty) } : i
      );
    });
  }, []);

  const handleRemoveItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const handleSeedCatalog = useCallback(async () => {
    setSeeding(true);
    try {
      const result = await seedSampleCatalog();
      await refreshAdminData();
      if (result.productsAdded > 0 || result.categoriesAdded > 0) {
        showToast(
          `${result.productsAdded} produk contoh & ${result.categoriesAdded} kategori ditambahkan.`
        );
      } else {
        showToast('Semua produk contoh sudah tersedia.');
      }
      return result;
    } finally {
      setSeeding(false);
    }
  }, [refreshAdminData, showToast]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setAdminProfile(null);
    setAdminProducts([]);
    setAdminRentals([]);
    setAdminOrders([]);
    setAdminProofs([]);
    setAdminLogs([]);
    navigate({ page: 'store' });
  }, [navigate]);

  const cartCount = cart.reduce((s, item) => s + item.quantity, 0);
  const pendingPaymentsCount = adminProofs.filter((p) => p.status === 'pending').length;

  // Prevent login flash while Firebase Auth restores session
  if (!authReady && (route.page === 'admin' || route.page === 'admin-login')) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-secondary px-4 text-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-outline-strong border-t-brand-orange animate-spin" />
        <p className="text-sm font-medium text-on-surface-muted">
          Memverifikasi sesi pemilik toko...
        </p>
      </div>
    );
  }

  // Admin Routes
  if (route.page === 'admin-login' || (route.page === 'admin' && !isAuthorizedAdmin)) {
    return (
      <AdminLoginPage
        settings={settings}
        unauthorizedEmail={
          currentUser && currentUser.email !== AUTHORIZED_OWNER_EMAIL
            ? currentUser.email || 'Akun tidak dikenal'
            : null
        }
        onAuthSuccess={() => navigate({ page: 'admin', tab: 'dashboard' })}
        onNavigate={navigate}
      />
    );
  }

  if (route.page === 'admin' && isAuthorizedAdmin) {
    return (
      <AdminShell
        settings={settings}
        activeTab={route.tab}
        pendingPaymentsCount={pendingPaymentsCount}
        onSelectTab={(tab) => navigate({ page: 'admin', tab })}
        onNavigate={navigate}
        onSignOut={() => void handleSignOut()}
      >
        {adminError && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-xl bg-error-container text-on-error-container border border-error text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span className="inline-flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{adminError}</span>
            </span>
            <button
              type="button"
              onClick={() => void refreshAdminData()}
              className="px-4 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {adminLoading && !adminProfile ? (
          <div className="rounded-xl border border-outline bg-surface p-10 text-center flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-outline-strong border-t-brand-orange animate-spin" />
            <p className="text-sm font-medium text-on-surface-muted">
              Memuat data dashboard toko...
            </p>
          </div>
        ) : (
          <>
            {route.tab === 'dashboard' && (
              <AdminDashboardTab
                products={adminProducts}
                rentals={adminRentals}
                orders={adminOrders}
                proofs={adminProofs}
                logs={adminLogs}
                seeding={seeding}
                onSeedCatalog={handleSeedCatalog}
                onSelectTab={(tab) => navigate({ page: 'admin', tab })}
              />
            )}
            {(route.tab === 'products' || route.tab === 'categories') && (
              <AdminProductsTab
                mode={route.tab}
                products={adminProducts}
                categories={categories}
                seeding={seeding}
                onSeedCatalog={handleSeedCatalog}
                onRefresh={refreshAdminData}
                onSwitchMode={(mode) => navigate({ page: 'admin', tab: mode })}
              />
            )}
            {route.tab === 'rentals' && (
              <AdminRentalsTab
                rentals={adminRentals}
                orders={adminOrders}
                products={adminProducts}
                categories={categories}
                onOpenOrders={() => navigate({ page: 'admin', tab: 'orders' })}
                onRefresh={refreshAdminData}
              />
            )}
            {route.tab === 'orders' && (
              <AdminOrdersTab
                orders={adminOrders}
                storeName={settings.storeName}
                onRefresh={refreshAdminData}
              />
            )}
            {route.tab === 'payments' && (
              <AdminPaymentsTab
                proofs={adminProofs}
                orders={adminOrders}
                storeName={settings.storeName}
                onRefresh={refreshAdminData}
              />
            )}
            {route.tab === 'customers' && <AdminCustomersTab orders={adminOrders} />}
            {route.tab === 'settings' && (
              <AdminSettingsTab
                settings={settings}
                heroBanners={heroBanners}
                onSaved={(next, nextBanners) => {
                  setSettings(next);
                  if (nextBanners) setHeroBanners(nextBanners);
                  savePublicCache(next, publicProducts, categories);
                  void refreshAdminData();
                }}
                onRestored={refreshAdminData}
              />
            )}
            {route.tab === 'profile' && adminProfile && (
              <AdminProfileTab
                profile={adminProfile}
                onUpdated={(next) => setAdminProfile(next)}
              />
            )}
          </>
        )}
      </AdminShell>
    );
  }

  // Public Storefront Routes
  const selectedProduct =
    route.page === 'product'
      ? publicProducts.find((p) => p.id === route.productId) ||
        adminProducts.find((p) => p.id === route.productId) ||
        directProduct
      : null;

  const hasActiveOverlay = activeOverlay !== 'none';

  return (
    <div className="min-h-screen flex flex-col bg-surface neu-mobile-root text-on-surface pb-dock-clearance md:pb-0">
      <StoreHeader
        settings={settings}
        route={route}
        cartCount={cartCount}
        isAuthenticatedAdmin={isAuthorizedAdmin}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        onOpenSocialPromo={() => setActiveOverlay('social_promo')}
      />

      <OfflineIndicator />

      {route.page === 'store' && (
        <PublicStorePage
          settings={settings}
          heroBanners={heroBanners}
          products={publicProducts}
          categories={categories}
          loading={loadingPublic}
          error={publicError}
          onRetry={() => void refreshPublicData()}
          onNavigate={navigate}
          onQuickAdd={(product) => handleAddToCart(product, 1)}
          unlockState={unlockState}
          onMarkTiktok={handleMarkTiktok}
          onMarkYoutube={handleMarkYoutube}
        />
      )}

      {route.page === 'product' && (
        <ProductDetailPage
          product={selectedProduct}
          loading={!selectedProduct && (loadingPublic || loadingProduct)}
          error={productError}
          onRetry={() => void loadDirectProduct(route.productId)}
          settings={settings}
          onNavigate={navigate}
          onAddToCart={handleAddToCart}
        />
      )}

      {route.page === 'checkout' && (
        <CheckoutPage
          cart={cart}
          settings={settings}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearCart={() => setCart([])}
          onNavigate={navigate}
        />
      )}

      {route.page === 'status' && (
        <OrderStatusPage
          initialOrderCode={route.orderCode}
          settings={settings}
          products={publicProducts}
          onNavigate={navigate}
        />
      )}

      {route.page === 'contact' && (
        <ContactPage
          settings={settings}
          onNavigate={navigate}
          onOpenSocialPromo={() => setActiveOverlay('social_promo')}
        />
      )}

      {route.page === 'about' && (
        <AboutHelpPage settings={settings} onNavigate={navigate} />
      )}

      {/* Single Active Overlay: Social Promo Modal (YouTube & TikTok) */}
      <SocialPromoModal
        open={activeOverlay === 'social_promo'}
        storeName={settings.storeName}
        unlockState={unlockState}
        onMarkTiktok={handleMarkTiktok}
        onMarkYoutube={handleMarkYoutube}
        onClose={() => setActiveOverlay('none')}
      />

      {/* Draggable & responsive WhatsApp CS button with character avatar */}
      <FloatingWaCsButton settings={settings} hidden={hasActiveOverlay} />

      {/* Subtle Toast Feedback — cleared safely above dock */}
      {toast && !hasActiveOverlay && (
        <div
          role="status"
          className="fixed bottom-[6.25rem] left-4 right-4 md:left-auto md:right-5 md:bottom-5 md:max-w-sm z-50 inline-flex items-center gap-2 px-4 py-3 rounded-lg bg-ink text-on-ink text-xs font-medium shadow-lg"
        >
          <Check className="w-4 h-4 text-brand-orange shrink-0" aria-hidden="true" />
          <span className="break-words">{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BizPrintApp />
    </ErrorBoundary>
  );
}
