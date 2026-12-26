import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Landmark,
  Layers,
  MessageCircle,
  Printer,
  ReceiptText,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  PAYMENT_STATUS_LABELS,
  PRODUCT_TYPE_SHORT,
  formatDateTimeId,
  formatRupiah,
  formatWhatsAppLink,
  generateOrderCode,
} from '../lib/constants';
import { isSafeDisplayImageUrl } from '../lib/imageUtils';
import { createOrder, isSafeHttpUrl } from '../lib/storeService';
import type { AppRoute, CartItem, CheckoutChannel, Order, StoreSettings } from '../types';
import { SafeImage } from './SafeImage';
import {
  TurnstileWidget,
  useTurnstileConfig,
  verifyTurnstileTokenClient,
} from './TurnstileWidget';

interface CheckoutPageProps {
  cart: CartItem[];
  settings: StoreSettings;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function CheckoutPage({
  cart,
  settings,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onNavigate,
}: CheckoutPageProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [channel, setChannel] = useState<CheckoutChannel>('direct');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [copiedField, setCopiedField] = useState<'code' | 'bank' | 'amount' | null>(null);
  const turnstile = useTurnstileConfig();
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  const totalAmount = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleCopy = async (value: string, field: 'code' | 'bank' | 'amount') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (cart.length === 0) {
      setError('Keranjang Anda masih kosong. Tambahkan produk terlebih dahulu.');
      return;
    }
    if (!customerName.trim()) {
      setError('Masukkan nama lengkap penerima.');
      return;
    }
    if (!/^[0-9+\-\s()]{6,30}$/.test(customerPhone.trim())) {
      setError('Masukkan nomor WhatsApp yang valid (angka saja, contoh: 081234567890).');
      return;
    }

    if (turnstile.enabled && !turnstileToken) {
      setError('Silakan selesaikan verifikasi keamanan Cloudflare terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      if (turnstile.enabled) {
        const check = await verifyTurnstileTokenClient(turnstileToken, 'checkout');
        if (!check.verified) {
          setError(check.error || 'Verifikasi keamanan gagal. Silakan ulangi verifikasi.');
          setTurnstileReset((prev) => prev + 1);
          setSubmitting(false);
          return;
        }
      }

      const orderCode = generateOrderCode();
      const order = await createOrder({
        orderCode,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        channel,
        status: channel === 'direct' ? 'awaiting_payment' : 'new',
        paymentStatus: 'unpaid',
        totalAmount,
        itemCount,
        notes: notes.trim(),
        items: cart.map((item) => ({
          productId: item.product.id,
          name: item.product.name,
          price: item.product.price,
          quantity: item.quantity,
          type: item.product.type,
          imageUrl: item.product.imageUrl || '',
        })),
      });
      setCreatedOrder(order);
      onClearCart();
    } catch {
      setError('Gagal membuat pesanan. Silakan periksa koneksi Anda dan coba kembali.');
      if (turnstile.enabled) {
        setTurnstileReset((prev) => prev + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    const waLines = createdOrder.items
      .map((i) => `- ${i.name} (${i.quantity}x) = ${formatRupiah(i.price * i.quantity)}`)
      .join('\n');
    const waHref = formatWhatsAppLink(
      settings.whatsapp,
      `Halo ${settings.storeName}, saya telah membuat pesanan baru:\nNomor Pesanan: ${createdOrder.orderCode}\nNama: ${createdOrder.customerName}\nTotal: ${formatRupiah(createdOrder.totalAmount)}\n\nRincian:\n${waLines}\n\nMohon konfirmasi pembayaran dan proses selanjutnya.`
    );
    const hasGateway = Boolean(
      settings.paymentGatewayUrl && isSafeHttpUrl(settings.paymentGatewayUrl)
    );
    const hasBank = Boolean(settings.bankName || settings.bankAccountNumber);

    return (
      <main className="flex-1 bg-secondary py-6 sm:py-10 px-4 sm:px-6 print:bg-surface print:p-0">
        <div className="max-w-3xl mx-auto flex flex-col gap-5">
          {/* Top Success Banner */}
          <section className="bg-surface rounded-2xl border border-outline p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                  Pesanan Berhasil Dibuat
                </h1>
                <p className="text-sm text-on-surface-muted mt-0.5">
                  Simpan struk tagihan di bawah ini dan selesaikan pembayaran agar pesanan segera diproses.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak / PDF Struk</span>
            </button>
          </section>

          {/* Detailed Order Receipt (Struk Rincian Tagihan) */}
          <article className="bg-surface rounded-2xl border border-outline overflow-hidden shadow-sm print:shadow-none print:rounded-none print:border-0">
            {/* Receipt Header */}
            <header className="bg-ink text-on-ink p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:bg-surface print:text-on-surface print:border-b print:border-outline">
              <div className="flex items-center gap-3 min-w-0">
                {settings.logoUrl && isSafeDisplayImageUrl(settings.logoUrl) ? (
                  <img
                    src={settings.logoUrl.trim()}
                    alt={settings.storeName}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-contain bg-surface p-0.5 shrink-0"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-lg bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                    <Layers className="w-5 h-5" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-base font-bold tracking-tight truncate">{settings.storeName}</p>
                  <p className="text-xs opacity-75 truncate">{settings.tagline}</p>
                </div>
              </div>
              <div className="flex flex-col sm:items-end gap-0.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold opacity-90">
                  <ReceiptText className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                  <span>STRUK TAGIHAN PESANAN</span>
                </span>
                <p className="font-mono text-lg font-bold tracking-wider">
                  {createdOrder.orderCode}
                </p>
              </div>
            </header>

            <div className="p-5 sm:p-6 flex flex-col gap-5">
              {/* Order Metadata & Copy Order Code */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pb-5 border-b border-dashed border-outline-strong">
                <div>
                  <p className="text-on-surface-muted">No. Pesanan</p>
                  <button
                    type="button"
                    onClick={() => void handleCopy(createdOrder.orderCode, 'code')}
                    className="mt-0.5 inline-flex items-center gap-1 font-mono font-bold text-on-surface hover:text-primary cursor-pointer"
                  >
                    <span>{createdOrder.orderCode}</span>
                    {copiedField === 'code' ? (
                      <Check className="w-3.5 h-3.5 text-success print:hidden" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-on-surface-muted print:hidden" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div>
                  <p className="text-on-surface-muted">Tanggal Order</p>
                  <p className="mt-0.5 font-medium text-on-surface">
                    {formatDateTimeId(createdOrder.createdAt || new Date())}
                  </p>
                </div>
                <div>
                  <p className="text-on-surface-muted">Metode Checkout</p>
                  <p className="mt-0.5 font-medium text-on-surface">
                    {createdOrder.channel === 'whatsapp' ? 'Via WhatsApp' : 'Checkout Langsung'}
                  </p>
                </div>
                <div>
                  <p className="text-on-surface-muted">Status Tagihan</p>
                  <p className="mt-0.5 font-semibold text-warning">
                    {PAYMENT_STATUS_LABELS[createdOrder.paymentStatus]}
                  </p>
                </div>
              </div>

              {/* Customer Details */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pb-5 border-b border-dashed border-outline-strong">
                <div className="flex flex-col gap-0.5">
                  <p className="font-semibold text-on-surface uppercase tracking-wide text-[11px] mb-1">
                    Ditagihkan Kepada
                  </p>
                  <p className="text-sm font-semibold text-on-surface">{createdOrder.customerName}</p>
                  <p className="font-mono text-on-surface-muted">{createdOrder.customerPhone}</p>
                  {createdOrder.customerAddress && (
                    <p className="text-on-surface-muted mt-0.5 leading-relaxed">
                      {createdOrder.customerAddress}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-0.5 sm:text-right">
                  <p className="font-semibold text-on-surface uppercase tracking-wide text-[11px] mb-1">
                    Catatan Pesanan
                  </p>
                  <p className="text-on-surface-muted leading-relaxed">
                    {createdOrder.notes || 'Tidak ada catatan tambahan.'}
                  </p>
                </div>
              </section>

              {/* Itemized Breakdown */}
              <section className="flex flex-col gap-2.5">
                <p className="font-semibold text-on-surface uppercase tracking-wide text-[11px]">
                  Rincian Produk / Layanan ({createdOrder.itemCount} item)
                </p>
                <div className="rounded-xl border border-outline overflow-hidden">
                  <ul className="divide-y divide-outline">
                    {createdOrder.items.map((item, idx) => (
                      <li
                        key={`${item.productId}-${idx}`}
                        className="p-3.5 flex items-center justify-between gap-3 bg-surface"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0 print:hidden">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-on-surface break-words">
                              {item.name}
                            </p>
                            <p className="text-xs text-on-surface-muted mt-0.5">
                              {PRODUCT_TYPE_SHORT[item.type]} ·{' '}
                              <span className="font-mono tabular-nums">
                                {item.quantity} × {formatRupiah(item.price)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <p className="font-mono text-sm font-semibold text-on-surface tabular-nums whitespace-nowrap shrink-0">
                          {formatRupiah(item.price * item.quantity)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* Totals Breakdown */}
              <section className="rounded-xl bg-surface-muted border border-outline p-4 flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between text-on-surface-muted text-xs">
                  <span>Subtotal ({createdOrder.itemCount} item)</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(createdOrder.totalAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-on-surface-muted text-xs">
                  <span>Biaya Admin / Layanan</span>
                  <span className="font-mono tabular-nums">Rp 0</span>
                </div>
                <div className="pt-2.5 mt-1 border-t border-dashed border-outline-strong flex items-center justify-between gap-3">
                  <span className="font-bold text-on-surface">TOTAL TAGIHAN</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xl font-bold text-primary tabular-nums">
                      {formatRupiah(createdOrder.totalAmount)}
                    </span>
                    <button
                      type="button"
                      aria-label="Salin nominal tagihan"
                      onClick={() => void handleCopy(String(createdOrder.totalAmount), 'amount')}
                      className="p-1.5 rounded-lg border border-outline-strong bg-surface text-on-surface hover:bg-secondary cursor-pointer print:hidden"
                    >
                      {copiedField === 'amount' ? (
                        <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </section>

              <p className="text-[11px] text-on-surface-muted text-center">
                Struk ini diterbitkan otomatis oleh {settings.storeName}
                {settings.address ? ` · ${settings.address}` : ''}
                {settings.email ? ` · ${settings.email}` : ''}
              </p>
            </div>
          </article>

          {/* Payment Instructions: Payment Gateway + Bank Transfer */}
          <section className="bg-surface rounded-2xl border border-outline p-5 sm:p-6 flex flex-col gap-5 print:border print:rounded-lg">
            <header>
              <h2 className="text-lg font-bold text-on-surface">Instruksi Pembayaran</h2>
              <p className="text-xs text-on-surface-muted mt-0.5">
                Pilih salah satu metode pembayaran di bawah ini, lalu simpan bukti transaksi Anda.
              </p>
            </header>

            <div
              className={`grid grid-cols-1 gap-4 ${
                hasGateway && hasBank ? 'md:grid-cols-2' : ''
              }`}
            >
              {/* Option 1: Payment Gateway */}
              {hasGateway && (
                <div className="rounded-xl border border-brand-orange/40 bg-primary-container/25 p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-lg bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                      <CreditCard className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-on-surface">
                        Bayar Online (Payment Gateway)
                      </p>
                      <p className="text-[11px] text-on-surface-muted">
                        QRIS, E-Wallet, atau Virtual Account
                      </p>
                    </div>
                  </div>
                  <ol className="text-xs text-on-surface-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Klik tombol <strong className="text-on-surface">Bayar via Payment Gateway</strong> di bawah.</li>
                    <li>
                      Masukkan/pastikan nominal sesuai tagihan:{' '}
                      <strong className="font-mono text-on-surface">
                        {formatRupiah(createdOrder.totalAmount)}
                      </strong>.
                    </li>
                    <li>Setelah berhasil, kembali ke halaman <strong className="text-on-surface">Lacak &amp; Unggah Bukti</strong> untuk konfirmasi.</li>
                  </ol>
                  <a
                    href={settings.paymentGatewayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Bayar via Payment Gateway</span>
                  </a>
                </div>
              )}

              {/* Option 2: Manual Bank Transfer */}
              {hasBank && (
                <div className="rounded-xl border border-outline-strong bg-surface-muted p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-lg bg-ink text-on-ink flex items-center justify-center shrink-0">
                      <Landmark className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-on-surface">Transfer Bank Manual</p>
                      <p className="text-[11px] text-on-surface-muted">
                        {settings.bankName || 'Rekening Resmi Toko'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg bg-surface border border-outline p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-base font-bold text-on-surface tracking-wide truncate">
                        {settings.bankAccountNumber || '—'}
                      </p>
                      <p className="text-[11px] text-on-surface-muted truncate">
                        a.n. {settings.bankAccountHolder || settings.storeName}
                      </p>
                    </div>
                    {settings.bankAccountNumber && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(settings.bankAccountNumber, 'bank')}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary shrink-0 cursor-pointer print:hidden"
                      >
                        {copiedField === 'bank' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                            <span>Disalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <ol className="text-xs text-on-surface-muted space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>
                      Transfer tepat sejumlah{' '}
                      <strong className="font-mono text-on-surface">
                        {formatRupiah(createdOrder.totalAmount)}
                      </strong>.
                    </li>
                    <li>
                      Cantumkan kode pesanan{' '}
                      <strong className="font-mono text-on-surface">
                        {createdOrder.orderCode}
                      </strong>{' '}
                      pada catatan transfer.
                    </li>
                    <li>Unggah foto/PDF bukti transfer melalui menu <strong className="text-on-surface">Lacak &amp; Unggah Bukti</strong>.</li>
                  </ol>
                </div>
              )}
            </div>
          </section>

          {/* Bottom Action Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'status', orderCode: createdOrder.orderCode })}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-brand-orange text-on-brand-orange text-sm font-semibold hover:bg-brand-orange-hover cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Lacak &amp; Unggah Bukti</span>
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-ink text-on-ink text-sm font-semibold hover:opacity-90"
            >
              <MessageCircle className="w-4 h-4 text-brand-orange" aria-hidden="true" />
              <span>Kirim ke WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'store' })}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl border border-outline-strong bg-surface text-sm font-semibold text-on-surface hover:bg-secondary cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Katalog</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-secondary">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'store' })}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-muted hover:text-on-surface mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Lanjut Belanja</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Customer & Channel Form */}
          <section className="order-2 lg:order-1 lg:col-span-7 bg-surface rounded-xl border border-outline p-5 sm:p-8 flex flex-col gap-6 min-w-0">
            <header>
              <h1 className="text-xl sm:text-2xl font-bold text-on-surface">Checkout Pesanan</h1>
              <p className="text-sm text-on-surface-muted mt-1">
                Pilih checkout langsung di website atau kirim detail pesanan ke WhatsApp pemilik.
              </p>
            </header>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Nama Lengkap</span>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama penerima"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm text-on-surface focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Nomor WhatsApp</span>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm text-on-surface focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">
                  Alamat Pengiriman / Lokasi
                </span>
                <textarea
                  rows={3}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Alamat lengkap untuk produk fisik atau keterangan kota Anda"
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm text-on-surface focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">
                  Catatan Pesanan (Opsional)
                </span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Misal: warna laminasi doff, link file desain, dsb."
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm text-on-surface focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>

              <div className="flex flex-col gap-2 pt-1">
                <span className="text-xs font-medium text-on-surface">Metode Checkout</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                      channel === 'direct'
                        ? 'border-ink bg-surface-muted'
                        : 'border-outline-strong bg-surface hover:border-ink/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="channel"
                      value="direct"
                      checked={channel === 'direct'}
                      onChange={() => setChannel('direct')}
                      className="mt-1 accent-orange-600"
                    />
                    <div>
                      <p className="text-sm font-semibold text-on-surface">Checkout Langsung</p>
                      <p className="text-xs text-on-surface-muted">Buat nomor pesanan &amp; bayar</p>
                    </div>
                  </label>
                  <label
                    className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                      channel === 'whatsapp'
                        ? 'border-ink bg-surface-muted'
                        : 'border-outline-strong bg-surface hover:border-ink/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="channel"
                      value="whatsapp"
                      checked={channel === 'whatsapp'}
                      onChange={() => setChannel('whatsapp')}
                      className="mt-1 accent-orange-600"
                    />
                    <div>
                      <p className="text-sm font-semibold text-on-surface">Via WhatsApp</p>
                      <p className="text-xs text-on-surface-muted">Catat &amp; kirim ringkasan ke WA</p>
                    </div>
                  </label>
                </div>
              </div>

              {turnstile.enabled && (
                <div className="pt-1">
                  <TurnstileWidget
                    siteKey={turnstile.siteKey}
                    action="checkout"
                    onTokenChange={setTurnstileToken}
                    resetSignal={turnstileReset}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 px-6 min-h-[48px] py-3 rounded-full lg:rounded-lg bg-brand-orange text-on-brand-orange text-sm font-bold hover:bg-brand-orange-hover disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(249,115,22,0.28)] lg:shadow-none active:scale-[0.98] transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Memproses Pesanan...' : `Buat Pesanan (${itemCount})`}</span>
              </button>
            </form>
          </section>

          {/* Order Summary */}
          <aside className="order-1 lg:order-2 lg:col-span-5 flex flex-col gap-3.5 min-w-0 h-fit lg:sticky lg:top-24">
            {/* Reference-inspired accent info strip */}
            {cart.length > 0 && (
              <div className="rounded-2xl bg-brand-orange text-on-brand-orange px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_8px_20px_rgba(249,115,22,0.22)]">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-white/30 flex items-center justify-center shrink-0">
                    <ReceiptText className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-snug truncate">
                      Struk &amp; pembayaran otomatis
                    </p>
                    <p className="text-[11px] opacity-85 truncate">
                      Transfer bank atau payment gateway
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-surface text-ink text-[11px] font-bold whitespace-nowrap shrink-0 tabular-nums">
                  {itemCount} item
                </span>
              </div>
            )}

            <div className="bg-surface rounded-2xl border border-outline p-4 sm:p-6 flex flex-col gap-4 min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-on-surface pb-3 border-b border-outline">
                Ringkasan Keranjang ({itemCount})
              </h2>

              {cart.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center gap-2">
                  <ShoppingBag className="w-8 h-8 text-on-surface-muted" aria-hidden="true" />
                  <p className="text-sm text-on-surface-muted">Keranjang Anda masih kosong.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'store' })}
                    className="mt-2 px-5 py-2 rounded-full bg-brand-orange text-on-brand-orange text-xs font-bold hover:bg-brand-orange-hover cursor-pointer"
                  >
                    Pilih produk dari katalog
                  </button>
                </div>
              ) : (
                <ul className="flex flex-col gap-3">
                  {cart.map((item) => (
                    <li
                      key={item.product.id}
                      className="p-2.5 sm:p-3 rounded-2xl bg-surface-muted/70 border border-outline/80 flex items-center gap-3"
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-secondary border border-outline shrink-0">
                        <SafeImage
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-on-surface truncate">
                          {item.product.name}
                        </p>
                        <p className="text-[11px] text-on-surface-muted truncate">
                          {PRODUCT_TYPE_SHORT[item.product.type]}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <p className="font-mono text-xs sm:text-sm font-bold text-primary tabular-nums truncate">
                            {formatRupiah(item.product.price)}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label="Kurangi jumlah"
                              onClick={() => onUpdateQty(item.product.id, item.quantity - 1)}
                              className="w-7 h-7 rounded-full border border-outline-strong bg-surface flex items-center justify-center text-xs font-bold text-on-surface hover:bg-secondary active:scale-90 transition-all cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-5 text-center text-xs font-mono font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Tambah jumlah"
                              onClick={() => onUpdateQty(item.product.id, item.quantity + 1)}
                              className="w-7 h-7 rounded-full border border-brand-orange/50 bg-primary-container/60 flex items-center justify-center text-xs font-bold text-primary hover:bg-primary-container active:scale-90 transition-all cursor-pointer"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus ${item.product.name}`}
                              onClick={() => onRemoveItem(item.product.id)}
                              className="ml-1 p-1 text-on-surface-muted hover:text-error cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-4 border-t border-outline flex items-center justify-between">
                <span className="text-sm font-semibold text-on-surface">Total Tagihan</span>
                <span className="font-mono text-lg font-bold text-on-surface tabular-nums">
                  {formatRupiah(totalAmount)}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
