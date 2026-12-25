import { FormEvent, useMemo, useState } from 'react';
import {
  FolderPlus,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import {
  IMAGE_PRESETS,
  PRODUCT_TYPE_SHORT,
  SAMPLE_SEED_PRODUCTS,
  formatRupiah,
  getDiscountPercent,
  slugify,
} from '../lib/constants';
import {
  createCategory,
  deleteCategory,
  deleteProduct,
  saveProduct,
} from '../lib/storeService';
import type { Category, Product, ProductType } from '../types';
import { SafeImage } from './SafeImage';

interface AdminProductsTabProps {
  mode: 'products' | 'categories';
  products: Product[];
  categories: Category[];
  seeding: boolean;
  onSeedCatalog: () => Promise<{ categoriesAdded: number; productsAdded: number }>;
  onRefresh: () => Promise<void>;
  onSwitchMode: (mode: 'products' | 'categories') => void;
}

export function AdminProductsTab({
  mode,
  products,
  categories,
  seeding,
  onSeedCatalog,
  onRefresh,
  onSwitchMode,
}: AdminProductsTabProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Product form state
  const [productPanelOpen, setProductPanelOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pType, setPType] = useState<ProductType>('physical');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pCompareAtPrice, setPCompareAtPrice] = useState('');
  const [pRating, setPRating] = useState('4.9');
  const [pReviewCount, setPReviewCount] = useState('0');
  const [pStock, setPStock] = useState('10');
  const [pActive, setPActive] = useState(true);
  const [pDesc, setPDesc] = useState('');
  const [pSpecs, setPSpecs] = useState('');
  const [pImageUrl, setPImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [savingProduct, setSavingProduct] = useState(false);

  // Category form state
  const [catPanelOpen, setCatPanelOpen] = useState(mode === 'categories' && categories.length === 0);
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<ProductType>('physical');
  const [cDesc, setCDesc] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku || ''} ${p.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, typeFilter, searchQuery]);

  const missingSamplesCount = useMemo(() => {
    const existingMap = new Map(products.map((p) => [p.id, p]));
    return SAMPLE_SEED_PRODUCTS.filter((p) => {
      const existing = existingMap.get(p.id);
      return !existing || (!existing.compareAtPrice && !existing.rating);
    }).length;
  }, [products]);

  const handleLoadSamples = async () => {
    setError('');
    setNotice('');
    try {
      const res = await onSeedCatalog();
      if (res.productsAdded === 0 && res.categoriesAdded === 0) {
        setNotice('Semua contoh produk sudah tersedia di katalog.');
      } else {
        setNotice(
          `${res.productsAdded} produk contoh & ${res.categoriesAdded} kategori baru berhasil ditambahkan.`
        );
      }
    } catch {
      setError('Gagal memuat produk contoh.');
    }
  };

  const openNewProduct = () => {
    setEditingProductId(null);
    setPName('');
    setPSku('');
    setPType('physical');
    setPCategoryId(categories[0]?.id || '');
    setPPrice('');
    setPCompareAtPrice('');
    setPRating('4.9');
    setPReviewCount('0');
    setPStock('25');
    setPActive(true);
    setPDesc('');
    setPSpecs('');
    setPImageUrl(IMAGE_PRESETS[0].url);
    setError('');
    setProductPanelOpen(true);
    onSwitchMode('products');
  };

  const openEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setPName(product.name);
    setPSku(product.sku || '');
    setPType(product.type);
    setPCategoryId(product.categoryId || '');
    setPPrice(String(product.price));
    setPCompareAtPrice(product.compareAtPrice ? String(product.compareAtPrice) : '');
    setPRating(product.rating ? String(product.rating) : '0');
    setPReviewCount(product.reviewCount ? String(product.reviewCount) : '0');
    setPStock(String(product.stock));
    setPActive(product.active);
    setPDesc(product.description || '');
    setPSpecs(product.specs || '');
    setPImageUrl(product.imageUrl || IMAGE_PRESETS[0].url);
    setError('');
    setProductPanelOpen(true);
    onSwitchMode('products');
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!pName.trim()) {
      setError('Nama produk wajib diisi.');
      return;
    }
    setSavingProduct(true);
    try {
      const cat = categories.find((c) => c.id === pCategoryId);
      await saveProduct(
        {
          name: pName.trim(),
          sku: pSku.trim(),
          categoryId: cat?.id || '',
          categoryName: cat?.name || '',
          type: pType,
          price: Number(pPrice) || 0,
          compareAtPrice: Number(pCompareAtPrice) || 0,
          rating: Math.min(5, Math.max(0, Number(pRating) || 0)),
          reviewCount: Math.max(0, Math.round(Number(pReviewCount) || 0)),
          stock: Number(pStock) || 0,
          active: pActive,
          description: pDesc.trim(),
          specs: pSpecs.trim(),
          imageUrl: pImageUrl.trim(),
        },
        editingProductId || undefined
      );
      setProductPanelOpen(false);
      setNotice(editingProductId ? 'Produk berhasil diperbarui.' : 'Produk baru berhasil ditambahkan.');
      await onRefresh();
    } catch {
      setError('Gagal menyimpan produk. Periksa isian Anda.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setError('');
    setNotice('');
    try {
      await deleteProduct(product.id, product.name);
      setNotice(`Produk "${product.name}" dihapus.`);
      await onRefresh();
    } catch {
      setError('Gagal menghapus produk.');
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!cName.trim()) {
      setError('Nama kategori wajib diisi.');
      return;
    }
    setSavingCat(true);
    try {
      await createCategory({
        name: cName.trim(),
        slug: slugify(cName),
        type: cType,
        description: cDesc.trim(),
      });
      setCName('');
      setCDesc('');
      setCatPanelOpen(false);
      setNotice('Kategori baru berhasil ditambahkan.');
      await onRefresh();
    } catch {
      setError('Gagal menambahkan kategori.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    setError('');
    setNotice('');
    try {
      await deleteCategory(cat.id, cat.name);
      setNotice(`Kategori "${cat.name}" dihapus.`);
      await onRefresh();
    } catch {
      setError('Gagal menghapus kategori.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            {mode === 'categories' ? 'Manajemen Kategori' : 'Produk & Kategori'}
          </h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Kelola produk fisik, produk digital, dan layanan jasa dalam satu katalog BizPrint.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {missingSamplesCount > 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleLoadSamples()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-container text-on-primary-container border border-outline text-xs font-semibold hover:opacity-90 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {seeding ? 'Memuat...' : `Muat Contoh (${missingSamplesCount})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onSwitchMode('categories');
              setCatPanelOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface text-on-surface border border-outline-strong text-xs font-semibold hover:bg-surface-muted whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Kategori</span>
          </button>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </header>

      {/* Switcher */}
      <div className="inline-flex w-fit items-center gap-1 p-1 bg-surface rounded-lg border border-outline">
        <button
          type="button"
          onClick={() => onSwitchMode('products')}
          className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'products' ? 'bg-ink text-on-ink' : 'text-on-surface-muted hover:text-on-surface'
          }`}
        >
          Produk ({products.length})
        </button>
        <button
          type="button"
          onClick={() => onSwitchMode('categories')}
          className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
            mode === 'categories' ? 'bg-ink text-on-ink' : 'text-on-surface-muted hover:text-on-surface'
          }`}
        >
          Kategori ({categories.length})
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm"
        >
          {notice}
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

      {mode === 'products' ? (
        <>
          {/* Inline Add/Edit Product Panel */}
          {productPanelOpen && (
            <section className="bg-surface rounded-xl border border-outline p-6 flex flex-col gap-5">
              <header className="flex items-center justify-between pb-3 border-b border-outline">
                <h2 className="text-base font-semibold text-on-surface">
                  {editingProductId ? 'Edit Produk' : 'Tambah Produk Baru'}
                </h2>
                <button
                  type="button"
                  aria-label="Tutup form"
                  onClick={() => setProductPanelOpen(false)}
                  className="p-1.5 rounded-lg bg-secondary text-on-secondary hover:bg-outline cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </header>

              <form onSubmit={handleSaveProduct} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Nama Produk</span>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Contoh: Kartu Nama Premium"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Tipe Produk</span>
                  <select
                    value={pType}
                    onChange={(e) => setPType(e.target.value as ProductType)}
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm bg-surface focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  >
                    <option value="physical">Produk Fisik</option>
                    <option value="digital">Produk Digital</option>
                    <option value="service">Layanan / Jasa</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Kategori</span>
                  <select
                    value={pCategoryId}
                    onChange={(e) => setPCategoryId(e.target.value)}
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm bg-surface focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  >
                    <option value="">Tanpa kategori</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">SKU / Kode Produk</span>
                  <input
                    type="text"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="BP-CARD-310"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm font-mono focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Harga Jual (Rp)</span>
                  <input
                    type="number"
                    required
                    min="0"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    placeholder="85000"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm font-mono tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">
                    Harga Coret / Asli (Rp, Opsional)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={pCompareAtPrice}
                    onChange={(e) => setPCompareAtPrice(e.target.value)}
                    placeholder="115000"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm font-mono tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-on-surface">Rating (0–5)</span>
                    <input
                      type="number"
                      min="0"
                      max="5"
                      step="0.1"
                      value={pRating}
                      onChange={(e) => setPRating(e.target.value)}
                      placeholder="4.9"
                      className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm font-mono tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-on-surface">Jumlah Ulasan</span>
                    <input
                      type="number"
                      min="0"
                      value={pReviewCount}
                      onChange={(e) => setPReviewCount(e.target.value)}
                      placeholder="64"
                      className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm font-mono tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Stok / Slot</span>
                  <input
                    type="number"
                    required
                    min="0"
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    placeholder="100"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm font-mono tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <label className="md:col-span-2 flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Deskripsi</span>
                  <textarea
                    rows={3}
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    placeholder="Jelaskan keunggulan bahan, isi paket, atau proses pengerjaan."
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <label className="md:col-span-2 flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Spesifikasi Singkat</span>
                  <input
                    type="text"
                    value={pSpecs}
                    onChange={(e) => setPSpecs(e.target.value)}
                    placeholder="Contoh: Art Carton 310gsm · Cetak 2 sisi · Isi 100 lembar"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <div className="md:col-span-2 flex flex-col gap-2">
                  <span className="text-xs font-medium text-on-surface">Foto Produk</span>
                  <div className="flex flex-wrap gap-2">
                    {IMAGE_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setPImageUrl(preset.url)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          pImageUrl === preset.url
                            ? 'border-brand-orange bg-primary-container text-on-primary-container'
                            : 'border-outline bg-surface text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    placeholder="URL gambar produk"
                    className="px-3.5 py-2 rounded-lg border border-outline-strong text-xs font-mono"
                  />
                </div>
                <div className="md:col-span-2 flex items-center justify-between pt-2 border-t border-outline">
                  <label className="inline-flex items-center gap-2 text-sm text-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pActive}
                      onChange={(e) => setPActive(e.target.checked)}
                      className="rounded accent-orange-600"
                    />
                    <span>Tampilkan aktif di katalog publik</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingProduct}
                    className="px-5 py-2.5 rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
                  >
                    {savingProduct ? 'Menyimpan...' : 'Simpan Produk'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Filter Bar */}
          <section className="bg-surface rounded-xl border border-outline p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Semua (${products.length})` },
                  { id: 'physical', label: 'Fisik' },
                  { id: 'digital', label: 'Digital' },
                  { id: 'service', label: 'Jasa' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    typeFilter === tab.id
                      ? 'bg-ink text-on-ink'
                      : 'bg-secondary text-on-secondary hover:bg-outline'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk atau SKU..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-strong text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </div>
          </section>

          {/* Products Mobile Cards (< md) */}
          <section className="md:hidden flex flex-col gap-3">
            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-outline bg-surface p-8 text-center flex flex-col items-center gap-2.5">
                <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                  <PackageOpen className="w-6 h-6" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold text-on-surface">
                  Belum ada produk terdaftar
                </h2>
                <p className="text-xs text-on-surface-muted">
                  Tambahkan produk fisik, produk digital, atau jasa pertama Anda agar langsung tampil di katalog BizPrint.
                </p>
              </div>
            ) : (
              filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-on-surface break-words">
                        {product.name}
                      </p>
                      <p className="text-xs text-on-surface-muted mt-0.5">
                        {PRODUCT_TYPE_SHORT[product.type]} · {product.categoryName || 'Umum'}
                      </p>
                      {product.sku && (
                        <p className="font-mono text-[11px] text-on-surface-muted">{product.sku}</p>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        product.active ? 'text-success' : 'text-on-surface-muted'
                      }`}
                    >
                      {product.active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="pt-2.5 border-t border-outline flex items-center justify-between gap-3">
                    <div className="text-xs">
                      {getDiscountPercent(product.price, product.compareAtPrice) > 0 && product.compareAtPrice && (
                        <p className="font-mono text-[11px] text-on-surface-muted line-through tabular-nums leading-none mb-0.5">
                          {formatRupiah(product.compareAtPrice)}
                        </p>
                      )}
                      <p className="font-mono font-semibold text-on-surface tabular-nums">
                        {formatRupiah(product.price)}
                      </p>
                      <p className="text-on-surface-muted tabular-nums inline-flex items-center gap-1.5 mt-0.5">
                        <span>Stok: {product.stock}</span>
                        {product.rating && product.rating > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-on-surface">
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500" aria-hidden="true" />
                            {product.rating.toFixed(1)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Edit ${product.name}`}
                        onClick={() => openEditProduct(product)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface hover:bg-secondary cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${product.name}`}
                        onClick={() => void handleDeleteProduct(product)}
                        className="w-10 h-[38px] flex items-center justify-center rounded-lg border border-outline-strong text-error hover:bg-error-container cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>

          {/* Products Table (md+) */}
          <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
            <table className="w-full text-left border-collapse">
              <thead className="bg-secondary border-b border-outline">
                <tr>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Produk
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Tipe
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                    Harga
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                    Stok
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <div className="max-w-md mx-auto flex flex-col items-center gap-2.5">
                        <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                          <PackageOpen className="w-6 h-6" aria-hidden="true" />
                        </span>
                        <h2 className="text-sm font-semibold text-on-surface">
                          Belum ada produk terdaftar
                        </h2>
                        <p className="text-xs text-on-surface-muted">
                          Tambahkan produk fisik, produk digital, atau jasa pertama Anda agar langsung tampil di katalog BizPrint.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-surface-muted">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                            <SafeImage
                              src={product.imageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-on-surface truncate max-w-[240px]">
                              {product.name}
                            </p>
                            <p className="text-xs text-on-surface-muted truncate max-w-[240px]">
                              {product.description || product.categoryName || 'Umum'}
                            </p>
                            <p className="text-[11px] text-on-surface-muted font-mono inline-flex items-center gap-2 mt-0.5">
                              <span>{product.sku || '—'} · {product.categoryName || 'Umum'}</span>
                              {product.rating && product.rating > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-on-surface">
                                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" aria-hidden="true" />
                                  {product.rating.toFixed(1)}
                                  {product.reviewCount ? ` (${product.reviewCount})` : ''}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-on-surface whitespace-nowrap">
                        {PRODUCT_TYPE_SHORT[product.type]}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-on-surface text-right tabular-nums whitespace-nowrap">
                        {getDiscountPercent(product.price, product.compareAtPrice) > 0 && product.compareAtPrice && (
                          <div className="text-[10px] text-on-surface-muted line-through leading-none mb-0.5">
                            {formatRupiah(product.compareAtPrice)}
                          </div>
                        )}
                        <div className="font-semibold">{formatRupiah(product.price)}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-on-surface text-right tabular-nums">
                        {product.stock}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                        <span className={product.active ? 'text-success' : 'text-on-surface-muted'}>
                          {product.active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${product.name}`}
                            onClick={() => openEditProduct(product)}
                            className="p-1.5 rounded hover:bg-secondary text-on-surface-muted hover:text-on-surface cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Hapus ${product.name}`}
                            onClick={() => void handleDeleteProduct(product)}
                            className="p-1.5 rounded hover:bg-error-container text-on-surface-muted hover:text-error cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </>
      ) : (
        <div className="flex flex-col gap-5">
          {catPanelOpen && (
            <section className="bg-surface rounded-xl border border-outline p-4 sm:p-6 flex flex-col gap-4">
              <header className="flex items-center justify-between pb-3 border-b border-outline">
                <h2 className="text-base font-semibold text-on-surface">Tambah Kategori Baru</h2>
                <button
                  type="button"
                  onClick={() => setCatPanelOpen(false)}
                  className="p-2 rounded-lg bg-secondary text-on-secondary cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </header>
              <form onSubmit={handleSaveCategory} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Nama Kategori</span>
                  <input
                    type="text"
                    required
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="Contoh: Cetak Kemasan"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Tipe Utama</span>
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as ProductType)}
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm bg-surface"
                  >
                    <option value="physical">Fisik</option>
                    <option value="digital">Digital</option>
                    <option value="service">Jasa</option>
                  </select>
                </label>
                <label className="md:col-span-2 flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Deskripsi Singkat</span>
                  <input
                    type="text"
                    value={cDesc}
                    onChange={(e) => setCDesc(e.target.value)}
                    placeholder="Deskripsi singkat kategori untuk panduan internal."
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm"
                  />
                </label>
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingCat}
                    className="w-full sm:w-auto px-5 min-h-[44px] sm:min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
                  >
                    {savingCat ? 'Menyimpan...' : 'Simpan Kategori'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Categories Card List (Mobile) */}
          <section className="md:hidden flex flex-col gap-3">
            {categories.length === 0 ? (
              <div className="rounded-xl border border-outline bg-surface px-5 py-10 text-center flex flex-col items-center gap-2">
                <Tags className="w-7 h-7 text-on-surface-muted" aria-hidden="true" />
                <p className="text-sm font-semibold text-on-surface">Belum ada kategori</p>
                <p className="text-xs text-on-surface-muted">
                  Tambahkan kategori untuk mengelompokkan produk di halaman katalog.
                </p>
              </div>
            ) : (
              categories.map((cat) => (
                <article
                  key={cat.id}
                  className="rounded-xl border border-outline bg-surface p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-on-surface break-words">{cat.name}</p>
                    {cat.description && (
                      <p className="text-xs text-on-surface-muted mt-0.5 break-words">
                        {cat.description}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-on-surface-muted flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium text-on-surface">
                        {PRODUCT_TYPE_SHORT[cat.type]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono break-all">{cat.slug}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus ${cat.name}`}
                    onClick={() => void handleDeleteCategory(cat)}
                    className="w-10 h-10 shrink-0 flex items-center justify-center rounded-lg border border-outline-strong text-error hover:bg-error-container cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </article>
              ))
            )}
          </section>

          {/* Categories Table (md+) */}
          <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
            <table className="w-full text-left border-collapse">
              <thead className="bg-secondary border-b border-outline">
                <tr>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Kategori
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Slug
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Tipe
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {categories.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center">
                      <div className="max-w-sm mx-auto flex flex-col items-center gap-2">
                        <Tags className="w-7 h-7 text-on-surface-muted" aria-hidden="true" />
                        <p className="text-sm font-semibold text-on-surface">
                          Belum ada kategori
                        </p>
                        <p className="text-xs text-on-surface-muted">
                          Tambahkan kategori untuk mengelompokkan produk di halaman katalog.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-surface-muted">
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-on-surface">{cat.name}</p>
                        {cat.description && (
                          <p className="text-xs text-on-surface-muted">{cat.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-on-surface-muted">
                        {cat.slug}
                      </td>
                      <td className="px-4 py-3 text-xs text-on-surface">
                        {PRODUCT_TYPE_SHORT[cat.type]}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Hapus ${cat.name}`}
                          onClick={() => void handleDeleteCategory(cat)}
                          className="p-1.5 rounded hover:bg-error-container text-on-surface-muted hover:text-error cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}
