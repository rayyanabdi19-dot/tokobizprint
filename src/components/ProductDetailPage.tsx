import { useEffect, useState } from 'react';
import { ArrowLeft, Check, MessageCircle, ShoppingBag, Star } from 'lucide-react';
import {
  PRODUCT_TYPE_LABELS,
  formatDateTimeId,
  formatRupiah,
  formatWhatsAppLink,
  getDiscountPercent,
  isClothingRentalProduct,
  parseSizesFromSpecs,
  stripSizesFromSpecs,
} from '../lib/constants';
import { fetchPublicProductReviews } from '../lib/storeService';
import type { AppRoute, Product, PublicProductReview, StoreSettings } from '../types';
import { SafeImage } from './SafeImage';

interface ProductDetailPageProps {
  product: Product | null;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  settings: StoreSettings;
  onNavigate: (route: AppRoute) => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailPage({
  product,
  loading = false,
  error = '',
  onRetry,
  settings,
  onNavigate,
  onAddToCart,
}: ProductDetailPageProps) {
  const [qty, setQty] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [reviews, setReviews] = useState<PublicProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  const productId = product?.id || '';
  useEffect(() => {
    if (!productId) {
      setReviews([]);
      return;
    }
    let cancelled = false;
    setLoadingReviews(true);
    fetchPublicProductReviews(productId)
      .then((items) => {
        if (!cancelled) setReviews(items);
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingReviews(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (loading) {
    return (
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 lg:py-12">
        <div className="h-4 w-32 bg-outline rounded mb-6 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-6 rounded-xl bg-outline/60 aspect-[4/3] animate-pulse" />
          <div className="lg:col-span-6 flex flex-col gap-4 animate-pulse">
            <div className="h-4 w-40 bg-outline rounded" />
            <div className="h-8 w-4/5 bg-outline rounded" />
            <div className="h-7 w-36 bg-outline rounded" />
            <div className="h-20 w-full bg-outline/70 rounded" />
            <div className="h-12 w-full bg-outline rounded mt-4" />
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-16 text-center">
        <h1 className="text-xl font-semibold text-on-surface">Gagal memuat detail produk</h1>
        <p className="text-sm text-on-surface-muted mt-2">{error}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2.5 rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold cursor-pointer"
            >
              Coba Lagi
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate({ page: 'store' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-outline-strong bg-surface text-on-surface text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Katalog</span>
          </button>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-16 text-center">
        <h1 className="text-xl font-semibold text-on-surface">Produk tidak ditemukan</h1>
        <p className="text-sm text-on-surface-muted mt-2">
          Produk yang Anda cari mungkin sudah tidak aktif atau dihapus dari katalog.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'store' })}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </button>
      </main>
    );
  }

  const handleAdd = () => {
    onAddToCart(product, qty);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const subtotal = product.price * qty;
  const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
  const liveAvgRating =
    reviews.length > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
      : 0;
  const ratingVal = liveAvgRating > 0 ? liveAvgRating : product.rating && product.rating > 0 ? product.rating : 0;
  const reviewCount =
    reviews.length > 0 ? reviews.length : product.reviewCount && product.reviewCount > 0 ? product.reviewCount : 0;
  const availableSizes = parseSizesFromSpecs(product.specs);
  const remainingSpecs = stripSizesFromSpecs(product.specs);
  const isRental = isClothingRentalProduct(product);
  const rentalAvailable = product.stock > 0;
  const waMessage = `Halo ${settings.storeName}, saya ingin memesan:\n- ${product.name} (${qty}x) — ${formatRupiah(subtotal)}\nMohon info ketersediaan dan langkah selanjutnya.`;
  const waHref = formatWhatsAppLink(settings.whatsapp, waMessage);

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-0 lg:px-6 pb-8 lg:py-12">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'store' })}
        className="hidden lg:inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-muted hover:text-on-surface mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Katalog</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-12 items-start">
        {/* Visual Preview — Full-bleed hero with floating circular actions on mobile */}
        <div className="relative lg:col-span-6 lg:rounded-2xl lg:border lg:border-outline bg-secondary overflow-hidden aspect-[4/3]">
          <SafeImage
            src={product.imageUrl}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            aria-label="Kembali ke katalog"
            onClick={() => onNavigate({ page: 'store' })}
            className="lg:hidden absolute top-3.5 left-3.5 w-10 h-10 rounded-full bg-surface/85 backdrop-blur-md text-on-surface border border-outline/60 flex items-center justify-center shadow-sm active:scale-95 transition-transform cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Tanya via WhatsApp"
            className="lg:hidden absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-surface/85 backdrop-blur-md text-success border border-outline/60 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
          >
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
          </a>
        </div>

        {/* Contiguous Purchase Module — Overlapping rounded sheet on mobile */}
        <section className="relative z-10 -mt-7 lg:mt-0 rounded-t-[28px] lg:rounded-none bg-surface px-5 pt-6 pb-4 lg:p-0 lg:col-span-6 flex flex-col gap-4 sm:gap-5 shadow-[0_-8px_24px_rgba(23,23,23,0.06)] lg:shadow-none">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-primary">
            <span>{PRODUCT_TYPE_LABELS[product.type]}</span>
            <span aria-hidden="true" className="text-outline-strong">·</span>
            <span
              className={
                isRental
                  ? rentalAvailable
                    ? 'text-success font-semibold'
                    : 'text-error font-semibold'
                  : 'text-on-surface-muted'
              }
            >
              {product.type === 'digital'
                ? 'Akses setelah verifikasi'
                : isRental
                ? rentalAvailable
                  ? `Tersedia Disewa · ${product.stock} set siap pakai`
                  : 'Booking Penuh · Sedang Disewa'
                : product.stock > 0
                ? `${product.type === 'service' ? 'Slot tersedia' : 'Siap kirim'} (${product.stock})`
                : 'Stok habis'}
            </span>
            {product.sku && (
              <>
                <span aria-hidden="true" className="text-outline-strong">·</span>
                <span className="font-mono text-on-surface-muted">{product.sku}</span>
              </>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface leading-tight">
            {product.name}
          </h1>

          {/* Reference-inspired 3-column Rating / Ulasan / Stok Stat Bar */}
          <div className="grid grid-cols-3 divide-x divide-outline rounded-2xl bg-surface-muted border border-outline py-3 px-2 text-center">
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span className="inline-flex items-center gap-1 font-mono text-sm font-bold text-on-surface tabular-nums">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
                {ratingVal > 0 ? ratingVal.toFixed(1) : 'Baru'}
              </span>
              <span className="text-[11px] text-on-surface-muted">Rating</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                {reviewCount > 0 ? reviewCount : '—'}
              </span>
              <span className="text-[11px] text-on-surface-muted">Ulasan</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 px-1">
              <span
                className={`text-sm font-bold tabular-nums ${
                  isRental
                    ? rentalAvailable
                      ? 'text-success'
                      : 'text-error'
                    : 'text-on-surface'
                }`}
              >
                {product.type === 'digital'
                  ? 'Instan'
                  : isRental
                  ? rentalAvailable
                    ? `${product.stock} set`
                    : 'Penuh'
                  : `${product.stock}`}
              </span>
              <span className="text-[11px] text-on-surface-muted">
                {product.type === 'digital'
                  ? 'Akses'
                  : product.type === 'service'
                  ? 'Slot'
                  : isRental
                  ? 'Sewa'
                  : 'Stok'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-mono text-2xl sm:text-3xl font-bold text-primary lg:text-on-surface tabular-nums">
              {formatRupiah(product.price)}
            </p>
            {discountPct > 0 && product.compareAtPrice && (
              <>
                <p className="font-mono text-base text-on-surface-muted line-through tabular-nums">
                  {formatRupiah(product.compareAtPrice)}
                </p>
                <span className="text-xs font-semibold text-primary">
                  Hemat {discountPct}%
                </span>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-surface-muted border border-outline p-4">
            <p className="text-xs font-semibold text-on-surface mb-1.5">Deskripsi Produk</p>
            <p className="text-sm sm:text-[15px] text-on-surface-muted leading-relaxed">
              {product.description || 'Produk berkualitas resmi dari katalog BizPrint.'}
            </p>
          </div>

          {availableSizes.length > 0 && (
            <div className="pt-1">
              <p className="text-xs font-semibold text-on-surface mb-2">Ukuran Tersedia</p>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((sz) => (
                  <span
                    key={sz}
                    className="px-3 py-1 rounded-full bg-secondary border border-outline text-xs font-semibold text-on-surface"
                  >
                    {sz}
                  </span>
                ))}
              </div>
            </div>
          )}

          {remainingSpecs && (
            <div className="py-4 border-y border-outline text-sm text-on-surface-muted">
              <p className="text-xs font-semibold text-on-surface mb-1">Spesifikasi &amp; Detail</p>
              <p>{remainingSpecs}</p>
            </div>
          )}

          {/* Quantity Stepper — Circular tactile buttons matching reference */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-on-surface">Jumlah</span>
              <div className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Kurangi jumlah"
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  className="w-10 h-10 rounded-full border border-outline-strong bg-surface flex items-center justify-center text-base font-semibold text-on-surface hover:bg-secondary active:scale-95 transition-all cursor-pointer"
                >
                  -
                </button>
                <span className="w-7 text-center font-mono text-sm font-semibold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Tambah jumlah"
                  onClick={() => setQty((prev) => Math.min(99, prev + 1))}
                  className="w-10 h-10 rounded-full border border-brand-orange/50 bg-primary-container/50 flex items-center justify-center text-base font-semibold text-primary hover:bg-primary-container active:scale-95 transition-all cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-on-surface-muted">Total</p>
              <p className="font-mono text-lg font-bold text-on-surface tabular-nums">
                {formatRupiah(subtotal)}
              </p>
            </div>
          </div>

          {/* Dual CTA: Direct Cart + WhatsApp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={isRental && !rentalAvailable}
              onClick={handleAdd}
              className={`inline-flex items-center justify-center gap-2 px-6 min-h-[48px] py-3 rounded-full lg:rounded-lg text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap ${
                isRental && !rentalAvailable
                  ? 'bg-secondary text-on-surface-muted border border-outline cursor-not-allowed'
                  : 'bg-brand-orange text-on-brand-orange hover:bg-brand-orange-hover shadow-[0_8px_20px_rgba(249,115,22,0.28)] lg:shadow-none cursor-pointer'
              }`}
            >
              {isRental && !rentalAvailable ? (
                <span>Booking Penuh</span>
              ) : addedFeedback ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Ditambahkan</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah ke Keranjang</span>
                </>
              )}
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] py-3 rounded-full lg:rounded-lg bg-ink text-on-ink text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-brand-orange" aria-hidden="true" />
              <span>Pesan via WhatsApp</span>
            </a>
          </div>
        </section>
      </div>

      {/* Buyer Reviews Section */}
      <section className="px-5 lg:px-0 mt-6 lg:mt-12">
        <div className="rounded-2xl border border-outline bg-surface p-5 sm:p-6 flex flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline">
            <div>
              <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
                <span>Ulasan Pembeli</span>
              </h2>
              <p className="text-xs text-on-surface-muted mt-0.5">
                Rating asli dari transaksi yang telah selesai di {settings.storeName}.
              </p>
            </div>
            {ratingVal > 0 && (
              <div className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-on-surface tabular-nums">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" aria-hidden="true" />
                <span>{ratingVal.toFixed(1)}</span>
                <span className="text-xs font-normal text-on-surface-muted">
                  ({reviewCount} ulasan)
                </span>
              </div>
            )}
          </header>

          {loadingReviews ? (
            <div className="p-4 rounded-xl bg-surface-muted border border-outline text-xs text-on-surface-muted animate-pulse">
              Memuat ulasan pembeli...
            </div>
          ) : reviews.length === 0 ? (
            <div className="p-5 rounded-xl bg-surface-muted border border-outline text-center text-xs text-on-surface-muted">
              Belum ada ulasan tertulis untuk produk ini. Setelah pesanan Anda selesai, Anda dapat memberi rating di halaman Lacak Pesanan.
            </div>
          ) : (
            <ul className="divide-y divide-outline">
              {reviews.map((rev) => (
                <li key={rev.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-on-surface">
                        {rev.reviewerName}
                      </span>
                      <span className="inline-flex items-center gap-0.5" aria-label={`Rating ${rev.rating} dari 5`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= rev.rating
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-outline-strong'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                    </div>
                    <span className="text-[11px] text-on-surface-muted">
                      {formatDateTimeId(rev.createdAt)}
                    </span>
                  </div>
                  {rev.comment && (
                    <p className="text-sm text-on-surface-muted leading-relaxed">
                      {rev.comment}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
