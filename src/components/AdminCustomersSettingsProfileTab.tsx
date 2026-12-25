import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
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
import { isSafeHttpUrl, saveStoreSettings, updateAdminProfile } from '../lib/storeService';
import type { AdminUser, CustomerSummary, Order, StoreSettings } from '../types';
import { AdminBackupPanel } from './AdminBackupPanel';
import { SafeImage } from './SafeImage';

// ---------- Customers Tab ----------
interface AdminCustomersTabProps {
  orders: Order[];
}

export function AdminCustomersTab({ orders }: AdminCustomersTabProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const customers = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();
    for (const order of orders) {
      const key = order.customerPhone.replace(/[^\d]/g, '') || order.customerName.toLowerCase();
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
    return Array.from(map.values()).sort(
      (a, b) => (b.lastOrderAt?.getTime() || 0) - (a.lastOrderAt?.getTime() || 0)
    );
  }, [orders]);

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
              <p className="text-[11px] font-mono text-on-surface-muted pt-2 border-t border-outline">
                Terakhir: {formatDateId(customer.lastOrderAt)}
              </p>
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
                Terdaftar
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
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
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

// ---------- Store Settings Tab ----------
interface AdminSettingsTabProps {
  settings: StoreSettings;
  onSaved: (next: StoreSettings) => void;
  onRestored: () => Promise<void>;
}

export function AdminSettingsTab({ settings, onSaved, onRestored }: AdminSettingsTabProps) {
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
    });
  }, [settings]);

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

  const handleBannerUpload = async (file?: File | null) => {
    if (!file) return;
    setBannerError('');
    setBannerInfo('');
    setSavedNotice(false);
    setProcessingBanner(true);
    try {
      const result = await resizeAndCompressImage(file, {
        maxWidth: 1600,
        maxHeight: 900,
        maxBytes: 280_000,
        mode: 'contain',
        initialQuality: 0.84,
      });
      setForm((prev) => ({ ...prev, bannerUrl: result.dataUrl }));
      setBannerInfo(
        `Otomatis disesuaikan: ${formatImageBytes(result.originalBytes)} → ${formatImageBytes(result.compressedBytes)} (${result.width}×${result.height} px)`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Gagal memproses gambar banner.');
    } finally {
      setProcessingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
    }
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
    if (form.bannerUrl.trim() && !isSafeDisplayImageUrl(form.bannerUrl)) {
      setSaveError('URL atau format banner tidak valid. Gunakan upload JPG/PNG/WebP atau tautan https://');
      setSaving(false);
      return;
    }
    if (form.paymentGatewayUrl.trim() && !isSafeHttpUrl(form.paymentGatewayUrl)) {
      setSaveError('Link Payment Gateway harus diawali https:// atau http://');
      setSaving(false);
      return;
    }
    try {
      await saveStoreSettings(form);
      onSaved({ ...form, paymentGatewayUrl: form.paymentGatewayUrl.trim(), updatedAt: new Date() });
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

          {/* Banner Upload & Preview */}
          <div className="lg:col-span-7 rounded-xl border border-outline bg-surface-muted p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-on-surface">Banner Beranda</p>
                <p className="text-[11px] text-on-surface-muted mt-0.5">
                  Otomatis menyesuaikan rasio asli tanpa terpotong &amp; dikompres ringan (maks. 1600×900 px).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => void handleBannerUpload(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingBanner}
                  onClick={() => bannerInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {processingBanner ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{processingBanner ? 'Memproses...' : 'Upload Banner'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBannerInfo('');
                    setBannerError('');
                    setForm((prev) => ({ ...prev, bannerUrl: BIZPRINT_IMAGES.heroStudio }));
                  }}
                  className="inline-flex items-center justify-center gap-1 px-3 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface hover:bg-secondary cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Default</span>
                </button>
              </div>
            </div>

            <div className="w-full rounded-lg overflow-hidden border border-outline bg-surface flex items-center justify-center min-h-[120px] relative">
              {form.bannerUrl && isSafeDisplayImageUrl(form.bannerUrl) ? (
                <SafeImage
                  src={form.bannerUrl}
                  alt="Pratinjau banner beranda"
                  className="w-full h-auto max-h-64 object-contain block"
                  fallbackLabel={form.storeName}
                />
              ) : (
                <div className="w-full py-10 flex flex-col items-center justify-center text-on-surface-muted gap-1.5">
                  <ImageIcon className="w-6 h-6 opacity-60" aria-hidden="true" />
                  <span className="text-xs">Belum ada gambar banner</span>
                </div>
              )}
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

            <label className="flex flex-col gap-1 pt-2 border-t border-outline">
              <span className="text-[11px] font-medium text-on-surface-muted">
                Atau tempel URL Banner (Opsional)
              </span>
              <input
                type="text"
                value={form.bannerUrl.startsWith('data:image/') ? '' : form.bannerUrl}
                onChange={(e) => {
                  setBannerInfo('');
                  setBannerError('');
                  setForm({ ...form, bannerUrl: e.target.value });
                }}
                placeholder={
                  form.bannerUrl.startsWith('data:image/')
                    ? 'Banner hasil upload aktif (klik Default untuk mengganti)'
                    : 'https://... atau path gambar'
                }
                className="px-3 py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs font-mono focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>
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
