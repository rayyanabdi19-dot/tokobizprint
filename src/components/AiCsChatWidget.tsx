import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageCircle,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  formatRupiah,
  formatWhatsAppLink,
  generateOrderCode,
  isClothingRentalProduct,
} from '../lib/constants';
import { createOrder } from '../lib/storeService';
import type { AppRoute, Order, OrderItem, Product, StoreSettings } from '../types';

interface ServerOrderDraft {
  items: { productId: string; quantity: number }[];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  estimatedShipping: number;
  notes: string;
}

interface ResolvedDraft {
  items: OrderItem[];
  subtotal: number;
  itemCount: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  estimatedShipping: number;
  notes: string;
  needsAddress: boolean;
  stockNotice?: string;
  signature: string;
}

interface SavedOrderReceipt {
  order: Order;
  estimatedShipping: number;
  waSent: boolean;
  waProviderConfigured: boolean;
  waReason?: string;
  waOwnerUrl: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  draft?: ResolvedDraft;
  receipt?: SavedOrderReceipt;
}

interface AiCsChatWidgetProps {
  open: boolean;
  triggerHidden: boolean;
  products: Product[];
  settings: StoreSettings;
  onOpen: () => void;
  onClose: () => void;
  onNavigate: (route: AppRoute) => void;
}

const STARTER_PROMPTS = [
  'Cek harga & stok produk',
  'Info sewa baju',
  'Berapa estimasi ongkir?',
  'Saya mau pesan sekarang',
];

function renderSafeMessageText(text: string) {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function buildInitialMessage(storeName: string): ChatMessage {
  return {
    id: 'welcome',
    role: 'model',
    text: `Halo, selamat datang di ${storeName}! Saya pelayan toko 24 jam siap bantu cek harga, stok, info sewa baju, estimasi ongkir, sampai catat pesanan baru. Mau cari apa hari ini?`,
  };
}

function resolveDraftFromCatalog(
  raw: ServerOrderDraft | null | undefined,
  products: Product[]
): ResolvedDraft | null {
  if (!raw || !Array.isArray(raw.items) || raw.items.length === 0) return null;
  const productMap = new Map(products.map((p) => [p.id, p]));
  const items: OrderItem[] = [];
  const notices: string[] = [];
  let needsAddress = false;

  for (const entry of raw.items) {
    const prod = productMap.get(entry.productId);
    if (!prod) continue;
    const isDigital = prod.type === 'digital';
    if (!isDigital && prod.stock <= 0) {
      notices.push(`Stok ${prod.name} sedang habis.`);
      continue;
    }
    const requestedQty = Math.min(99, Math.max(1, Math.round(Number(entry.quantity || 1))));
    const safeQty = isDigital ? requestedQty : Math.min(prod.stock, requestedQty);
    if (!isDigital && requestedQty > prod.stock) {
      notices.push(`Jumlah ${prod.name} disesuaikan ke sisa stok (${prod.stock}).`);
    }
    if (prod.type === 'physical' || isClothingRentalProduct(prod)) {
      needsAddress = true;
    }
    items.push({
      productId: prod.id,
      name: prod.name,
      price: Math.max(0, Math.round(prod.price)),
      quantity: safeQty,
      type: prod.type,
      imageUrl: prod.imageUrl || '',
    });
  }
  if (items.length === 0) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const customerName = (raw.customerName || '').trim().slice(0, 120);
  const customerPhone = (raw.customerPhone || '').trim().slice(0, 30);
  const customerAddress = (raw.customerAddress || '').trim().slice(0, 500);
  const estimatedShipping = Math.max(0, Math.round(Number(raw.estimatedShipping || 0)));
  const notes = (raw.notes || '').trim().slice(0, 400);
  const signature = `${items.map((i) => `${i.productId}:${i.quantity}`).join(',')}|${customerName}|${customerPhone}|${customerAddress}`;

  return {
    items,
    subtotal,
    itemCount,
    customerName,
    customerPhone,
    customerAddress,
    estimatedShipping,
    notes,
    needsAddress,
    stockNotice: notices.length > 0 ? notices.join(' ') : undefined,
    signature,
  };
}

function canSubmitDraft(draft: ResolvedDraft): boolean {
  const digits = draft.customerPhone.replace(/[^\d]/g, '');
  if (!draft.customerName || digits.length < 6 || draft.items.length === 0) return false;
  if (draft.needsAddress && !draft.customerAddress.trim()) return false;
  return /^[0-9+\-\s()]{6,30}$/.test(draft.customerPhone);
}

function buildOwnerWaMessage(order: Order, storeName: string, estimatedShipping: number): string {
  const itemLines = order.items
    .map((item) => `- ${item.name} (${item.quantity}x) — ${formatRupiah(item.price * item.quantity)}`)
    .join('\n');
  return [
    `Halo admin ${storeName}, ada pesanan baru dari CS AI:`,
    `Kode: ${order.orderCode}`,
    `Nama: ${order.customerName}`,
    `No. WA: ${order.customerPhone}`,
    order.customerAddress ? `Alamat: ${order.customerAddress}` : '',
    '',
    'Pesanan:',
    itemLines,
    '',
    `Subtotal Produk: ${formatRupiah(order.totalAmount)}`,
    estimatedShipping > 0 ? `Estimasi Ongkir: ${formatRupiah(estimatedShipping)}` : '',
    order.notes ? `Catatan: ${order.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function AiCsChatWidget({
  open,
  triggerHidden,
  products,
  settings,
  onOpen,
  onClose,
  onNavigate,
}: AiCsChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    buildInitialMessage(settings.storeName),
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [error, setError] = useState('');
  const [savedSignatures, setSavedSignatures] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);

  const catalogPayload = useMemo(
    () =>
      products.slice(0, 80).map((p) => ({
        id: p.id,
        name: p.name,
        categoryName: p.categoryName || '',
        type: p.type,
        price: p.price,
        compareAtPrice: p.compareAtPrice || 0,
        stock: p.stock,
        specs: p.specs || '',
        description: (p.description || '').slice(0, 200),
        isRental: isClothingRentalProduct(p),
      })),
    [products]
  );

  // Escape key closes chat dialog
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, open, sending, savingOrder]);

  // Focus text box on desktop open
  useEffect(() => {
    if (open && window.innerWidth >= 768) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open]);

  const recordOrderAndNotify = useCallback(
    async (draft: ResolvedDraft): Promise<SavedOrderReceipt | null> => {
      if (submittingRef.current || savedSignatures.includes(draft.signature)) return null;
      if (!canSubmitDraft(draft)) {
        setError(
          draft.needsAddress && !draft.customerAddress.trim()
            ? 'Lengkapi nama, nomor WhatsApp, dan alamat/kota pengiriman sebelum mencatat pesanan.'
            : 'Lengkapi nama dan nomor WhatsApp yang valid dulu sebelum mencatat pesanan.'
        );
        return null;
      }

      submittingRef.current = true;
      setSavingOrder(true);
      setError('');

      try {
        const orderCode = generateOrderCode();
        const combinedNotes = [
          draft.notes,
          draft.estimatedShipping > 0
            ? `Estimasi ongkir: ${formatRupiah(draft.estimatedShipping)}`
            : '',
          'Dicatat via CS AI 24 Jam',
        ]
          .filter(Boolean)
          .join(' | ')
          .slice(0, 500);

        const created = await createOrder({
          orderCode,
          customerName: draft.customerName,
          customerPhone: draft.customerPhone,
          customerAddress: draft.customerAddress,
          channel: 'whatsapp',
          status: 'new',
          paymentStatus: 'unpaid',
          totalAmount: draft.subtotal,
          itemCount: draft.itemCount,
          notes: combinedNotes,
          items: draft.items,
        });

        // Automatically trigger WhatsApp store owner notification via server webhook
        let waSent = false;
        let waProviderConfigured = false;
        let waReason = '';
        try {
          const waRes = await fetch('/api/notify-wa', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderCode: created.orderCode,
              customerName: created.customerName,
              customerPhone: created.customerPhone,
              customerAddress: created.customerAddress || '',
              notes: combinedNotes,
              totalAmount: created.totalAmount,
              estimatedShipping: draft.estimatedShipping,
              storeName: settings.storeName,
              storeWhatsapp: settings.whatsapp,
              items: created.items.map((it) => ({
                name: it.name,
                quantity: it.quantity,
                price: it.price,
              })),
            }),
          });
          const waData = (await waRes.json().catch(() => null)) as {
            sent?: boolean;
            providerConfigured?: boolean;
            reason?: string;
          } | null;
          waSent = Boolean(waData?.sent);
          waProviderConfigured = Boolean(waData?.providerConfigured);
          waReason = waData?.reason || '';
        } catch {
          waSent = false;
          waReason = 'Gagal terhubung ke layanan notifikasi WhatsApp.';
        }

        const waOwnerUrl = formatWhatsAppLink(
          settings.whatsapp,
          buildOwnerWaMessage(created, settings.storeName, draft.estimatedShipping)
        );

        const receipt: SavedOrderReceipt = {
          order: created,
          estimatedShipping: draft.estimatedShipping,
          waSent,
          waProviderConfigured,
          waReason,
          waOwnerUrl,
        };

        setSavedSignatures((prev) => [...prev, draft.signature]);
        setMessages((prev) => [
          ...prev,
          {
            id: `receipt-${created.orderCode}`,
            role: 'model',
            text: waSent
              ? `Pesanan ${created.orderCode} sudah dicatat dan notifikasi otomatis sudah dikirim ke WhatsApp toko.`
              : `Pesanan ${created.orderCode} sudah tersimpan di sistem toko.`,
            receipt,
          },
        ]);

        return receipt;
      } catch {
        setError('Pesanan belum berhasil disimpan ke database. Periksa koneksi internet lalu coba lagi.');
        return null;
      } finally {
        submittingRef.current = false;
        setSavingOrder(false);
      }
    },
    [savedSignatures, settings.storeName, settings.whatsapp]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending || savingOrder) return;

      setError('');
      setInput('');

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
      };
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome' && !m.receipt)
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setSending(true);

      try {
        const res = await fetch('/api/cs-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            catalog: catalogPayload,
            storeInfo: {
              storeName: settings.storeName,
              businessHours: settings.businessHours,
              address: settings.address,
              bankName: settings.bankName,
              bankAccountNumber: settings.bankAccountNumber,
              bankAccountHolder: settings.bankAccountHolder,
              paymentGatewayUrl: settings.paymentGatewayUrl,
              whatsapp: settings.whatsapp,
            },
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          error?: string;
          reply?: string;
          orderAction?: 'none' | 'draft' | 'confirm';
          orderDraft?: ServerOrderDraft | null;
        } | null;

        if (!res.ok || !data || typeof data.reply !== 'string') {
          setError(
            data?.error || 'Asisten CS sedang tidak bisa merespons. Coba kirim ulang sebentar lagi.'
          );
          return;
        }

        const resolvedDraft = resolveDraftFromCatalog(data.orderDraft, products);
        const shouldAutoRecord =
          data.orderAction === 'confirm' &&
          resolvedDraft &&
          canSubmitDraft(resolvedDraft) &&
          !savedSignatures.includes(resolvedDraft.signature);

        const botMsg: ChatMessage = {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply,
          draft: resolvedDraft && !shouldAutoRecord ? resolvedDraft : undefined,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (shouldAutoRecord && resolvedDraft) {
          await recordOrderAndNotify(resolvedDraft);
        }
      } catch {
        setError('Koneksi ke server chat terputus. Pastikan internet aktif lalu coba lagi.');
      } finally {
        setSending(false);
      }
    },
    [
      catalogPayload,
      messages,
      products,
      recordOrderAndNotify,
      savedSignatures,
      savingOrder,
      sending,
      settings,
    ]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleReset = () => {
    setMessages([buildInitialMessage(settings.storeName)]);
    setError('');
    setInput('');
    setSavedSignatures([]);
  };

  return (
    <>
      {/* Floating Trigger Button — positioned safely above mobile LiquidNotchDock */}
      {!open && !triggerHidden && (
        <button
          type="button"
          onClick={onOpen}
          aria-label="Buka chat admin CS 24 jam"
          className="print:hidden fixed z-40 right-3.5 bottom-[calc(96px+env(safe-area-inset-bottom))] md:right-6 md:bottom-6 inline-flex items-center gap-2 rounded-full bg-ink text-on-ink px-3.5 py-2.5 md:px-4 md:py-3 shadow-xl border border-white/15 hover:bg-neutral-800 active:scale-95 transition-transform cursor-pointer"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-brand-orange opacity-75 animate-ping" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-orange" />
          </span>
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="text-xs font-bold tracking-tight whitespace-nowrap">
            <span className="md:hidden">CS 24 Jam</span>
            <span className="hidden md:inline">Tanya CS 24 Jam</span>
          </span>
        </button>
      )}

      {/* Single Active Overlay: AI CS Chat Sheet */}
      {open && (
        <div
          className="print:hidden fixed inset-0 z-50 flex items-end md:items-end justify-center md:justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Chat CS 24 jam ${settings.storeName}`}
        >
          {/* Backdrop */}
          <div
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px] animate-dock-backdrop"
            aria-hidden="true"
          />

          {/* Panel */}
          <div className="relative w-full md:w-[400px] h-[84vh] max-h-[680px] md:h-[600px] md:m-6 bg-surface text-on-surface rounded-t-3xl md:rounded-2xl shadow-2xl border border-outline flex flex-col overflow-hidden animate-dock-sheet">
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-outline bg-ink text-on-ink flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-brand-orange text-on-brand-orange flex items-center justify-center shrink-0">
                  <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold leading-tight truncate">
                    Admin CS {settings.storeName}
                  </h2>
                  <p className="text-[11px] text-white/75 truncate">
                    Aktif 24 jam · harga, stok &amp; ongkir
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {settings.whatsapp && (
                  <a
                    href={formatWhatsAppLink(
                      settings.whatsapp,
                      `Halo admin ${settings.storeName}, saya butuh bantuan terkait pesanan/layanan toko.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Hubungi Admin WhatsApp"
                    aria-label="Hubungi Admin WhatsApp"
                    className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  title="Mulai chat baru"
                  aria-label="Mulai chat baru"
                  className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup chat CS"
                  className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scope & Data Safety Notice */}
            <div className="px-4 py-1.5 bg-secondary border-b border-outline flex items-center gap-1.5 text-[11px] text-on-surface-muted shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
              <span className="truncate">
                Hanya info &amp; catat pesanan baru · Tidak mengubah data toko / pesanan lama
              </span>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-surface-muted"
            >
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  <div
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                        msg.role === 'user'
                          ? 'bg-ink text-on-ink rounded-br-sm'
                          : 'bg-surface text-on-surface border border-outline rounded-bl-sm shadow-2xs'
                      }`}
                    >
                      {renderSafeMessageText(msg.text)}
                    </div>
                  </div>

                  {/* Order Draft Confirmation Card */}
                  {msg.draft && (
                    <div className="bg-surface border border-outline-strong rounded-2xl p-3.5 shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-on-surface">
                          <ShoppingBag className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                          Ringkasan Pesanan
                        </span>
                        <span className="text-[11px] font-semibold text-on-surface-muted tabular-nums">
                          {msg.draft.itemCount} item
                        </span>
                      </div>

                      {msg.draft.stockNotice && (
                        <p className="text-[11px] rounded-lg bg-warning-container/60 text-on-warning-container px-2.5 py-1.5">
                          {msg.draft.stockNotice}
                        </p>
                      )}

                      <div className="divide-y divide-outline text-xs">
                        {msg.draft.items.map((item) => (
                          <div
                            key={`${item.productId}-${item.quantity}`}
                            className="py-1.5 flex items-center justify-between gap-2"
                          >
                            <span className="text-on-surface truncate">
                              {item.name} × {item.quantity}
                            </span>
                            <span className="font-semibold tabular-nums shrink-0 text-on-surface">
                              {formatRupiah(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-outline space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-on-surface-muted">Subtotal Produk</span>
                          <span className="font-bold text-on-surface tabular-nums">
                            {formatRupiah(msg.draft.subtotal)}
                          </span>
                        </div>
                        {msg.draft.estimatedShipping > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-on-surface-muted">Estimasi Ongkir</span>
                            <span className="font-medium text-on-surface tabular-nums">
                              ~{formatRupiah(msg.draft.estimatedShipping)}
                            </span>
                          </div>
                        )}
                      </div>

                      {(msg.draft.customerName || msg.draft.customerPhone || msg.draft.customerAddress) && (
                        <div className="rounded-xl bg-secondary px-3 py-2 text-[11px] text-on-surface-muted space-y-0.5">
                          {msg.draft.customerName && (
                            <p className="text-on-surface font-medium">{msg.draft.customerName}</p>
                          )}
                          {msg.draft.customerPhone && <p>WA: {msg.draft.customerPhone}</p>}
                          {msg.draft.customerAddress && <p>{msg.draft.customerAddress}</p>}
                          {msg.draft.notes && <p>Catatan: {msg.draft.notes}</p>}
                        </div>
                      )}

                      {savedSignatures.includes(msg.draft.signature) ? (
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Pesanan ini sudah tercatat.
                        </p>
                      ) : canSubmitDraft(msg.draft) ? (
                        <button
                          type="button"
                          disabled={savingOrder}
                          onClick={() => void recordOrderAndNotify(msg.draft!)}
                          className="w-full min-h-[40px] rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-on-brand-orange text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          {savingOrder ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              Mencatat pesanan...
                            </>
                          ) : (
                            'Catat Pesanan Sekarang'
                          )}
                        </button>
                      ) : (
                        <p className="text-[11px] text-on-surface-muted">
                          {msg.draft.needsAddress
                            ? 'Kirim nama lengkap, nomor WhatsApp aktif, dan alamat/kota pengiriman di chat agar pesanan bisa dicatat.'
                            : 'Kirim nama lengkap & nomor WhatsApp kamu di chat agar pesanan bisa langsung dicatat.'}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Saved Order Receipt Card */}
                  {msg.receipt && (
                    <div className="bg-success-container/70 border border-success/30 rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                          <div>
                            <p className="text-xs font-bold text-on-success-container">
                              Pesanan Tercatat
                            </p>
                            <p className="font-mono text-sm font-bold text-on-surface">
                              {msg.receipt.order.orderCode}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-on-surface tabular-nums">
                          {formatRupiah(msg.receipt.order.totalAmount)}
                        </span>
                      </div>

                      {msg.receipt.estimatedShipping > 0 && (
                        <p className="text-[11px] text-on-success-container/90">
                          Belum termasuk estimasi ongkir ~{formatRupiah(msg.receipt.estimatedShipping)}.
                        </p>
                      )}

                      <div className="rounded-xl bg-surface/90 border border-outline px-3 py-2 text-[11px] leading-relaxed text-on-surface">
                        {msg.receipt.waSent ? (
                          <span className="font-medium text-success">
                            Notifikasi order otomatis sudah terkirim ke WhatsApp toko.
                          </span>
                        ) : (
                          <span>
                            {msg.receipt.waProviderConfigured
                              ? msg.receipt.waReason || 'Notif WA otomatis gagal dikirim saat ini.'
                              : 'Notif WA otomatis ke toko belum dihubungkan di server.'}{' '}
                            Kamu tetap bisa langsung kirim ringkasan order ke WA admin di bawah.
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {!msg.receipt.waSent && (
                          <a
                            href={msg.receipt.waOwnerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-w-[140px] min-h-[38px] px-3 rounded-xl bg-ink text-on-ink text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                          >
                            <span>Kirim ke WA Toko</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const code = msg.receipt!.order.orderCode;
                            onClose();
                            onNavigate({ page: 'status', orderCode: code });
                          }}
                          className="flex-1 min-w-[130px] min-h-[38px] px-3 rounded-xl bg-surface border border-outline-strong text-on-surface text-xs font-semibold hover:bg-secondary cursor-pointer"
                        >
                          Cek Status Order
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Starter Quick Chips */}
              {messages.length === 1 && !sending && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="px-3 py-1.5 rounded-full bg-surface border border-outline-strong text-xs font-medium text-on-surface hover:border-brand-orange hover:text-primary transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {(sending || savingOrder) && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-surface border border-outline px-3.5 py-2.5 text-xs text-on-surface-muted shadow-2xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
                    <span>{savingOrder ? 'Mencatat pesanan & kirim notif...' : 'Mengetik balasan...'}</span>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-error-container text-on-error-container border border-error/40 px-3 py-2.5 text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-outline bg-surface flex items-center gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={800}
                placeholder="Tanya harga, stok, ongkir, atau pesan..."
                disabled={sending || savingOrder}
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-secondary border border-outline text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-ink disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={sending || savingOrder || !input.trim()}
                aria-label="Kirim pesan"
                className="w-[42px] h-[42px] rounded-xl bg-brand-orange hover:bg-brand-orange-hover text-on-brand-orange inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
