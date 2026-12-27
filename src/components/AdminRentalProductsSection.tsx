import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shirt,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  BIZPRINT_IMAGES,
  CLOTHING_SIZE_OPTIONS,
  IMAGE_PRESETS,
  formatRupiah,
  generateProductSku,
  getDiscountPercent,
  parseSizesFromSpecs,
  stripSizesFromSpecs,
} from '../lib/constants';
import { deleteProduct, saveProduct } from '../lib/storeService';
import type { Category, Product } from '../types';
import { ProductImagePicker } from './ProductImagePicker';
import { SafeImage } from './SafeImage';

interface AdminRentalProductsSectionProps {
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
  onCreateBookingForProduct: (product: Product) => void;
}

export function AdminRentalProductsSection({
  products,
  categories,
  onRefresh,
  onCreateBookingForProduct,
}: AdminRentalProductsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Detail modal state
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  // Add / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [compareAtPrice, setCompareAtPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [extraSpecs, setExtraSpecs] = useState('Durasi sewa 3 hari · Termasuk dry clean · Deposit Rp 150.000');
  const [rating, setRating] = useState('4.9');
  const [reviewCount, setReviewCount] = useState('0');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(BIZPRINT_IMAGES.sewaBaju);
  const [active, setActive] = useState(true);
  const [skuAuto, setSkuAuto] = useState(true);
  const [skuSuffix, setSkuSuffix] = useState('');
  const [saving, setSaving] = useState(false);

  const defaultRentalCategory = useMemo(() => {
    return (
      categories.find(
        (c) =>
          c.id === 'cat-sewa-baju' ||
          c.name.toLowerCase().includes('sewa') ||
          c.name.toLowerCase().includes('baju') ||
          c.name.toLowerCase().includes('kostum')
      ) || categories.find((c) => c.type === 'physical')
    );
  }, [categories]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const hay = `${p.name} ${p.sku || ''} ${p.description || ''} ${p.specs || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, searchQuery]);

  const toggleSize = (sz: string) => {
    setSizes((prev) =>
      prev.includes(sz) ? prev.filter((item) => item !== sz) : [...prev, sz]
    );
  };

  const existingSkus = useMemo(
    () =>
      products
        .filter((p) => p.id !== editingId)
        .map((p) => p.sku || '')
        .filter(Boolean),
    [products, editingId]
  );

  const buildRentalSku = (itemName: string, reuseSuffix?: string) => {
    const next = generateProductSku({
      type: 'physical',
      name: itemName,
      categoryId: defaultRentalCategory?.id || 'cat-sewa-baju',
      categoryName: defaultRentalCategory?.name || 'Sewa Baju & Kostum',
      isRental: true,
      existingSkus,
      reuseSuffix,
    });
    return { sku: next, suffix: next.split('-').pop() || '' };
  };

  const handleRegenerateSku = () => {
    const generated = buildRentalSku(name);
    setSku(generated.sku);
    setSkuSuffix(generated.suffix);
    if (!editingId) setSkuAuto(true);
  };

  const openNewForm = () => {
    const initial = generateProductSku({
      type: 'physical',
      name: '',
      categoryId: defaultRentalCategory?.id || 'cat-sewa-baju',
      categoryName: defaultRentalCategory?.name || 'Sewa Baju & Kostum',
      isRental: true,
      existingSkus: products.map((p) => p.sku || '').filter(Boolean),
    });
    setEditingId(null);
    setName('');
    setSku(initial);
    setSkuSuffix(initial.split('-').pop() || '');
    setSkuAuto(true);
    setPrice('');
    setCompareAtPrice('');
    setStock('10');
    setSizes(['S', 'M', 'L', 'XL']);
    setExtraSpecs('Durasi sewa 3 hari · Termasuk dry clean · Deposit Rp 150.000');
    setRating('4.9');
    setReviewCount('0');
    setDescription('');
    setImageUrl(BIZPRINT_IMAGES.sewaBaju);
    setActive(true);
    setError('');
    setNotice('');
    setFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    const parsedSizes = parseSizesFromSpecs(product.specs);
    setEditingId(product.id);
    setName(product.name);
    setSku(product.sku || '');
    setSkuSuffix('');
    setSkuAuto(false);
    setPrice(String(product.price));
    setCompareAtPrice(product.compareAtPrice ? String(product.compareAtPrice) : '');
    setStock(String(product.stock));
    setSizes(parsedSizes.length > 0 ? parsedSizes : ['All Size']);
    setExtraSpecs(stripSizesFromSpecs(product.specs));
    setRating(product.rating ? String(product.rating) : '0');
    setReviewCount(product.reviewCount ? String(product.reviewCount) : '0');
    setDescription(product.description || '');
    setImageUrl(product.imageUrl || BIZPRINT_IMAGES.sewaBaju);
    setActive(product.active);
    setError('');
    setNotice('');
    setDetailProduct(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!name.trim()) {
      setError('Nama baju / kostum wajib diisi.');
      return;
    }
    const cleanPrice = Math.max(0, Number(price) || 0);
    if (cleanPrice <= 0) {
      setError('Harga sewa wajib lebih dari Rp 0.');
      return;
    }
    const selectedSizes = sizes.length > 0 ? sizes : ['All Size'];
    const sizePart = `Ukuran: ${selectedSizes.join(', ')}`;
    const restPart = extraSpecs.trim();
    const combinedSpecs = restPart ? `${sizePart} · ${restPart}` : sizePart;
    const finalSku = sku.trim() || buildRentalSku(name.trim()).sku;

    setSaving(true);
    try {
      await saveProduct(
        {
          name: name.trim(),
          sku: finalSku.toUpperCase(),
          categoryId: defaultRentalCategory?.id || 'cat-sewa-baju',
          categoryName: defaultRentalCategory?.name || 'Sewa Baju & Kostum',
          type: 'physical',
          price: cleanPrice,
          compareAtPrice: Math.max(0, Number(compareAtPrice) || 0),
          rating: Math.min(5, Math.max(0, Number(rating) || 0)),
          reviewCount: Math.max(0, Math.round(Number(reviewCount) || 0)),
          stock: Math.max(0, Math.round(Number(stock) || 0)),
          active,
          description: description.trim(),
          specs: combinedSpecs.slice(0, 400),
          imageUrl: imageUrl.trim() || BIZPRINT_IMAGES.sewaBaju,
        },
        editingId || undefined
      );
      setFormOpen(false);
      setNotice(
        editingId
          ? `Produk baju "${name.trim()}" berhasil diperbarui.`
          : `Produk baju "${name.trim()}" berhasil ditambahkan ke katalog.`
      );
      await onRefresh();
    } catch {
      setError('Gagal menyimpan produk baju. Periksa koneksi Anda lalu coba kembali.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    setBusyId(product.id);
    setError('');
    setNotice('');
    try {
      await deleteProduct(product.id, product.name);
      if (detailProduct?.id === product.id) setDetailProduct(null);
      setNotice(`Produk "${product.name}" dihapus dari katalog.`);
      await onRefresh();
    } catch {
      setError('Gagal menghapus produk baju.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <section className="bg-surface rounded-xl border border-outline p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama baju, SKU, ukuran, deskripsi..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Produk Baju</span>
        </button>
      </section>

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm"
        >
          {error}
        </div>
      )}

      {/* Add / Edit Clothing Product Form */}
      {formOpen && (
        <section className="bg-surface rounded-xl border border-outline p-5 sm:p-6 flex flex-col gap-5">
          <header className="flex items-center justify-between pb-3 border-b border-outline">
            <h2 className="text-base font-semibold text-on-surface">
              {editingId ? 'Edit Produk Baju / Kostum' : 'Tambah Produk Baju / Kostum Baru'}
            </h2>
            <button
              type="button"
              aria-label="Tutup form"
              onClick={() => setFormOpen(false)}
              className="p-1.5 rounded-lg bg-secondary text-on-secondary hover:bg-outline cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Nama Baju / Kostum</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!editingId && skuAuto) {
                    const next = buildRentalSku(val, skuSuffix);
                    setSku(next.sku);
                    setSkuSuffix(next.suffix);
                  }
                }}
                placeholder="Contoh: Kebaya Brokat Sage + Kain Lilit"
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="rental-sku-input" className="text-xs font-medium text-on-surface">
                SKU / Kode Baju (Otomatis)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="rental-sku-input"
                  type="text"
                  value={sku}
                  onChange={(e) => {
                    setSku(e.target.value);
                    setSkuAuto(false);
                  }}
                  placeholder="BP-SWA-KBS-4K9M"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono uppercase text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRegenerateSku}
                  title="Generate SKU baju baru"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-outline-strong bg-surface text-on-surface text-xs font-semibold hover:bg-surface-muted whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Acak</span>
                </button>
              </div>
              <p className="text-[11px] text-on-surface-muted">
                Otomatis: <span className="font-mono font-semibold">SWA</span> + inisial nama baju + kode huruf &amp; angka unik
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Harga Sewa (Rp)</span>
                <input
                  type="number"
                  required
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="275000"
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Harga Coret (Opsional)</span>
                <input
                  type="number"
                  min="0"
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  placeholder="350000"
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Stok (Set)</span>
                <input
                  type="number"
                  required
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="px-3 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Rating</span>
                <input
                  type="number"
                  min="0"
                  max="5"
                  step="0.1"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="px-3 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Ulasan</span>
                <input
                  type="number"
                  min="0"
                  value={reviewCount}
                  onChange={(e) => setReviewCount(e.target.value)}
                  className="px-3 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:outline-none"
                />
              </label>
            </div>

            {/* Ukuran Tersedia Multi-Select */}
            <div className="md:col-span-2 flex flex-col gap-2">
              <span className="text-xs font-medium text-on-surface">Ukuran Tersedia</span>
              <div className="flex flex-wrap gap-2">
                {CLOTHING_SIZE_OPTIONS.map((sz) => {
                  const selected = sizes.includes(sz);
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => toggleSize(sz)}
                      className={`px-3.5 min-h-[36px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-ink text-on-ink border-ink'
                          : 'bg-surface text-on-surface border-outline-strong hover:bg-secondary'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Deskripsi Produk Baju</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan model, bahan kain, kelengkapan aksesori/selendang, dan panduan perawatan."
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Durasi &amp; Ketentuan Sewa</span>
              <input
                type="text"
                value={extraSpecs}
                onChange={(e) => setExtraSpecs(e.target.value)}
                placeholder="Durasi sewa 3 hari · Termasuk dry clean · Deposit Rp 150.000"
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:outline-none"
              />
            </label>

            {/* Foto Produk + Upload Galeri & Live Preview */}
            <ProductImagePicker
              label="Foto Produk Baju"
              value={imageUrl}
              onChange={setImageUrl}
              presets={IMAGE_PRESETS.slice(0, 4)}
              fallbackLabel={name || 'Baju'}
            />

            <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-outline">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded accent-orange-600"
                />
                <span>Tampilkan aktif di katalog publik</span>
              </label>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 min-h-[40px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Produk Baju'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Product Cards Grid */}
      {filtered.length === 0 ? (
        <section className="rounded-xl border border-outline bg-surface p-10 text-center flex flex-col items-center gap-3">
          <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
            <Shirt className="w-6 h-6" aria-hidden="true" />
          </span>
          <h2 className="text-sm font-semibold text-on-surface">
            Belum ada produk baju / kostum
          </h2>
          <p className="text-xs text-on-surface-muted max-w-sm">
            Tambahkan koleksi kebaya, jas, atau kostum sewa lengkap dengan foto, ukuran, harga, dan deskripsi.
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((product) => {
            const discountPct = getDiscountPercent(product.price, product.compareAtPrice);
            const productSizes = parseSizesFromSpecs(product.specs);
            return (
              <article
                key={product.id}
                className="group rounded-2xl border border-outline bg-surface overflow-hidden flex flex-col hover:border-outline-strong transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setDetailProduct(product)}
                  className="relative aspect-[4/3] w-full bg-secondary overflow-hidden text-left cursor-pointer"
                >
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.name}
                    fallbackLabel={product.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  {discountPct > 0 && (
                    <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-brand-orange text-on-brand-orange font-mono text-[11px] font-bold">
                      -{discountPct}%
                    </span>
                  )}
                  <span
                    className={`absolute top-3 right-3 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      product.active
                        ? 'bg-ink/85 text-on-ink'
                        : 'bg-surface/90 text-on-surface-muted'
                    }`}
                  >
                    {product.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </button>

                <div className="p-4 flex flex-col gap-2.5 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-muted">
                    <span className="font-mono">{product.sku || 'TANPA-SKU'}</span>
                    {product.rating && product.rating > 0 ? (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-on-surface">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                        {product.rating.toFixed(1)}
                        {product.reviewCount ? ` (${product.reviewCount})` : ''}
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailProduct(product)}
                    className="text-left text-sm font-bold text-on-surface hover:text-primary line-clamp-2 cursor-pointer"
                  >
                    {product.name}
                  </button>

                  <p className="text-xs text-on-surface-muted line-clamp-2 leading-relaxed">
                    {product.description || 'Belum ada deskripsi produk.'}
                  </p>

                  {/* Available Sizes */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] font-medium text-on-surface-muted">Ukuran:</span>
                    {(productSizes.length > 0 ? productSizes : ['All Size']).map((sz) => (
                      <span
                        key={sz}
                        className="px-2 py-0.5 rounded bg-secondary text-on-surface text-[11px] font-semibold"
                      >
                        {sz}
                      </span>
                    ))}
                  </div>

                  <div className="mt-auto pt-3 border-t border-outline flex items-end justify-between gap-2">
                    <div>
                      {discountPct > 0 && product.compareAtPrice && (
                        <p className="font-mono text-[11px] text-on-surface-muted line-through tabular-nums leading-none mb-0.5">
                          {formatRupiah(product.compareAtPrice)}
                        </p>
                      )}
                      <p className="font-mono text-base font-bold text-on-surface tabular-nums">
                        {formatRupiah(product.price)}
                      </p>
                      <p className="text-[11px] text-on-surface-muted tabular-nums">
                        Stok: {product.stock} set
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Lihat detail ${product.name}`}
                        onClick={() => setDetailProduct(product)}
                        className="p-2 rounded-lg border border-outline-strong bg-surface text-on-surface hover:bg-secondary cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${product.name}`}
                        onClick={() => openEditForm(product)}
                        className="p-2 rounded-lg border border-outline-strong bg-surface text-on-surface hover:bg-secondary cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${product.name}`}
                        disabled={busyId === product.id}
                        onClick={() => void handleDelete(product)}
                        className="p-2 rounded-lg border border-outline-strong bg-surface text-error hover:bg-error-container cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Product Detail Modal */}
      {detailProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${detailProduct.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
        >
          <div className="bg-surface rounded-2xl border border-outline shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="relative aspect-[16/10] w-full bg-secondary overflow-hidden">
              <SafeImage
                src={detailProduct.imageUrl}
                alt={detailProduct.name}
                fallbackLabel={detailProduct.name}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Tutup detail produk"
                onClick={() => setDetailProduct(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-ink/80 text-on-ink flex items-center justify-center hover:bg-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              {getDiscountPercent(detailProduct.price, detailProduct.compareAtPrice) > 0 && (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-brand-orange text-on-brand-orange font-mono text-xs font-bold">
                  Hemat {getDiscountPercent(detailProduct.price, detailProduct.compareAtPrice)}%
                </span>
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-muted">
                <span className="font-mono">
                  {detailProduct.sku || 'TANPA-SKU'} · {detailProduct.categoryName || 'Sewa Baju & Kostum'}
                </span>
                <span className={detailProduct.active ? 'text-success font-semibold' : 'font-semibold'}>
                  {detailProduct.active ? 'Aktif di Katalog' : 'Nonaktif'}
                </span>
              </div>

              <h2 className="text-xl font-bold text-on-surface">{detailProduct.name}</h2>

              {detailProduct.rating && detailProduct.rating > 0 ? (
                <div className="flex items-center gap-2 text-xs">
                  <div className="inline-flex items-center gap-0.5" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${
                          n <= Math.round(detailProduct.rating || 0)
                            ? 'text-amber-500 fill-amber-500'
                            : 'text-outline-strong'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-mono font-semibold text-on-surface">
                    {detailProduct.rating.toFixed(1)}
                  </span>
                  <span className="text-on-surface-muted">
                    ({detailProduct.reviewCount || 0} ulasan)
                  </span>
                </div>
              ) : null}

              <div className="flex flex-wrap items-baseline gap-3">
                <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
                  {formatRupiah(detailProduct.price)}
                </p>
                {getDiscountPercent(detailProduct.price, detailProduct.compareAtPrice) > 0 &&
                  detailProduct.compareAtPrice && (
                    <p className="font-mono text-sm text-on-surface-muted line-through tabular-nums">
                      {formatRupiah(detailProduct.compareAtPrice)}
                    </p>
                  )}
                <span className="text-xs text-on-surface-muted ml-auto">
                  Stok tersedia: <strong className="font-mono text-on-surface">{detailProduct.stock} set</strong>
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold text-on-surface mb-1.5">Ukuran Tersedia</p>
                <div className="flex flex-wrap gap-2">
                  {(parseSizesFromSpecs(detailProduct.specs).length > 0
                    ? parseSizesFromSpecs(detailProduct.specs)
                    : ['All Size']
                  ).map((sz) => (
                    <span
                      key={sz}
                      className="px-3 py-1 rounded-lg bg-secondary border border-outline text-xs font-semibold text-on-surface"
                    >
                      {sz}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-surface-muted border border-outline p-4">
                <p className="text-xs font-semibold text-on-surface mb-1">Deskripsi Produk</p>
                <p className="text-sm text-on-surface-muted leading-relaxed">
                  {detailProduct.description || 'Belum ada deskripsi produk.'}
                </p>
              </div>

              {stripSizesFromSpecs(detailProduct.specs) && (
                <div className="text-xs text-on-surface-muted">
                  <span className="font-semibold text-on-surface">Ketentuan Sewa: </span>
                  {stripSizesFromSpecs(detailProduct.specs)}
                </div>
              )}

              <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-3 border-t border-outline">
                <button
                  type="button"
                  onClick={() => openEditForm(detailProduct)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit Produk Baju</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailProduct;
                    setDetailProduct(null);
                    onCreateBookingForProduct(target);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Catat Booking Sewa</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
