import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Link2,
  MessageCircle,
  Package,
  Search,
  Send,
  Star,
  UploadCloud,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  formatBytes,
  formatDateTimeId,
  formatRupiah,
  formatWhatsAppLink,
} from '../lib/constants';
import {
  downloadDeliverableFile,
  fetchOrderDeliverables,
  fetchOrderReviews,
  isSafeHttpUrl,
  lookupOrderByCode,
  submitOrderProductReview,
  submitPaymentProof,
} from '../lib/storeService';
import type {
  AppRoute,
  Order,
  OrderDeliverable,
  Product,
  ProductReview,
  StoreSettings,
} from '../types';
import { SafeImage } from './SafeImage';
import {
  TurnstileWidget,
  useTurnstileConfig,
  verifyTurnstileTokenClient,
} from './TurnstileWidget';

const RATING_LABELS: Record<number, string> = {
  1: 'Sangat Kurang',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Bagus',
  5: 'Sangat Puas',
};

interface OrderStatusPageProps {
  initialOrderCode?: string;
  settings: StoreSettings;
  products?: Product[];
  onNavigate: (route: AppRoute) => void;
}

export function OrderStatusPage({
  initialOrderCode,
  settings,
  products = [],
  onNavigate,
}: OrderStatusPageProps) {
  const [orderInput, setOrderInput] = useState(initialOrderCode || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState('');

  // Finished deliverable files state
  const [deliverables, setDeliverables] = useState<OrderDeliverable[]>([]);
  const [loadingDeliverables, setLoadingDeliverables] = useState(false);
  const [deliverablesError, setDeliverablesError] = useState('');

  // Proof submission state
  const [senderName, setSenderName] = useState('');
  const [bankName, setBankName] = useState(settings.bankName || 'Bank BCA');
  const [referenceNote, setReferenceNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofError, setProofError] = useState('');
  const [proofSuccess, setProofSuccess] = useState(false);

  // Post-transaction product ratings state
  const [reviewsByProduct, setReviewsByProduct] = useState<Record<string, ProductReview>>({});
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [draftRatings, setDraftRatings] = useState<Record<string, number>>({});
  const [draftComments, setDraftComments] = useState<Record<string, string>>({});
  const [submittingReviewId, setSubmittingReviewId] = useState<string | null>(null);
  const [reviewErrors, setReviewErrors] = useState<Record<string, string>>({});
  const turnstile = useTurnstileConfig();
  const [proofTurnstileToken, setProofTurnstileToken] = useState('');
  const [proofTurnstileReset, setProofTurnstileReset] = useState(0);
  const [reviewTurnstileToken, setReviewTurnstileToken] = useState('');
  const [reviewTurnstileReset, setReviewTurnstileReset] = useState(0);

  const loadOrderReviews = async (code: string) => {
    setLoadingReviews(true);
    try {
      const list = await fetchOrderReviews(code);
      const map: Record<string, ProductReview> = {};
      for (const r of list) {
        map[r.productId] = r;
      }
      setReviewsByProduct(map);
    } catch {
      // Leave rating form usable even if initial lookup fails
    } finally {
      setLoadingReviews(false);
    }
  };

  const loadDeliverables = async (code: string) => {
    setLoadingDeliverables(true);
    setDeliverablesError('');
    try {
      const files = await fetchOrderDeliverables(code);
      setDeliverables(files);
    } catch {
      setDeliverablesError('Gagal memuat daftar file unduhan. Coba muat ulang halaman.');
    } finally {
      setLoadingDeliverables(false);
    }
  };

  const runLookup = async (raw: string) => {
    const code = raw.trim().toUpperCase();
    setLookupError('');
    setProofSuccess(false);
    setDeliverables([]);
    setDeliverablesError('');
    setReviewsByProduct({});
    setDraftRatings({});
    setDraftComments({});
    setReviewErrors({});
    if (!/^BZ-[A-Z0-9]{6}$/.test(code)) {
      setOrder(null);
      setLookupError('Format nomor pesanan harus BZ-XXXXXX (contoh: BZ-M9X2K1).');
      return;
    }
    setSearching(true);
    try {
      const found = await lookupOrderByCode(code);
      if (!found) {
        setOrder(null);
        setLookupError(`Pesanan dengan nomor ${code} tidak ditemukan.`);
      } else {
        setOrder(found);
        setSenderName(found.customerName);
        void loadDeliverables(found.orderCode);
        if (found.status === 'completed') {
          void loadOrderReviews(found.orderCode);
        }
      }
    } catch {
      setLookupError('Gagal memeriksa status pesanan. Silakan coba lagi.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (initialOrderCode) {
      setOrderInput(initialOrderCode);
      void runLookup(initialOrderCode);
    }
  }, [initialOrderCode]);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(orderInput);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setProofError('');
    if (file && file.size > 5 * 1024 * 1024) {
      setProofError('Ukuran berkas maksimal 5MB.');
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleProofSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProofError('');
    if (!order) return;
    if (!senderName.trim()) {
      setProofError('Masukkan nama pengirim transfer.');
      return;
    }
    if (turnstile.enabled && !proofTurnstileToken) {
      setProofError('Silakan selesaikan verifikasi keamanan Cloudflare terlebih dahulu.');
      return;
    }
    setSubmittingProof(true);
    try {
      if (turnstile.enabled) {
        const check = await verifyTurnstileTokenClient(proofTurnstileToken, 'payment_proof');
        if (!check.verified) {
          setProofError(check.error || 'Verifikasi keamanan gagal. Silakan ulangi verifikasi.');
          setProofTurnstileReset((prev) => prev + 1);
          setSubmittingProof(false);
          return;
        }
      }
      await submitPaymentProof({
        orderCode: order.orderCode,
        method: 'Transfer Bank',
        senderName: senderName.trim(),
        bankName: bankName.trim(),
        amount: order.totalAmount,
        fileName: selectedFile?.name || 'konfirmasi-transfer-manual',
        fileType: selectedFile?.type || 'text/plain',
        fileSize: selectedFile?.size || 0,
        referenceNote: referenceNote.trim(),
      });
      setOrder({ ...order, paymentStatus: 'pending_verification' });
      setProofSuccess(true);
      setSelectedFile(null);
      setReferenceNote('');
      if (turnstile.enabled) setProofTurnstileReset((prev) => prev + 1);
    } catch {
      setProofError('Gagal mengirim bukti pembayaran. Silakan konfirmasi via WhatsApp.');
      if (turnstile.enabled) setProofTurnstileReset((prev) => prev + 1);
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleSubmitReview = async (productId: string, productName: string) => {
    if (!order || order.status !== 'completed') return;
    const chosenRating = draftRatings[productId] || 0;
    if (chosenRating < 1 || chosenRating > 5) {
      setReviewErrors((prev) => ({
        ...prev,
        [productId]: 'Pilih bintang 1 sampai 5 terlebih dahulu.',
      }));
      return;
    }
    if (turnstile.enabled && !reviewTurnstileToken) {
      setReviewErrors((prev) => ({
        ...prev,
        [productId]: 'Silakan selesaikan verifikasi keamanan Cloudflare terlebih dahulu.',
      }));
      return;
    }
    setReviewErrors((prev) => ({ ...prev, [productId]: '' }));
    setSubmittingReviewId(productId);
    try {
      if (turnstile.enabled) {
        const check = await verifyTurnstileTokenClient(reviewTurnstileToken, 'product_review');
        if (!check.verified) {
          setReviewErrors((prev) => ({
            ...prev,
            [productId]: check.error || 'Verifikasi keamanan gagal. Silakan ulangi verifikasi.',
          }));
          setReviewTurnstileReset((prev) => prev + 1);
          setSubmittingReviewId(null);
          return;
        }
      }
      const saved = await submitOrderProductReview({
        orderCode: order.orderCode,
        productId,
        productName,
        customerName: order.customerName,
        rating: chosenRating,
        comment: draftComments[productId] || '',
      });
      setReviewsByProduct((prev) => ({ ...prev, [productId]: saved }));
      if (turnstile.enabled) setReviewTurnstileReset((prev) => prev + 1);
    } catch {
      setReviewErrors((prev) => ({
        ...prev,
        [productId]: 'Gagal menyimpan rating. Pastikan transaksi selesai lalu coba lagi.',
      }));
      if (turnstile.enabled) setReviewTurnstileReset((prev) => prev + 1);
    } finally {
      setSubmittingReviewId(null);
    }
  };

  const resolveOrderItemImage = (productId: string, fallbackUrl?: string) => {
    if (fallbackUrl && fallbackUrl.trim()) return fallbackUrl;
    const found = products.find((p) => p.id === productId);
    return found?.imageUrl || '';
  };

  const getStepState = (step: number): 'done' | 'active' | 'pending' => {
    if (!order) return 'pending';
    if (step === 1) return 'done';
    if (step === 2) {
      if (order.paymentStatus === 'verified') return 'done';
      if (order.paymentStatus === 'pending_verification' || order.status === 'awaiting_payment')
        return 'active';
      return 'pending';
    }
    if (step === 3) {
      if (order.status === 'completed') return 'done';
      if (order.status === 'processing') return 'active';
      return 'pending';
    }
    if (step === 4) {
      return order.status === 'completed' ? 'done' : 'pending';
    }
    return 'pending';
  };

  const canUploadProof =
    order && (order.paymentStatus === 'unpaid' || order.paymentStatus === 'rejected');

  const waHref = formatWhatsAppLink(
    settings.whatsapp,
    order
      ? `Halo ${settings.storeName}, saya ingin konfirmasi pembayaran untuk pesanan ${order.orderCode} senilai ${formatRupiah(order.totalAmount)}.`
      : `Halo ${settings.storeName}, saya butuh bantuan pengecekan status pesanan.`
  );

  return (
    <main className="flex-1 bg-secondary">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 lg:py-12 flex flex-col gap-6">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'store' })}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-on-surface-muted hover:text-on-surface cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Toko</span>
        </button>

        {/* Order Lookup */}
        <section className="bg-surface rounded-2xl border border-outline p-5 sm:p-8 flex flex-col gap-4">
          <header>
            <h1 className="text-xl sm:text-2xl font-bold text-on-surface">Lacak Status Pesanan</h1>
            <p className="text-xs sm:text-sm text-on-surface-muted mt-1">
              Masukkan nomor pesanan Anda untuk melihat progres pesanan dan mengunggah bukti pembayaran.
            </p>
          </header>

          <form onSubmit={handleLookupSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="Contoh: BZ-M9X2K1"
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full sm:rounded-lg bg-secondary sm:bg-surface border border-outline sm:border-outline-strong font-mono text-base sm:text-sm uppercase text-on-surface focus:border-ink focus:bg-surface focus:ring-1 focus:ring-ink focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] py-2.5 rounded-full sm:rounded-lg bg-brand-orange text-on-brand-orange text-sm font-bold hover:bg-brand-orange-hover disabled:opacity-60 whitespace-nowrap cursor-pointer active:scale-[0.98] transition-all"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{searching ? 'Mencari...' : 'Cek Status'}</span>
            </button>
          </form>

          {lookupError && (
            <p role="alert" className="text-sm text-error">
              {lookupError}
            </p>
          )}
        </section>

        {/* Progress Tracker + Proof Upload */}
        <section className="bg-surface rounded-2xl border border-outline p-5 sm:p-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-outline">
            <div>
              <p className="text-xs font-medium text-on-surface-muted">Nomor Pesanan</p>
              <p className="font-mono text-lg font-bold text-on-surface">
                {order ? order.orderCode : 'Belum dipilih'}
              </p>
              {order?.createdAt && (
                <p className="text-xs text-on-surface-muted mt-0.5">
                  Dibuat {formatDateTimeId(order.createdAt)} · {order.customerName}
                </p>
              )}
            </div>
            <div className="text-left sm:text-right text-xs font-semibold">
              <p
                className={
                  order?.status === 'completed' || order?.paymentStatus === 'verified'
                    ? 'text-success'
                    : order?.paymentStatus === 'rejected' || order?.status === 'cancelled'
                    ? 'text-error'
                    : 'text-warning'
                }
              >
                {order
                  ? `${ORDER_STATUS_LABELS[order.status]} · ${PAYMENT_STATUS_LABELS[order.paymentStatus]}`
                  : 'Menunggu Pencarian'}
              </p>
              {order && (
                <p className="font-mono text-sm text-on-surface mt-1 tabular-nums">
                  {formatRupiah(order.totalAmount)}
                </p>
              )}
            </div>
          </div>

          {/* Reference-inspired Connected Horizontal 4-Step Milestone Stepper */}
          <div className="relative py-2">
            <div className="grid grid-cols-4 items-start relative">
              {[
                { step: 1, title: 'Dibuat', sub: 'Tercatat', icon: ClipboardCheck },
                { step: 2, title: 'Bayar', sub: 'Verifikasi', icon: CreditCard },
                { step: 3, title: 'Proses', sub: 'Dikerjakan', icon: Package },
                { step: 4, title: 'Selesai', sub: 'Siap / Kirim', icon: CheckCircle2 },
              ].map((item, idx, arr) => {
                const state = getStepState(item.step);
                const nextState = idx < arr.length - 1 ? getStepState(arr[idx + 1].step) : 'pending';
                const Icon = item.icon;
                const lineActive = state === 'done' && (nextState === 'done' || nextState === 'active');

                return (
                  <div key={item.step} className="relative flex flex-col items-center text-center px-1">
                    {idx < arr.length - 1 && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-[19px] left-1/2 w-full h-[3px] -z-0 transition-colors ${
                          lineActive ? 'bg-brand-orange' : 'bg-outline'
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                        state === 'done'
                          ? 'bg-brand-orange text-on-brand-orange shadow-[0_4px_12px_rgba(249,115,22,0.35)]'
                          : state === 'active'
                          ? 'bg-primary-container text-primary ring-2 ring-brand-orange ring-offset-2 ring-offset-surface'
                          : 'bg-secondary text-on-surface-muted border border-outline'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <span
                      className={`text-xs font-bold mt-2 leading-tight ${
                        state === 'pending' ? 'text-on-surface-muted' : 'text-on-surface'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="hidden sm:block text-[11px] text-on-surface-muted mt-0.5">
                      {item.sub}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Item Breakdown when order found */}
          {order && (
            <div className="rounded-lg border border-outline bg-surface-muted p-4 text-sm">
              <p className="text-xs font-semibold text-on-surface mb-2">Rincian Item</p>
              <ul className="divide-y divide-outline">
                {order.items.map((item, idx) => (
                  <li key={`${item.productId}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                        <SafeImage
                          src={resolveOrderItemImage(item.productId, item.imageUrl)}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-on-surface font-medium break-words">
                          {item.name}
                        </p>
                        <p className="text-xs text-on-surface-muted">
                          {item.quantity} × {formatRupiah(item.price)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-on-surface tabular-nums shrink-0">
                      {formatRupiah(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="pt-3 mt-1 border-t border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-on-surface-muted">
                <span>
                  Transfer ke: <strong className="text-on-surface">{settings.bankName}</strong>{' '}
                  <span className="font-mono text-on-surface">{settings.bankAccountNumber}</span> a.n.{' '}
                  {settings.bankAccountHolder}
                </span>
                {canUploadProof &&
                  settings.paymentGatewayUrl &&
                  isSafeHttpUrl(settings.paymentGatewayUrl) && (
                    <a
                      href={settings.paymentGatewayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full sm:w-fit items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Bayar Online</span>
                    </a>
                  )}
              </div>
            </div>
          )}

          {/* Post-Transaction Rating & Review Section (only when order is completed) */}
          {order && order.status === 'completed' && (() => {
            const uniqueItems = order.items.filter(
              (item, idx, arr) =>
                item.productId &&
                /^[a-zA-Z0-9_-]+$/.test(item.productId) &&
                arr.findIndex((other) => other.productId === item.productId) === idx
            );
            if (uniqueItems.length === 0) return null;
            return (
              <div className="rounded-xl border border-brand-orange/35 bg-primary-container/25 p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-on-surface flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
                      <span>Beri Rating &amp; Ulasan</span>
                    </h2>
                    <p className="text-xs text-on-surface-muted mt-0.5">
                      Transaksi Anda telah selesai. Nilai produk untuk membantu pembeli lain.
                    </p>
                  </div>
                  {loadingReviews && (
                    <span className="text-[11px] text-on-surface-muted">Memuat...</span>
                  )}
                </div>

                <ul className="flex flex-col gap-3">
                  {uniqueItems.map((item) => {
                    const submitted = reviewsByProduct[item.productId];
                    const selectedRating = draftRatings[item.productId] || 0;
                    const commentVal = draftComments[item.productId] || '';
                    const itemError = reviewErrors[item.productId] || '';
                    const isBusy = submittingReviewId === item.productId;

                    return (
                      <li
                        key={item.productId}
                        className="rounded-xl border border-outline bg-surface p-3.5 sm:p-4 flex flex-col gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                            <SafeImage
                              src={resolveOrderItemImage(item.productId, item.imageUrl)}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-on-surface truncate">
                              {item.name}
                            </p>
                            {submitted ? (
                              <p className="inline-flex items-center gap-1 text-xs font-semibold text-success mt-0.5">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ulasan terkirim — terima kasih!</span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-on-surface-muted">
                                {selectedRating > 0
                                  ? `${selectedRating}/5 · ${RATING_LABELS[selectedRating]}`
                                  : 'Ketuk bintang untuk memberi nilai'}
                              </p>
                            )}
                          </div>
                        </div>

                        {submitted ? (
                          <div className="flex flex-col gap-1.5 pt-1 border-t border-outline">
                            <div className="flex items-center gap-1" aria-label={`Rating ${submitted.rating} dari 5`}>
                              {[1, 2, 3, 4, 5].map((starNum) => (
                                <Star
                                  key={starNum}
                                  className={`w-4 h-4 ${
                                    starNum <= submitted.rating
                                      ? 'text-amber-500 fill-amber-500'
                                      : 'text-outline-strong'
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                              <span className="font-mono text-xs font-bold text-on-surface ml-1">
                                {submitted.rating}.0
                              </span>
                            </div>
                            {submitted.comment && (
                              <p className="text-xs text-on-surface-muted leading-relaxed">
                                “{submitted.comment}”
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2.5 pt-1 border-t border-outline">
                            <div
                              className="flex items-center gap-1.5"
                              role="radiogroup"
                              aria-label={`Pilih rating untuk ${item.name}`}
                            >
                              {[1, 2, 3, 4, 5].map((starNum) => {
                                const active = starNum <= selectedRating;
                                return (
                                  <button
                                    key={starNum}
                                    type="button"
                                    role="radio"
                                    aria-checked={selectedRating === starNum}
                                    aria-label={`Beri bintang ${starNum}`}
                                    onClick={() => {
                                      setDraftRatings((prev) => ({
                                        ...prev,
                                        [item.productId]: starNum,
                                      }));
                                      setReviewErrors((prev) => ({ ...prev, [item.productId]: '' }));
                                    }}
                                    className="p-1.5 rounded-lg hover:bg-secondary active:scale-95 transition-transform cursor-pointer"
                                  >
                                    <Star
                                      className={`w-6 h-6 transition-colors ${
                                        active
                                          ? 'text-amber-500 fill-amber-500'
                                          : 'text-outline-strong hover:text-amber-400'
                                      }`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                );
                              })}
                            </div>

                            <textarea
                              rows={2}
                              maxLength={400}
                              value={commentVal}
                              onChange={(e) =>
                                setDraftComments((prev) => ({
                                  ...prev,
                                  [item.productId]: e.target.value,
                                }))
                              }
                              placeholder="Tulis pengalaman singkat Anda (opsional)"
                              className="w-full px-3 py-2 rounded-lg border border-outline-strong bg-surface text-xs text-on-surface focus:border-ink focus:outline-none"
                            />

                            {itemError && (
                              <p role="alert" className="text-xs text-error font-medium">
                                {itemError}
                              </p>
                            )}

                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={isBusy || selectedRating < 1}
                                onClick={() => void handleSubmitReview(item.productId, item.name)}
                                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[38px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.98] transition-all"
                              >
                                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                <span>{isBusy ? 'Mengirim...' : 'Kirim Rating'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {turnstile.enabled && uniqueItems.some((it) => !reviewsByProduct[it.productId]) && (
                  <div className="pt-1">
                    <TurnstileWidget
                      siteKey={turnstile.siteKey}
                      action="product_review"
                      onTokenChange={setReviewTurnstileToken}
                      resetSignal={reviewTurnstileReset}
                    />
                  </div>
                )}
              </div>
            );
          })()}

          {/* Customer Download Section for Finished Deliverables */}
          {order && (
            <div className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-on-surface">
                    File Hasil &amp; Unduhan
                  </h2>
                  <p className="text-xs text-on-surface-muted mt-0.5">
                    Unduh dokumen, desain, atau hasil pekerjaan yang sudah selesai dikirim toko.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loadingDeliverables}
                  onClick={() => void loadDeliverables(order.orderCode)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  {loadingDeliverables ? 'Memuat...' : 'Segarkan'}
                </button>
              </div>

              {deliverablesError && (
                <p role="alert" className="text-xs text-error">
                  {deliverablesError}
                </p>
              )}

              {loadingDeliverables ? (
                <div className="p-4 rounded-lg bg-surface-muted border border-outline text-xs text-on-surface-muted animate-pulse">
                  Memeriksa file unduhan yang tersedia...
                </div>
              ) : deliverables.length === 0 ? (
                <div className="p-4 rounded-lg bg-surface-muted border border-outline text-xs text-on-surface-muted">
                  Belum ada file hasil yang tersedia. File akan muncul di sini setelah pesanan Anda selesai dikerjakan dan diunggah oleh pemilik toko.
                </div>
              ) : (
                <ul className="divide-y divide-outline rounded-lg border border-outline overflow-hidden">
                  {deliverables.map((item) => (
                    <li
                      key={item.id}
                      className="p-3.5 sm:p-4 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                          {item.kind === 'link' ? (
                            <Link2 className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <FileText className="w-5 h-5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface break-words">
                            {item.title}
                          </p>
                          <p className="text-xs text-on-surface-muted">
                            {item.kind === 'link'
                              ? 'Tautan Unduhan Eksternal'
                              : `${item.fileName || 'File'} · ${formatBytes(item.fileSize)}`}{' '}
                            · {formatDateTimeId(item.createdAt)}
                          </p>
                          {item.note && (
                            <p className="text-xs text-on-surface mt-1 break-words">{item.note}</p>
                          )}
                        </div>
                      </div>

                      {item.kind === 'link' && item.downloadUrl && isSafeHttpUrl(item.downloadUrl) ? (
                        <a
                          href={item.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0"
                        >
                          <ExternalLink className="w-4 h-4" aria-hidden="true" />
                          <span>Buka Tautan Unduh</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => downloadDeliverableFile(item)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Unduh File</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Upload Proof Form */}
          <form onSubmit={handleProofSubmit} className="pt-4 border-t border-outline flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-on-surface">Unggah Bukti Pembayaran</h2>

            {proofSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Konfirmasi pembayaran berhasil dikirim. Pemilik toko akan segera memverifikasi pesanan Anda.
                </span>
              </div>
            )}

            {proofError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm"
              >
                {proofError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Nama Pengirim</span>
                <input
                  type="text"
                  required
                  disabled={!canUploadProof}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Sesuai rekening pengirim"
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm bg-surface disabled:bg-secondary disabled:text-on-surface-muted"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Bank / Metode Transfer</span>
                <input
                  type="text"
                  required
                  disabled={!canUploadProof}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="BCA / Mandiri / QRIS"
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm bg-surface disabled:bg-secondary disabled:text-on-surface-muted"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Catatan Transfer (Opsional)</span>
              <input
                type="text"
                disabled={!canUploadProof}
                value={referenceNote}
                onChange={(e) => setReferenceNote(e.target.value)}
                placeholder="No. referensi atau waktu transfer"
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-sm bg-surface disabled:bg-secondary disabled:text-on-surface-muted"
              />
            </label>

            <label
              className={`flex items-center justify-between gap-3 px-4 py-4 rounded-lg border border-dashed ${
                canUploadProof
                  ? 'border-outline-strong bg-surface-muted cursor-pointer hover:border-ink'
                  : 'border-outline bg-secondary/60 cursor-not-allowed opacity-70'
              }`}
            >
              <span className="flex items-center gap-2.5 text-sm text-on-surface-muted">
                <UploadCloud className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <span>
                  {selectedFile
                    ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                    : 'Pilih gambar atau PDF bukti transfer (maksimal 5MB)'}
                </span>
              </span>
              <input
                type="file"
                disabled={!canUploadProof}
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {canUploadProof && turnstile.enabled && (
              <div className="pt-1">
                <TurnstileWidget
                  siteKey={turnstile.siteKey}
                  action="payment_proof"
                  onTokenChange={setProofTurnstileToken}
                  resetSignal={proofTurnstileReset}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface hover:underline"
              >
                <MessageCircle className="w-4 h-4 text-success" aria-hidden="true" />
                <span>Konfirmasi via WhatsApp</span>
              </a>
              <button
                type="submit"
                disabled={!canUploadProof || submittingProof}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-ink text-on-ink text-sm font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submittingProof ? 'Mengirim...' : 'Kirim Bukti Pembayaran'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
