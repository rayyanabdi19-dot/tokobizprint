import { useMemo, useState } from 'react';
import {
  Briefcase,
  FileDown,
  Grid,
  MessageCircle,
  Package,
  Plus,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import {
  BIZPRINT_IMAGES,
  PRODUCT_TYPE_SHORT,
  formatRupiah,
  formatWhatsAppLink,
  getDiscountPercent,
  isClothingRentalProduct,
} from '../lib/constants';
import type {
  AppRoute,
  Category,
  HeroBannerSlide,
  Product,
  ProductType,
  StoreSettings,
} from '../types';
import { HeroBannerCarousel } from './HeroBannerCarousel';
import { DesktopAdSenseSlot } from './MonetizationAdSlot';
import { PromoCarouselBanner } from './PromoCarouselBanner';
import { SafeImage } from './SafeImage';
import { SocialShowcaseSection, type SocialUnlockState } from './SocialPromoWidgets';

interface PublicStorePageProps {
  settings: StoreSettings;
  heroBanners?: HeroBannerSlide[];
  products: Product[];
  categories: Category[];
  loading: boolean;
  error?: string;
  onRetry?: () => void;
  onNavigate: (route: AppRoute) => void;
  onQuickAdd: (product: Product) => void;
  unlockState: SocialUnlockState;
  onMarkTiktok: () => void;
  onMarkYoutube: () => void;
}

export function PublicStorePage({
  settings,
  heroBanners = [],
  products,
  categories,
  loading,
  error = '',
  onRetry,
  onNavigate,
  onQuickAdd,
  unlockState,
  onMarkTiktok,
  onMarkYoutube,
}: PublicStorePageProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku || ''} ${p.categoryName || ''} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, typeFilter, categoryFilter, searchQuery]);

  const waHref = formatWhatsAppLink(
    settings.whatsapp,
    `Halo ${settings.storeName}, saya ingin konsultasi produk dan pemesanan.`
  );

  return (
    <main className="flex-1 bg-surface">
      {/* Mobile Promo Hero Banner Carousel (< md) — Soft Neumorphism surface */}
      <section className="md:hidden neu-mobile-canvas px-4 pt-4 pb-3 flex flex-col gap-4">
        <HeroBannerCarousel
          slides={heroBanners}
          fallbackBannerUrl={settings.bannerUrl || BIZPRINT_IMAGES.heroStudio}
          storeName={settings.storeName}
          variant="mobile"
        />

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-full bg-white text-[#171717] text-xs font-bold whitespace-nowrap cursor-pointer shadow-[5px_5px_12px_rgba(163,177,198,0.52),-5px_-5px_12px_rgba(255,255,255,0.95)] dark:shadow-[5px_5px_14px_rgba(10,12,16,0.72),-4px_-4px_10px_rgba(48,53,66,0.45)] active:scale-[0.98] transition-all"
          >
            <Grid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Katalog</span>
          </button>
          <button
            type="button"
            aria-label="Cari produk di katalog"
            onClick={() => {
              const input = document.getElementById('katalog-search') as HTMLInputElement | null;
              if (input) {
                input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => input.focus(), 220);
              } else {
                document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="w-[46px] h-[46px] rounded-full neu-mobile-btn inline-flex items-center justify-center text-on-surface shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Circular Category Carousel */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-on-surface">Kategori</h2>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Lihat semua
            </button>
          </div>
          <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar py-2.5 -mx-4 px-4">
            {[
              {
                key: 'all',
                label: 'Semua',
                active: typeFilter === 'all' && categoryFilter === 'all',
                icon: Sparkles,
                tint: 'text-primary',
                onClick: () => {
                  setTypeFilter('all');
                  setCategoryFilter('all');
                },
              },
              {
                key: 'physical',
                label: 'Fisik',
                active: typeFilter === 'physical' && categoryFilter === 'all',
                icon: Package,
                tint: 'text-on-surface',
                onClick: () => {
                  setTypeFilter('physical');
                  setCategoryFilter('all');
                },
              },
              {
                key: 'digital',
                label: 'Digital',
                active: typeFilter === 'digital' && categoryFilter === 'all',
                icon: FileDown,
                tint: 'text-sky-600 dark:text-sky-300',
                onClick: () => {
                  setTypeFilter('digital');
                  setCategoryFilter('all');
                },
              },
              {
                key: 'service',
                label: 'Jasa',
                active: typeFilter === 'service' && categoryFilter === 'all',
                icon: Briefcase,
                tint: 'text-emerald-600 dark:text-emerald-300',
                onClick: () => {
                  setTypeFilter('service');
                  setCategoryFilter('all');
                },
              },
              ...categories.map((cat) => {
                const isRentalCat = /sewa|baju|kostum/i.test(cat.name);
                return {
                  key: `cat-${cat.id}`,
                  label: cat.name.split(' ')[0] || cat.name,
                  active: categoryFilter === cat.id,
                  icon: isRentalCat ? Shirt : Tag,
                  tint: isRentalCat
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-on-surface',
                  onClick: () => {
                    setTypeFilter('all');
                    setCategoryFilter(cat.id);
                  },
                };
              }),
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  className="flex flex-col items-center gap-2 shrink-0 w-[66px] cursor-pointer active:scale-95 transition-transform"
                >
                  <span
                    data-active={item.active ? 'true' : 'false'}
                    className={`w-14 h-14 rounded-full flex items-center justify-center neu-mobile-circle ${
                      item.active ? 'text-primary' : item.tint
                    }`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <span
                    className={`text-[11px] leading-tight text-center truncate w-full ${
                      item.active
                        ? 'font-bold text-primary'
                        : 'font-medium text-on-surface-muted'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Desktop Hero Section (md+) — Smooth full-width uncropped banner carousel */}
      <section className="hidden md:block bg-secondary border-b border-outline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-7 flex flex-col gap-5">
          <HeroBannerCarousel
            slides={heroBanners}
            fallbackBannerUrl={settings.bannerUrl || BIZPRINT_IMAGES.heroStudio}
            storeName={settings.storeName}
            variant="desktop"
            onBannerClick={() =>
              document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' })
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-primary tracking-wide">
                Toko Resmi {settings.storeName} · {settings.tagline}
              </p>
              <h1 className="text-lg lg:text-xl font-bold tracking-tight text-on-surface mt-0.5">
                {settings.description}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[42px] py-2 rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Grid className="w-4 h-4" aria-hidden="true" />
                <span>Jelajahi Katalog</span>
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[42px] py-2 rounded-lg bg-surface text-on-surface border border-outline-strong text-sm font-semibold hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 text-success" aria-hidden="true" />
                <span>Hubungi WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        {/* 3 Offerings Strip aligned full-width below hero split */}
        <div className="border-t border-outline bg-surface">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-on-surface">Produk Fisik</h2>
                <p className="text-sm text-on-surface-muted mt-0.5">
                  Cetakan, kemasan, dan perlengkapan bisnis dengan pelacakan stok.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <FileDown className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-on-surface">Produk Digital</h2>
                <p className="text-sm text-on-surface-muted mt-0.5">
                  Template, aset desain, dan dokumen siap unduh setelah verifikasi.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-on-surface">Layanan &amp; Jasa</h2>
                <p className="text-sm text-on-surface-muted mt-0.5">
                  Desain custom dan konsultasi proyek dengan alur permintaan jelas.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Video Promo Carousel Banner (YouTube & TikTok thumbnails, auto-play & swipeable) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3 md:pt-8">
        <PromoCarouselBanner
          onSlideAction={(slide) => {
            if (slide.platform === 'youtube') onMarkYoutube();
            if (slide.platform === 'tiktok') onMarkTiktok();
          }}
        />
      </div>

      {/* Catalog Section */}
      <section id="katalog" className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-12 md:py-10 lg:py-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5 md:gap-6 pb-4 md:pb-6 md:border-b md:border-outline">
          <div className="flex items-baseline justify-between gap-3 md:block">
            <h2 className="text-base sm:text-2xl font-bold tracking-tight text-on-surface">
              <span className="md:hidden">Produk Populer</span>
              <span className="hidden md:inline">Katalog Produk</span>
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-muted md:mt-1 shrink-0">
              {products.length > 0
                ? `${filteredProducts.length} produk`
                : 'Katalog aktif'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Desktop/Tablet Interactive segmented filter (mobile uses circular icons above) */}
            <div className="hidden md:inline-flex items-center gap-1 p-1 bg-secondary rounded-lg border border-outline overflow-x-auto no-scrollbar max-w-full">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'physical', label: 'Fisik' },
                  { id: 'digital', label: 'Digital' },
                  { id: 'service', label: 'Jasa' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === tab.id
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-on-surface-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="katalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari produk atau sewa baju..."
                className="w-full pl-10 pr-4 py-3 md:py-2 rounded-full md:rounded-lg neu-mobile-pressed md:bg-surface md:border md:border-outline-strong text-sm text-on-surface placeholder:text-on-surface-muted md:focus:border-ink md:focus:bg-surface focus:outline-none md:focus:ring-1 md:focus:ring-ink"
              />
            </div>
          </div>
        </div>

        {/* Desktop Optional Category Filter Bar (mobile uses circular icons above) */}
        {categories.length > 0 && (
          <div className="hidden md:flex flex-wrap items-center gap-x-5 gap-y-2 pt-4 pb-1 text-sm">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter === 'all'
                  ? 'font-semibold text-on-surface underline underline-offset-4 decoration-brand-orange decoration-2'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              Semua Kategori
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  categoryFilter === cat.id
                    ? 'font-semibold text-on-surface underline underline-offset-4 decoration-brand-orange decoration-2'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Loading / Empty / Grid + Policy-Safe Desktop AdSense Right Sidebar (300×250) */}
        <div className="mt-4 md:mt-8 flex flex-col xl:flex-row items-start gap-8">
          <div className="flex-1 min-w-0 w-full">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl neu-mobile-card md:rounded-xl md:border md:border-outline md:bg-surface-muted overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-outline/50" />
                  <div className="p-5 flex flex-col gap-3">
                    <div className="h-3 w-24 bg-outline/70 rounded" />
                    <div className="h-5 w-3/4 bg-outline/70 rounded" />
                    <div className="h-4 w-1/3 bg-outline/70 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-2xl neu-mobile-pressed md:rounded-xl md:border md:border-error md:bg-error-container text-on-error-container p-8 sm:p-10 text-center flex flex-col items-center gap-3"
            >
              <h3 className="text-base font-semibold">Katalog gagal dimuat</h3>
              <p className="text-sm max-w-md">{error}</p>
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-1 inline-flex items-center justify-center px-5 min-h-[42px] rounded-full md:rounded-lg neu-mobile-btn md:bg-ink text-on-surface md:text-on-ink text-sm font-semibold hover:opacity-90 cursor-pointer"
                >
                  Coba Muat Ulang
                </button>
              )}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl neu-mobile-raised md:rounded-xl md:border md:border-outline md:bg-surface-muted p-10 sm:p-14 text-center flex flex-col items-center gap-3">
              <span className="w-12 h-12 rounded-full neu-mobile-pressed md:bg-secondary text-on-secondary flex items-center justify-center">
                <Store className="w-6 h-6" aria-hidden="true" />
              </span>
              <h3 className="text-base font-semibold text-on-surface">
                Katalog belum memiliki produk aktif
              </h3>
              <p className="text-sm text-on-surface-muted max-w-md">
                Pemilik toko dapat menambahkan produk fisik, produk digital, dan jasa—atau memuat katalog contoh—melalui Admin Dashboard.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'admin-login' })}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-full md:rounded-lg neu-mobile-btn md:bg-ink text-on-surface md:text-on-ink text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span>Buka Portal Admin</span>
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl neu-mobile-raised md:rounded-xl md:border md:border-outline md:bg-surface-muted p-10 text-center flex flex-col items-center gap-2">
              <p className="text-base font-semibold text-on-surface">Produk tidak ditemukan</p>
              <p className="text-sm text-on-surface-muted">
                Coba ubah filter tipe, kategori, atau kata kunci pencarian Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setCategoryFilter('all');
                  setSearchQuery('');
                }}
                className="mt-2 px-4 py-2 rounded-full md:rounded-lg neu-mobile-btn md:border md:border-outline-strong md:bg-surface text-sm font-medium text-on-surface hover:bg-secondary cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
              {filteredProducts.map((product) => {
                const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
                const ratingVal = product.rating && product.rating > 0 ? product.rating : 0;
                const reviews = product.reviewCount && product.reviewCount > 0 ? product.reviewCount : 0;
                const isRental = isClothingRentalProduct(product);
                const rentalAvailable = product.stock > 0;

                return (
                  <article
                    key={product.id}
                    className="group rounded-[20px] md:rounded-2xl neu-mobile-card md:border md:border-outline md:bg-surface overflow-hidden flex flex-col min-w-0 md:transition-all md:duration-200 md:hover:-translate-y-0.5 md:hover:shadow-[0_12px_30px_rgba(23,23,23,0.08)] md:hover:border-outline-strong"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'product', productId: product.id })}
                      className="relative block w-full aspect-[4/3] p-1.5 md:p-0 bg-transparent md:bg-secondary overflow-hidden text-left cursor-pointer"
                    >
                      <span className="relative block w-full h-full rounded-[14px] md:rounded-none overflow-hidden">
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        fallbackLabel={product.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      {discountPct > 0 && (
                        <span className="absolute top-2 left-2 sm:top-3 sm:left-3 px-1.5 sm:px-2 py-0.5 rounded-md bg-ink/88 text-on-ink font-mono text-[10px] sm:text-[11px] font-semibold tracking-tight tabular-nums">
                          -{discountPct}%
                        </span>
                      )}
                      {isRental && (
                        <span
                          className={`absolute top-2 right-2 sm:top-3 sm:right-3 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold backdrop-blur-sm ${
                            rentalAvailable
                              ? 'bg-success/90 text-white'
                              : 'bg-error/90 text-white'
                          }`}
                        >
                          <span className="sm:hidden">{rentalAvailable ? 'Tersedia' : 'Penuh'}</span>
                          <span className="hidden sm:inline">
                            {rentalAvailable ? 'Tersedia Disewa' : 'Booking Penuh'}
                          </span>
                        </span>
                      )}
                      </span>
                    </button>

                    <div className="p-3 sm:p-5 flex-1 flex flex-col gap-1.5 sm:gap-2.5">
                      <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
                        <div className="flex items-center gap-1 text-on-surface-muted min-w-0">
                          <span className="font-medium text-primary truncate">
                            {PRODUCT_TYPE_SHORT[product.type]}
                          </span>
                          {product.categoryName && (
                            <>
                              <span aria-hidden="true" className="hidden sm:inline">·</span>
                              <span className="hidden sm:inline truncate">{product.categoryName}</span>
                            </>
                          )}
                        </div>
                        {ratingVal > 0 && (
                          <div
                            className="inline-flex items-center gap-0.5 sm:gap-1 shrink-0 font-mono text-[11px] sm:text-xs tabular-nums"
                            aria-label={`Rating ${ratingVal.toFixed(1)} dari 5`}
                          >
                            <Star
                              className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500 fill-amber-500 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-semibold text-on-surface">
                              {ratingVal.toFixed(1)}
                            </span>
                            {reviews > 0 && (
                              <span className="hidden sm:inline text-on-surface-muted text-[11px]">
                                ({reviews})
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'product', productId: product.id })}
                        className="text-left text-[13px] sm:text-base font-bold text-on-surface hover:text-primary transition-colors line-clamp-2 leading-snug cursor-pointer"
                      >
                        {product.name}
                      </button>

                      {product.description && (
                        <p className="hidden sm:block text-xs text-on-surface-muted leading-relaxed line-clamp-2">
                          {product.description}
                        </p>
                      )}

                      <div className="mt-auto pt-2.5 sm:pt-3.5 border-t border-outline flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          {discountPct > 0 && product.compareAtPrice && (
                            <p className="font-mono text-[10px] sm:text-[11px] text-on-surface-muted line-through tabular-nums leading-none mb-0.5 sm:mb-1 truncate">
                              {formatRupiah(product.compareAtPrice)}
                            </p>
                          )}
                          <p className="font-mono text-[13px] sm:text-[15px] font-bold text-primary sm:text-on-surface tabular-nums leading-tight truncate">
                            {formatRupiah(product.price)}
                          </p>
                          <p
                            className={`text-[10px] sm:text-[11px] tabular-nums mt-0.5 truncate ${
                              isRental
                                ? rentalAvailable
                                  ? 'text-success font-medium'
                                  : 'text-error font-medium'
                                : 'text-on-surface-muted'
                            }`}
                          >
                            {product.type === 'digital'
                              ? 'Unduh digital'
                              : product.type === 'service'
                              ? `${product.stock} slot`
                              : isRental
                              ? rentalAvailable
                                ? `Siap sewa · ${product.stock}`
                                : 'Booking penuh'
                              : `Stok ${product.stock}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={
                            isRental && !rentalAvailable
                              ? `${product.name} booking penuh`
                              : `Tambah ${product.name} ke keranjang`
                          }
                          onClick={() => onQuickAdd(product)}
                          disabled={isRental && !rentalAvailable}
                          className={`inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-auto sm:px-3.5 sm:min-h-[38px] rounded-full sm:rounded-lg text-xs font-semibold transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                            isRental && !rentalAvailable
                              ? 'neu-mobile-pressed md:bg-secondary text-on-surface-muted md:border md:border-outline cursor-not-allowed'
                              : 'neu-mobile-accent md:bg-brand-orange md:text-on-brand-orange md:hover:bg-brand-orange-hover cursor-pointer md:shadow-none'
                          }`}
                        >
                          <Plus className="w-4 h-4 sm:hidden" aria-hidden="true" />
                          <ShoppingBag className="hidden sm:block w-3.5 h-3.5" aria-hidden="true" />
                          <span className="hidden sm:inline">
                            {isRental && !rentalAvailable ? 'Penuh' : 'Tambah'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          </div>

          {/* Desktop Right Sidebar Monetization Zone (300×250, >= 24px gap from catalog actions) */}
          <div className="hidden xl:flex flex-col gap-6 shrink-0 sticky top-24">
            <DesktopAdSenseSlot variant="sidebar-rect" />
          </div>
        </div>
      </section>

      {/* Content-Flow Social Media Video Showcase */}
      <SocialShowcaseSection
        unlockState={unlockState}
        onMarkTiktok={onMarkTiktok}
        onMarkYoutube={onMarkYoutube}
      />

      {/* Desktop Footer AdSense Banner Zone (>= 24px clear from footer links and showcase) */}
      <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 pb-8 pt-2">
        <DesktopAdSenseSlot variant="footer-banner" />
      </div>

      {/* Storefront Footer */}
      <footer className="bg-ink text-on-ink rounded-t-3xl md:rounded-none mt-2 md:mt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-5 text-sm text-outline-strong">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-on-ink">
                {settings.storeName} — {settings.tagline}
              </p>
              <p className="text-xs text-outline-strong mt-1">{settings.address}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <span>{settings.businessHours}</span>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'status' })}
                className="hover:text-on-ink transition-colors cursor-pointer"
              >
                Lacak Pesanan
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="hover:text-on-ink transition-colors cursor-pointer"
              >
                Kontak Resmi
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'about' })}
                className="hover:text-on-ink transition-colors cursor-pointer"
              >
                Tentang &amp; Bantuan
              </button>
            </div>
          </div>
          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-outline-strong">
            <span>BizPrint Powered Microdata2r · V1.0</span>
            <span>Copyright 2026 · digitalserviceprint.io@gmail.com</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
