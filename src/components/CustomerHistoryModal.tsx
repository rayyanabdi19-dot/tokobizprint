import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  History,
  MapPin,
  MessageCircle,
  Package,
  StickyNote,
  X,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRODUCT_TYPE_SHORT,
  formatDateId,
  formatDateTimeId,
  formatRupiah,
  formatWhatsAppLink,
} from '../lib/constants';
import type { CustomerSummary, Order, OrderStatus, PaymentStatus } from '../types';
import { SafeImage } from './SafeImage';

type HistoryFilter = 'all' | 'completed' | 'active' | 'cancelled';

interface CustomerHistoryModalProps {
  customer: CustomerSummary | null;
  orders: Order[];
  onClose: () => void;
}

function getOrderStatusTone(status: OrderStatus): string {
  switch (status) {
    case 'completed':
      return 'bg-success-container text-on-success-container';
    case 'cancelled':
      return 'bg-error-container text-on-error-container';
    case 'processing':
    case 'awaiting_payment':
      return 'bg-warning-container text-on-warning-container';
    default:
      return 'bg-primary-container text-on-primary-container';
  }
}

function getPaymentStatusTone(status: PaymentStatus): string {
  switch (status) {
    case 'verified':
      return 'bg-success-container text-on-success-container';
    case 'rejected':
      return 'bg-error-container text-on-error-container';
    case 'pending_verification':
      return 'bg-warning-container text-on-warning-container';
    default:
      return 'bg-secondary text-on-surface-muted';
  }
}

export function CustomerHistoryModal({
  customer,
  orders,
  onClose,
}: CustomerHistoryModalProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const sortedOrders = useMemo(() => {
    return [...orders].sort(
      (a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)
    );
  }, [orders]);

  useEffect(() => {
    if (!customer) return;
    setFilter('all');
    setExpandedCode(sortedOrders[0]?.orderCode || null);
    setCopiedCode(null);
  }, [customer, sortedOrders]);

  useEffect(() => {
    if (!customer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customer, onClose]);

  const stats = useMemo(() => {
    let completedCount = 0;
    let cancelledCount = 0;
    let activeCount = 0;
    let activeSpent = 0;
    for (const order of sortedOrders) {
      if (order.status === 'completed') {
        completedCount += 1;
        activeSpent += order.totalAmount;
      } else if (order.status === 'cancelled') {
        cancelledCount += 1;
      } else {
        activeCount += 1;
        activeSpent += order.totalAmount;
      }
    }
    return { completedCount, cancelledCount, activeCount, activeSpent };
  }, [sortedOrders]);

  const filteredOrders = useMemo(() => {
    if (filter === 'all') return sortedOrders;
    if (filter === 'completed') return sortedOrders.filter((o) => o.status === 'completed');
    if (filter === 'cancelled') return sortedOrders.filter((o) => o.status === 'cancelled');
    return sortedOrders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled');
  }, [filter, sortedOrders]);

  if (!customer) return null;

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const filterTabs: Array<{ id: HistoryFilter; label: string; count: number }> = [
    { id: 'all', label: 'Semua', count: sortedOrders.length },
    { id: 'completed', label: 'Selesai', count: stats.completedCount },
    { id: 'active', label: 'Proses / Baru', count: stats.activeCount },
    { id: 'cancelled', label: 'Dibatalkan', count: stats.cancelledCount },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-history-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
    >
      <button
        type="button"
        aria-label="Tutup riwayat transaksi pelanggan"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] animate-dock-backdrop cursor-pointer"
      />

      <div className="relative z-10 w-full sm:max-w-3xl max-h-[90vh] bg-surface text-on-surface rounded-t-3xl sm:rounded-2xl border border-outline shadow-2xl flex flex-col overflow-hidden animate-dock-sheet">
        {/* Header */}
        <header className="px-5 py-4 border-b border-outline bg-surface flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <History className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="customer-history-title"
                className="text-base sm:text-lg font-bold text-on-surface truncate"
              >
                {customer.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5 text-xs text-on-surface-muted">
                <a
                  href={formatWhatsAppLink(
                    customer.phone,
                    `Halo ${customer.name}, kami dari admin toko ingin menindaklanjuti pesanan Anda.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-primary hover:underline inline-flex items-center gap-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{customer.phone}</span>
                </a>
                {customer.address && customer.address !== '—' && (
                  <span className="inline-flex items-center gap-1 truncate max-w-full sm:max-w-sm">
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{customer.address}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-2 rounded-lg text-on-surface-muted hover:text-on-surface hover:bg-secondary shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4 bg-surface-muted">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-outline bg-surface p-3">
              <p className="text-[11px] text-on-surface-muted">Total Transaksi</p>
              <p className="text-lg font-bold text-on-surface tabular-nums mt-0.5">
                {sortedOrders.length}
              </p>
            </div>
            <div className="rounded-xl border border-outline bg-surface p-3">
              <p className="text-[11px] text-on-surface-muted">Total Belanja</p>
              <p className="font-mono text-sm sm:text-base font-bold text-on-surface tabular-nums mt-1">
                {formatRupiah(stats.cancelledCount > 0 ? stats.activeSpent : customer.totalSpent)}
              </p>
              {stats.cancelledCount > 0 && (
                <p className="text-[10px] text-on-surface-muted mt-0.5">
                  Di luar {stats.cancelledCount} batal
                </p>
              )}
            </div>
            <div className="rounded-xl border border-outline bg-surface p-3">
              <p className="text-[11px] text-on-surface-muted">Transaksi Selesai</p>
              <p className="text-lg font-bold text-success tabular-nums mt-0.5">
                {stats.completedCount}
              </p>
            </div>
            <div className="rounded-xl border border-outline bg-surface p-3">
              <p className="text-[11px] text-on-surface-muted">Transaksi Terakhir</p>
              <p className="font-mono text-xs sm:text-sm font-semibold text-on-surface mt-1">
                {formatDateId(customer.lastOrderAt)}
              </p>
            </div>
          </div>

          {/* Filter Tabs */}
          {sortedOrders.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter riwayat transaksi">
              {filterTabs.map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-ink text-on-ink'
                        : 'bg-surface border border-outline text-on-surface-muted hover:text-on-surface hover:bg-secondary'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Transactions List */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-xl border border-outline bg-surface p-8 text-center">
              <p className="text-sm font-semibold text-on-surface">
                Tidak ada transaksi pada filter ini
              </p>
              <p className="text-xs text-on-surface-muted mt-1">
                Pilih tab Semua untuk melihat seluruh riwayat pesanan pelanggan ini.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredOrders.map((order) => {
                const isExpanded = expandedCode === order.orderCode;
                const waOrderLink = formatWhatsAppLink(
                  order.customerPhone || customer.phone,
                  `Halo ${order.customerName}, terkait pesanan *${order.orderCode}* senilai ${formatRupiah(
                    order.totalAmount
                  )} (${ORDER_STATUS_LABELS[order.status]}).`
                );

                return (
                  <article
                    key={order.orderCode}
                    className="rounded-xl border border-outline bg-surface overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCode((prev) =>
                          prev === order.orderCode ? null : order.orderCode
                        )
                      }
                      aria-expanded={isExpanded}
                      className="w-full px-4 py-3.5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-surface-muted transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-on-surface">
                            {order.orderCode}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${getOrderStatusTone(
                              order.status
                            )}`}
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${getPaymentStatusTone(
                              order.paymentStatus
                            )}`}
                          >
                            {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                          </span>
                        </div>
                        <p className="text-[11px] text-on-surface-muted">
                          {formatDateTimeId(order.createdAt)} ·{' '}
                          {order.channel === 'direct' ? 'Checkout Langsung' : 'WhatsApp / CS'} ·{' '}
                          {order.itemCount} item
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                          {formatRupiah(order.totalAmount)}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-on-surface-muted" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-on-surface-muted" aria-hidden="true" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-outline bg-surface-muted/60 flex flex-col gap-3">
                        {/* Item Breakdown */}
                        <div className="flex flex-col gap-2">
                          <p className="text-[11px] font-semibold text-on-surface-muted flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Rincian Item ({order.items.length})</span>
                          </p>
                          <div className="rounded-lg border border-outline bg-surface divide-y divide-outline">
                            {order.items.map((item, idx) => (
                              <div
                                key={`${order.orderCode}-${item.productId}-${idx}`}
                                className="p-2.5 flex items-center gap-3"
                              >
                                {item.imageUrl ? (
                                  <div className="w-10 h-10 rounded-lg border border-outline bg-secondary overflow-hidden shrink-0">
                                    <SafeImage
                                      src={item.imageUrl}
                                      alt={item.name}
                                      className="w-full h-full object-contain"
                                      fallbackLabel={item.name.slice(0, 2)}
                                    />
                                  </div>
                                ) : (
                                  <div className="w-10 h-10 rounded-lg border border-outline bg-secondary flex items-center justify-center text-[10px] font-bold text-on-surface-muted shrink-0">
                                    {PRODUCT_TYPE_SHORT[item.type]}
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-on-surface truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[11px] text-on-surface-muted tabular-nums">
                                    {PRODUCT_TYPE_SHORT[item.type]} · {item.quantity} ×{' '}
                                    {formatRupiah(item.price)}
                                  </p>
                                </div>
                                <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                                  {formatRupiah(item.price * item.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Address & Notes */}
                        {(order.customerAddress || order.notes) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            {order.customerAddress && (
                              <div className="rounded-lg border border-outline bg-surface p-2.5 flex items-start gap-2">
                                <MapPin
                                  className="w-3.5 h-3.5 text-on-surface-muted shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold text-on-surface-muted">
                                    Alamat Pengiriman
                                  </p>
                                  <p className="text-xs text-on-surface break-words mt-0.5">
                                    {order.customerAddress}
                                  </p>
                                </div>
                              </div>
                            )}
                            {order.notes && (
                              <div className="rounded-lg border border-outline bg-surface p-2.5 flex items-start gap-2">
                                <StickyNote
                                  className="w-3.5 h-3.5 text-on-surface-muted shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold text-on-surface-muted">
                                    Catatan Pesanan
                                  </p>
                                  <p className="text-xs text-on-surface break-words mt-0.5">
                                    {order.notes}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Per-Order Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopyCode(order.orderCode)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface hover:bg-secondary cursor-pointer"
                            >
                              {copiedCode === order.orderCode ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                                  <span>Kode Disalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Salin Kode</span>
                                </>
                              )}
                            </button>
                            <a
                              href={waOrderLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hubungi via WA</span>
                            </a>
                          </div>

                          <div className="text-right">
                            <span className="text-[11px] text-on-surface-muted mr-2">
                              Total Tagihan
                            </span>
                            <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                              {formatRupiah(order.totalAmount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 py-3 border-t border-outline bg-surface flex items-center justify-between gap-3 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <span className="text-[11px] text-on-surface-muted">
            Menampilkan {filteredOrders.length} dari {sortedOrders.length} transaksi
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[38px] rounded-lg border border-outline-strong bg-secondary text-xs font-semibold text-on-surface hover:bg-outline/60 cursor-pointer"
          >
            Tutup
          </button>
        </footer>
      </div>
    </div>
  );
}
