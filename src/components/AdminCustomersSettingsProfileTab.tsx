import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import {
  BIZPRINT_IMAGES,
  formatDateId,
  formatRupiah,
  formatWhatsAppLink,
} from '../lib/constants';
import {
  formatImageBytes,
  isSafeDisplayImageUrl,
  resizeAndCompressImage,
} from '../lib/imageUtils';
import {
  MAX_HERO_BANNERS,
  isSafeHttpUrl,
  saveHeroBanners,
  saveStoreSettings,
  updateAdminProfile,
} from '../lib/storeService';
import type {
  AdminUser,
  CustomerSummary,
  HeroBannerSlide,
  Order,
  StoreSettings,
} from '../types';
import { AdminBackupPanel } from './AdminBackupPanel';
import { CustomerHistoryModal } from './CustomerHistoryModal';
import { SafeImage } from './SafeImage';

// ---------- Customers Tab ----------
interface AdminCustomersTabProps {
  orders: Order[];
}

export function AdminCustomersTab({ orders }: AdminCustomersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(null);

  const { customers, ordersByCustomer } = useMemo(() => {
    const map = new Map<string, CustomerSummary>();
    const grouped = new Map<string, Order[]>();
    for (const order of orders) {
      const key = order.customerPhone.replace(/[^\d]/g, '') || order.customerName.toLowerCase();
      const bucket = grouped.get(key);
      if (bucket) bucket.push(order);
      else grouped.set(key, [order]);

      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: order.customerName,
          phone: order.customerPhone,
          address: order.customerAddress || '—',
          orderCount: 1,
          totalSpent: order.totalAmount,
          lastOrderCode: order.orderCode,
          lastOrderAt: order.createdAt,
        });
      } else {
        existing.orderCount += 1;
        existing.totalSpent += order.totalAmount;
        if (
          order.createdAt &&
          (!existing.lastOrderAt || order.createdAt.getTime() > existing.lastOrderAt.getTime())
        ) {
          existing.lastOrderAt = order.createdAt;
          existing.lastOrderCode = order.orderCode;
          if (order.customerAddress) existing.address = order.customerAddress;
        }
      }
    }
    const list = Array.from(map.values()).sort(
      (a, b) => (b.lastOrderAt?.getTime() || 0) - (a.lastOrderAt?.getTime() || 0)
    );
    return { customers: list, ordersByCustomer: grouped };
  }, [orders]);

  const selectedCustomer = useMemo(
    () => (selectedCustomerKey ? customers.find((c) => c.key === selectedCustomerKey) || null : null),
    [customers, selectedCustomerKey]
  );

  const selectedCustomerOrders = useMemo(
    () => (selectedCustomerKey ? ordersByCustomer.get(selectedCustomerKey) || [] : []),
    [ordersByCustomer, selectedCustomerKey]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">Daftar Pelanggan</h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Data pelanggan otomatis terkumpul saat pesanan dibuat melalui checkout langsung atau WhatsApp.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau nomor WhatsApp..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-strong text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
          />
        </div>
      </header>

      {/* Customers Mobile Cards (< md) */}
      <section className="md:hidden flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-outline bg-surface p-8 text-center flex flex-col items-center gap-2.5">
            <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
              <Users className="w-6 h-6" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold text-on-surface">Belum ada data pelanggan</h2>
            <p className="text-xs text-on-surface-muted">
              Pelanggan akan muncul di sini setelah melakukan checkout pertama.
            </p>
          </div>
        ) : (
          filtered.map((customer) => (
            <article
              key={customer.key}
              className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface truncate">{customer.name}</p>
                  <a
                    href={formatWhatsAppLink(customer.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs text-primary hover:underline"
                  >
                    {customer.phone}
                  </a>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {formatRupiah(customer.totalSpent)}
                  </p>
                  <p className="text-[11px] text-on-surface-muted tabular-nums">
                    {customer.orderCount} pesanan
                  </p>
                </div>
              </div>
              <p className="text-xs text-on-surface-muted break-words">{customer.address}</p>
              <div className="pt-2.5 border-t border-outline flex items-center justify-between gap-2">
                <p className="text-[11px] font-mono text-on-surface-muted truncate">
                  Terakhir: {formatDateId(customer.lastOrderAt)}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerKey(customer.key)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg bg-secondary border border-outline-strong text-xs font-semibold text-on-surface hover:bg-outline/60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Lihat Riwayat</span>
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
        <table className="w-full text-left border-collapse">
          <thead className="bg-secondary border-b border-outline">
            <tr>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Nama Pelanggan
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                WhatsApp
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Alamat
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Total Pesanan
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Terakhir Order
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-2.5">
                    <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                      <Users className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <h2 className="text-sm font-semibold text-on-surface">
                      Belum ada data pelanggan
                    </h2>
                    <p className="text-xs text-on-surface-muted">
                      Pelanggan akan muncul di sini setelah melakukan checkout pertama.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((customer) => (
                <tr key={customer.key} className="hover:bg-surface-muted">
                  <td className="px-4 py-3 text-sm font-semibold text-on-surface">
                    {customer.name}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <a
                      href={formatWhatsAppLink(customer.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {customer.phone}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-xs text-on-surface-muted max-w-[260px] truncate">
                    {customer.address}
                  </td>
                  <td className="px-4 py-3 text-xs text-right tabular-nums whitespace-nowrap">
                    <span className="font-mono font-semibold text-on-surface">
                      {formatRupiah(customer.totalSpent)}
                    </span>
                    <span className="text-on-surface-muted ml-1">
                      ({customer.orderCount}x)
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-on-surface-muted text-right whitespace-nowrap">
                    {formatDateId(customer.lastOrderAt)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerKey(customer.key)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg bg-secondary border border-outline-strong text-xs font-semibold text-on-surface hover:bg-outline/60 transition-colors cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      <span>Lihat Riwayat</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      <CustomerHistoryModal
        customer={selectedCustomer}
        orders={selectedCustomerOrders}
        onClose={() => setSelectedCustomerKey(null)}
      />
    </div>
  );
}

// ---------- Store Settings Tab ----------
interface AdminSettingsTabProps {
  settings: StoreSettings;
  heroBanners: HeroBannerSlide[];
  onSaved: (next: StoreSettings, nextBanners?: HeroBannerSlide[]) => void;
  onRestored: () => Promise<void>;
}

export function AdminSettingsTab({
  settings,
  heroBanners,
  onSaved,
  onRestored,
}: AdminSettingsTabProps) {
  const [form, setForm] = useState<Omit<StoreSettings, 'updatedAt'>>({
    storeName: settings.storeName,
    tagline: settings.tagline,
    description: settings.description,
    themeColor: settings.themeColor,
    logoUrl: settings.logoUrl,
    bannerUrl: settings.bannerUrl,
    whatsapp: settings.whatsapp,
    email: settings.email,
    instagram: settings.instagram,
    facebook: settings.facebook,
    businessHours: settings.businessHours,
    address: settings.address,
    bankName: settings.bankName,
    bankAccountNumber: settings.bankAccountNumber,
    bankAccountHolder: settings.bankAccountHolder,
    paymentGatewayUrl: settings.paymentGatewayUrl || '',
    rentalLateFeePerDay: settings.rentalLateFeePerDay ?? 25000,
    rentalGracePeriodDays: settings.rentalGracePeriodDays ?? 0,
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [processingLogo, setProcessingLogo] = useState(false);
  const [processingBanner, setProcessingBanner] = useState(false);
  const [logoInfo, setLogoInfo] = useState('');
  const [bannerInfo, setBannerInfo] = useState('');
  const [logoError, setLogoError] = useState('');
  const [bannerError, setBannerError] = useState('');
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [bannerDrafts, setBannerDrafts] = useState<Array<{ key: string; imageUrl: string; altText: string }>>(() => {
    if (heroBanners.length > 0) {
      return heroBanners.slice(0, MAX_HERO_BANNERS).map((b, idx) => ({
        key: b.id || `slot-${idx + 1}`,
        imageUrl: b.imageUrl,
        altText: b.altText || '',
      }));
    }
    return [
      {
        key: 'slot-1',
        imageUrl: settings.bannerUrl || BIZPRINT_IMAGES.heroStudio,
        altText: `Banner ${settings.storeName}`,
      },
    ];
  });

  useEffect(() => {
    setForm({
      storeName: settings.storeName,
      tagline: settings.tagline,
      description: settings.description,
      themeColor: settings.themeColor,
      logoUrl: settings.logoUrl,
      bannerUrl: settings.bannerUrl,
      whatsapp: settings.whatsapp,
      email: settings.email,
      instagram: settings.instagram,
      facebook: settings.facebook,
      businessHours: settings.businessHours,
      address: settings.address,
      bankName: settings.bankName,
      bankAccountNumber: settings.bankAccountNumber,
      bankAccountHolder: settings.bankAccountHolder,
      paymentGatewayUrl: settings.paymentGatewayUrl || '',
      rentalLateFeePerDay: settings.rentalLateFeePerDay ?? 25000,
      rentalGracePeriodDays: settings.rentalGracePeriodDays ?? 0,
    });
  }, [settings]);

  useEffect(() => {
    if (heroBanners.length > 0) {
      setBannerDrafts(
        heroBanners.slice(0, MAX_HERO_BANNERS).map((b, idx) => ({
          key: b.id || `slot-${idx + 1}`,
          imageUrl: b.imageUrl,
          altText: b.altText || '',
        }))
      );
    }
  }, [heroBanners]);

  const handleLogoUpload = async (file?: File | null) => {
    if (!file) return;
    setLogoError('');
    setLogoInfo('');
    setSavedNotice(false);
    setProcessingLogo(true);
    try {
      const result = await resizeAndCompressImage(file, {
        maxWidth: 256,
        maxHeight: 256,
        maxBytes: 85_000,
        mode: 'contain',
        initialQuality: 0.86,
      });
      setForm((prev) => ({ ...prev, logoUrl: result.dataUrl }));
      setLogoInfo(
        `Otomatis disesuaikan: ${formatImageBytes(result.originalBytes)} → ${formatImageBytes(result.compressedBytes)} (${result.width}×${result.height} px)`
      );
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      setProcessingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleBannerUpload = async (fileList?: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBannerError('');
    setBannerInfo('');
    setSavedNotice(false);

    const remaining = MAX_HERO_BANNERS - bannerDrafts.length;
    if (remaining <= 0) {
      setBannerError(`Maksimal ${MAX_HERO_BANNERS} gambar banner. Hapus salah satu slide terlebih dahulu.`);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
      return;
    }

    const filesToProcess = Array.from(fileList).slice(0, remaining);
    setProcessingBanner(true);
    try {
      const added: Array<{ key: string; imageUrl: string; altText: string }> = [];
      let totalOrig = 0;
      let totalComp = 0;

      for (let i = 0; i < filesToProcess.length; i++) {
        const file = filesToProcess[i];
        const result = await resizeAndCompressImage(file, {
          maxWidth: 1600,
          maxHeight: 900,
          maxBytes: 240_000,
          mode: 'contain',
          initialQuality: 0.84,
        });
        if (result.dataUrl.length > 430_000) {
          throw new Error(`Gambar "${file.name}" terlalu besar setelah kompresi. Coba pilih file lain.`);
        }
        totalOrig += result.originalBytes;
        totalComp += result.compressedBytes;
        added.push({
          key: `banner-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          imageUrl: result.dataUrl,
          altText: '',
        });
      }

      setBannerDrafts((prev) => [...prev, ...added].slice(0, MAX_HERO_BANNERS));
      const truncatedNote =
        fileList.length > remaining ? ` (dibatasi ${remaining} slot tersisa)` : '';
      setBannerInfo(
        `${added.length} banner ditambahkan${truncatedNote}: ${formatImageBytes(
          totalOrig
        )} → ${formatImageBytes(totalComp)}`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Gagal memproses gambar banner.');
    } finally {
      setProcessingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
    }
  };

  const moveBannerSlide = (index: number, direction: -1 | 1) => {
    setBannerDrafts((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
    setSavedNotice(false);
  };

  const removeBannerSlide = (index: number) => {
    setBannerDrafts((prev) => prev.filter((_, i) => i !== index));
    setSavedNotice(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setSaveError('');
    if (form.logoUrl.trim() && !isSafeDisplayImageUrl(form.logoUrl)) {
      setSaveError('URL atau format logo tidak valid. Gunakan upload JPG/PNG/WebP atau tautan https://');
      setSaving(false);
      return;
    }
    const validBannerDrafts = bannerDrafts
      .map((b) => ({ ...b, imageUrl: b.imageUrl.trim() }))
      .filter((b) => Boolean(b.imageUrl));
    for (let i = 0; i < validBannerDrafts.length; i++) {
      if (!isSafeDisplayImageUrl(validBannerDrafts[i].imageUrl)) {
        setSaveError(
          `Format gambar pada Banner Slide ${i + 1} tidak valid. Gunakan upload JPG/PNG/WebP atau tautan https://`
        );
        setSaving(false);
        return;
      }
    }
    if (form.paymentGatewayUrl.trim() && !isSafeHttpUrl(form.paymentGatewayUrl)) {
      setSaveError('Link Payment Gateway harus diawali https:// atau http://');
      setSaving(false);
      return;
    }

    const primaryBannerUrl =
      validBannerDrafts[0]?.imageUrl || form.bannerUrl.trim() || BIZPRINT_IMAGES.heroStudio;
    const nextSettingsForm = {
      ...form,
      bannerUrl: primaryBannerUrl,
      rentalLateFeePerDay: Math.min(
        100_000_000,
        Math.max(0, Math.round(Number(form.rentalLateFeePerDay) || 0))
      ),
      rentalGracePeriodDays: Math.min(
        30,
        Math.max(0, Math.round(Number(form.rentalGracePeriodDays) || 0))
      ),
    };

    try {
      const [, savedBanners] = await Promise.all([
        saveStoreSettings(nextSettingsForm),
        saveHeroBanners(
          validBannerDrafts.length > 0
            ? validBannerDrafts.map((b) => ({
                imageUrl: b.imageUrl,
                altText: b.altText,
                active: true,
              }))
            : [{ imageUrl: BIZPRINT_IMAGES.heroStudio, altText: `Banner ${form.storeName}`, active: true }]
        ),
      ]);
      onSaved(
        {
          ...nextSettingsForm,
          paymentGatewayUrl: form.paymentGatewayUrl.trim(),
          updatedAt: new Date(),
        },
        savedBanners
      );
      setSavedNotice(true);
    } catch {
      setSaveError('Gagal menyimpan pengaturan toko. Periksa koneksi Anda lalu coba kembali.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
    <form onSubmit={handleSubmit} className="max-w-4xl flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">Pengaturan Toko</h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Atur identitas toko tunggal BizPrint, kontak WhatsApp, jam operasional, rekening transfer, dan warna tema.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving || processingLogo || processingBanner}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover disabled:opacity-60 whitespace-nowrap cursor-pointer"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>
            {processingLogo || processingBanner
              ? 'Memproses gambar...'
              : saving
              ? 'Menyimpan...'
              : 'Simpan Pengaturan'}
          </span>
        </button>
      </header>

      {saveError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{saveError}</span>
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Pengaturan toko berhasil disimpan dan diterapkan ke toko publik.</span>
        </div>
      )}

      {/* Identitas & Visual */}
      <section className="bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-on-surface pb-3 border-b border-outline">
          Identitas &amp; Tampilan
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Nama Toko</span>
            <input
              type="text"
              required
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Warna Tema Utama</span>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                value={form.themeColor}
                onChange={(e) => setForm({ ...form, themeColor: e.target.value.toUpperCase() })}
                className="w-11 h-10 p-1 rounded-lg border border-outline-strong bg-surface cursor-pointer"
              />
              <input
                type="text"
                readOnly
                value={form.themeColor.toUpperCase()}
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-secondary border border-outline-strong font-mono text-xs"
              />
            </div>
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface">Tagline Singkat</span>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
          />
        </label>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          {/* Logo Upload & Preview */}
          <div className="lg:col-span-5 rounded-xl border border-outline bg-surface-muted p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-on-surface">Logo Toko</p>
                <p className="text-[11px] text-on-surface-muted mt-0.5">
                  Otomatis diperkecil &amp; dikompres (maks. 256×256 px, proporsi tetap).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-20 h-20 rounded-xl border border-outline bg-surface flex items-center justify-center overflow-hidden shrink-0">
                {form.logoUrl && isSafeDisplayImageUrl(form.logoUrl) ? (
                  <img
                    src={form.logoUrl.trim()}
                    alt="Pratinjau logo toko"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1.5"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-lg bg-brand-orange text-on-brand-orange flex items-center justify-center">
                    <Layers className="w-5 h-5" aria-hidden="true" />
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2 min-w-0 flex-1">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={processingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    {processingLogo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{processingLogo ? 'Memproses...' : 'Upload Logo'}</span>
                  </button>
                  {form.logoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, logoUrl: '' }));
                        setLogoInfo('');
                        setLogoError('');
                      }}
                      className="inline-flex items-center justify-center gap-1 px-3 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface hover:bg-secondary cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
                <span className="text-[11px] text-on-surface-muted">
                  Format: JPG, PNG, WebP (maks. asal 12 MB).
                </span>
              </div>
            </div>

            {logoInfo && (
              <p className="text-[11px] font-medium text-success bg-success-container/60 border border-success/30 rounded-lg px-2.5 py-1.5">
                {logoInfo}
              </p>
            )}
            {logoError && (
              <p role="alert" className="text-[11px] font-medium text-on-error-container bg-error-container border border-error rounded-lg px-2.5 py-1.5">
                {logoError}
              </p>
            )}

            <label className="flex flex-col gap-1 pt-2 border-t border-outline">
              <span className="text-[11px] font-medium text-on-surface-muted">
                Atau tempel URL Logo (Opsional)
              </span>
              <input
                type="text"
                value={form.logoUrl.startsWith('data:image/') ? '' : form.logoUrl}
                onChange={(e) => {
                  setLogoInfo('');
                  setLogoError('');
                  setForm({ ...form, logoUrl: e.target.value });
                }}
                placeholder={
                  form.logoUrl.startsWith('data:image/')
                    ? 'Logo hasil upload aktif (klik Hapus untuk mengganti URL)'
                    : 'https://... (kosongkan untuk ikon default)'
                }
                className="px-3 py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs font-mono focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>
          </div>

          {/* Multi-Slide Hero Banner Carousel Upload (up to 5 images) */}
          <div className="lg:col-span-7 rounded-xl border border-outline bg-surface-muted p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-on-surface flex items-center gap-2">
                  <span>Carousel Banner Beranda</span>
                  <span className="font-mono text-[11px] font-bold text-primary">
                    {bannerDrafts.length}/{MAX_HERO_BANNERS}
                  </span>
                </p>
                <p className="text-[11px] text-on-surface-muted mt-0.5">
                  Upload hingga 5 gambar dari galeri (rasio asli utuh tanpa terpotong, transisi slide otomatis).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={bannerInputRef}
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => void handleBannerUpload(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingBanner || bannerDrafts.length >= MAX_HERO_BANNERS}
                  onClick={() => bannerInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-50 cursor-pointer"
                >
                  {processingBanner ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {processingBanner
                      ? 'Memproses...'
                      : bannerDrafts.length >= MAX_HERO_BANNERS
                      ? 'Penuh (5/5)'
                      : 'Upload Gambar'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBannerInfo('');
                    setBannerError('');
                    setSavedNotice(false);
                    setBannerDrafts([
                      {
                        key: `default-${Date.now()}`,
                        imageUrl: BIZPRINT_IMAGES.heroStudio,
                        altText: `Banner ${form.storeName}`,
                      },
                    ]);
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface hover:bg-secondary cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Default</span>
                </button>
              </div>
            </div>

            {bannerInfo && (
              <p className="text-[11px] font-medium text-success bg-success-container/60 border border-success/30 rounded-lg px-2.5 py-1.5">
                {bannerInfo}
              </p>
            )}
            {bannerError && (
              <p role="alert" className="text-[11px] font-medium text-on-error-container bg-error-container border border-error rounded-lg px-2.5 py-1.5">
                {bannerError}
              </p>
            )}

            {bannerDrafts.length === 0 ? (
              <div className="w-full py-10 rounded-lg border border-dashed border-outline-strong bg-surface flex flex-col items-center justify-center text-on-surface-muted gap-1.5">
                <ImageIcon className="w-6 h-6 opacity-60" aria-hidden="true" />
                <span className="text-xs">Belum ada gambar banner. Klik Upload Gambar untuk menambahkan hingga 5 slide.</span>
              </div>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {bannerDrafts.map((slide, idx) => {
                  const isData = slide.imageUrl.startsWith('data:image/');
                  return (
                    <li
                      key={slide.key}
                      className="rounded-xl border border-outline bg-surface p-2.5 flex flex-col sm:flex-row sm:items-center gap-3"
                    >
                      <div className="w-full sm:w-32 aspect-[8/3] rounded-lg overflow-hidden border border-outline bg-secondary flex items-center justify-center shrink-0">
                        {slide.imageUrl && isSafeDisplayImageUrl(slide.imageUrl) ? (
                          <SafeImage
                            src={slide.imageUrl}
                            alt={slide.altText || `Slide banner ${idx + 1}`}
                            className="w-full h-full object-contain block"
                            fallbackLabel={`Slide ${idx + 1}`}
                          />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-on-surface-muted opacity-60" aria-hidden="true" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-on-surface">
                            Slide {idx + 1}
                            {idx === 0 && (
                              <span className="text-[11px] font-normal text-primary ml-1.5">
                                (Utama)
                              </span>
                            )}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              aria-label={`Geser slide ${idx + 1} ke atas`}
                              onClick={() => moveBannerSlide(idx, -1)}
                              className="p-1.5 rounded-lg border border-outline bg-surface text-on-surface hover:bg-secondary disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === bannerDrafts.length - 1}
                              aria-label={`Geser slide ${idx + 1} ke bawah`}
                              onClick={() => moveBannerSlide(idx, 1)}
                              className="p-1.5 rounded-lg border border-outline bg-surface text-on-surface hover:bg-secondary disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus slide ${idx + 1}`}
                              onClick={() => removeBannerSlide(idx)}
                              className="p-1.5 rounded-lg border border-outline bg-surface text-error hover:bg-error-container cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={isData ? '' : slide.imageUrl}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBannerDrafts((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, imageUrl: val } : item))
                            );
                            setSavedNotice(false);
                          }}
                          placeholder={
                            isData
                              ? 'Gambar hasil upload galeri aktif (ketik URL https://... untuk mengganti)'
                              : 'Tempel URL gambar (https://... atau /assets/...)'
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-surface-muted border border-outline-strong text-[11px] font-mono text-on-surface focus:border-ink focus:outline-none"
                        />

                        <input
                          type="text"
                          maxLength={120}
                          value={slide.altText}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBannerDrafts((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, altText: val } : item))
                            );
                            setSavedNotice(false);
                          }}
                          placeholder="Keterangan singkat banner (opsional)"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-surface-muted border border-outline text-[11px] text-on-surface focus:border-ink focus:outline-none"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {bannerDrafts.length < MAX_HERO_BANNERS && (
              <button
                type="button"
                onClick={() =>
                  setBannerDrafts((prev) => [
                    ...prev,
                    {
                      key: `url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      imageUrl: '',
                      altText: '',
                    },
                  ])
                }
                className="inline-flex w-fit items-center gap-1.5 text-[11px] font-semibold text-primary hover:underline cursor-pointer pt-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah slide lewat URL gambar</span>
              </button>
            )}
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface">Deskripsi Toko</span>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
          />
        </label>
      </section>

      {/* Kontak & Operasional */}
      <section className="bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-on-surface pb-3 border-b border-outline">
          Kontak, Sosial Media &amp; Operasional
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">
              Nomor WhatsApp (Format 628...)
            </span>
            <input
              type="tel"
              required
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm font-mono"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Email Toko</span>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Instagram</span>
            <input
              type="text"
              value={form.instagram}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Facebook</span>
            <input
              type="text"
              value={form.facebook}
              onChange={(e) => setForm({ ...form, facebook: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Jam Operasional</span>
            <input
              type="text"
              value={form.businessHours}
              onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Alamat Toko</span>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
            />
          </label>
        </div>
      </section>

      {/* Rekening Pembayaran */}
      <section className="bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-on-surface pb-3 border-b border-outline">
          Rekening Pembayaran Bank
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Nama Bank</span>
            <input
              type="text"
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Nomor Rekening</span>
            <input
              type="text"
              value={form.bankAccountNumber}
              onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm font-mono"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Atas Nama</span>
            <input
              type="text"
              value={form.bankAccountHolder}
              onChange={(e) => setForm({ ...form, bankAccountHolder: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm"
            />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 pt-2 border-t border-outline">
          <span className="text-xs font-medium text-on-surface">
            Link Payment Gateway (Opsional)
          </span>
          <input
            type="url"
            value={form.paymentGatewayUrl}
            onChange={(e) => setForm({ ...form, paymentGatewayUrl: e.target.value })}
            placeholder="https://app.midtrans.com/... atau https://checkout.xendit.co/..."
            className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
          />
          <span className="text-[11px] text-on-surface-muted">
            Jika diisi, pembeli akan melihat tombol pembayaran online (Midtrans, Xendit, Duitku, QRIS, dll.) di halaman konfirmasi checkout dan status pesanan.
          </span>
        </label>
      </section>

      {/* Rental Late Fee Rules */}
      <section className="bg-surface rounded-xl border border-outline p-5 sm:p-6 flex flex-col gap-4">
        <div>
          <h2 className="text-sm font-semibold text-on-surface">
            Aturan Denda Keterlambatan Sewa
          </h2>
          <p className="text-xs text-on-surface-muted mt-0.5">
            Tarif ini dipakai otomatis saat menghitung denda keterlambatan pengembalian dan mencetak struk tagihan di menu Sewa.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">
              Denda per Hari per Set (Rp)
            </span>
            <input
              type="number"
              min={0}
              max={100000000}
              step={1000}
              value={form.rentalLateFeePerDay ?? 0}
              onChange={(e) =>
                setForm({
                  ...form,
                  rentalLateFeePerDay: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
            />
            <span className="text-[11px] text-on-surface-muted">
              Isi 0 jika toko tidak mengenakan denda keterlambatan.
            </span>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">
              Masa Toleransi (Hari)
            </span>
            <input
              type="number"
              min={0}
              max={30}
              step={1}
              value={form.rentalGracePeriodDays ?? 0}
              onChange={(e) =>
                setForm({
                  ...form,
                  rentalGracePeriodDays: Math.min(30, Math.max(0, Math.round(Number(e.target.value) || 0))),
                })
              }
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
            />
            <span className="text-[11px] text-on-surface-muted">
              Jumlah hari keterlambatan bebas denda sebelum tarif mulai dihitung.
            </span>
          </label>
        </div>
        <div className="rounded-lg border border-outline bg-surface-muted px-4 py-3 text-xs text-on-surface-muted">
          <span className="font-semibold text-on-surface">Simulasi:</span> Jika 1 set terlambat{' '}
          <strong className="text-on-surface">3 hari</strong> dengan tarif{' '}
          <strong className="font-mono text-on-surface tabular-nums">
            {formatRupiah(Number(form.rentalLateFeePerDay) || 0)}
          </strong>
          /hari/set dan toleransi{' '}
          <strong className="text-on-surface">{Number(form.rentalGracePeriodDays) || 0} hari</strong>, maka
          hari kena denda ={' '}
          <strong className="text-on-surface">
            {Math.max(0, 3 - (Number(form.rentalGracePeriodDays) || 0))} hari
          </strong>{' '}
          dan total denda ={' '}
          <strong className="font-mono text-on-surface tabular-nums">
            {formatRupiah(
              Math.max(0, 3 - (Number(form.rentalGracePeriodDays) || 0)) *
                Math.max(0, Number(form.rentalLateFeePerDay) || 0)
            )}
          </strong>
          .
        </div>
      </section>
    </form>

    <AdminBackupPanel onRestored={onRestored} />
    </div>
  );
}

// ---------- Admin Profile Tab ----------
interface AdminProfileTabProps {
  profile: AdminUser;
  onUpdated: (next: AdminUser) => void;
}

export function AdminProfileTab({ profile, onUpdated }: AdminProfileTabProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPhone(profile.phone || '');
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setProfileError('');
    try {
      await updateAdminProfile(profile.uid, displayName, phone);
      onUpdated({ ...profile, displayName: displayName.trim(), phone: phone.trim() });
      setSaved(true);
    } catch {
      setProfileError('Gagal menyimpan perubahan profil. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-on-surface">
          Profil Admin &amp; Keamanan
        </h1>
        <p className="text-sm text-on-surface-muted mt-0.5">
          Kelola data akun dan keamanan akses pemilik toko BizPrint.
        </p>
      </header>

      {profileError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{profileError}</span>
        </div>
      )}

      {saved && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm"
        >
          Perubahan profil Anda berhasil disimpan.
        </div>
      )}

      <section className="bg-surface rounded-xl border border-outline p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-on-surface">{profile.displayName}</h2>
            <p className="text-xs text-on-surface-muted">Pemilik Toko · Akses Penuh</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Akun Terlindungi
        </span>
      </section>

      <form
        onSubmit={handleSubmit}
        className="bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4"
      >
        <h2 className="text-base font-semibold text-on-surface pb-3 border-b border-outline">
          Informasi Akun
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Nama Lengkap</span>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface">Nomor Telepon</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="6281234567890"
              className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm font-mono focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
            />
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-on-surface">Email Pemilik (Google Auth)</span>
          <input
            type="email"
            readOnly
            value={profile.email}
            className="px-3.5 py-2.5 rounded-lg bg-secondary text-on-surface-muted border border-outline-strong text-sm"
          />
        </label>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
