import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Link2,
  MessageCircle,
  Search,
  ShoppingBag,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PRODUCT_TYPE_SHORT,
  PROOF_STATUS_LABELS,
  buildOrderCustomerWhatsAppUrl,
  formatBytes,
  formatDateTimeId,
  formatRupiah,
} from '../lib/constants';
import {
  MAX_INLINE_DELIVERABLE_BYTES,
  addOrderDeliverableLink,
  deleteOrderDeliverable,
  downloadDeliverableFile,
  fetchOrderDeliverables,
  isSafeHttpUrl,
  reviewPaymentProofAdmin,
  updateOrderStatusAdmin,
  uploadOrderDeliverableFile,
} from '../lib/storeService';
import type { Order, OrderDeliverable, OrderStatus, PaymentProof } from '../types';
import { ManualPaymentModal } from './ManualPaymentModal';
import { SafeImage } from './SafeImage';

interface AdminOrdersTabProps {
  orders: Order[];
  storeName: string;
  onRefresh: () => Promise<void>;
}

export function AdminOrdersTab({ orders, storeName, onRefresh }: AdminOrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingCode, setUpdatingCode] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [waPrompt, setWaPrompt] = useState<{ label: string; href: string; orderCode: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Deliverables state for selected order
  const [deliverables, setDeliverables] = useState<OrderDeliverable[]>([]);
  const [loadingDeliverables, setLoadingDeliverables] = useState(false);
  const [uploadKind, setUploadKind] = useState<'file' | 'link'>('file');
  const [dlvTitle, setDlvTitle] = useState('');
  const [dlvNote, setDlvNote] = useState('');
  const [dlvUrl, setDlvUrl] = useState('');
  const [dlvFile, setDlvFile] = useState<File | null>(null);
  const [uploadingDlv, setUploadingDlv] = useState(false);
  const [dlvError, setDlvError] = useState('');
  const [dlvSuccess, setDlvSuccess] = useState('');
  const detailPanelRef = useRef<HTMLElement | null>(null);

  const loadDeliverables = async (orderCode: string) => {
    setLoadingDeliverables(true);
    setDlvError('');
    try {
      const list = await fetchOrderDeliverables(orderCode);
      setDeliverables(list);
    } catch {
      setDlvError('Gagal memuat daftar file hasil pesanan.');
    } finally {
      setLoadingDeliverables(false);
    }
  };

  useEffect(() => {
    if (!selectedOrder) {
      setDeliverables([]);
      setDlvError('');
      setDlvSuccess('');
      return;
    }
    void loadDeliverables(selectedOrder.orderCode);
    setTimeout(() => {
      detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  }, [selectedOrder?.orderCode]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q) {
        const itemsText = o.items.map((i) => i.name).join(' ');
        const hay = `${o.orderCode} ${o.customerName} ${o.customerPhone} ${itemsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, searchQuery]);

  const activeCount = orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length;

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    setUpdatingCode(order.orderCode);
    setNotice('');
    setWaPrompt(null);
    setErrorMsg('');
    try {
      await updateOrderStatusAdmin(order.orderCode, nextStatus);
      setNotice(`Status pesanan ${order.orderCode} diperbarui ke ${ORDER_STATUS_LABELS[nextStatus]}.`);
      if (nextStatus === 'processing' || nextStatus === 'completed') {
        const waHref = buildOrderCustomerWhatsAppUrl(
          order,
          nextStatus === 'completed' ? 'completed' : 'processing',
          storeName
        );
        setWaPrompt({
          orderCode: order.orderCode,
          label:
            nextStatus === 'completed'
              ? `Kirim Info Pesanan Selesai ke WA (${order.customerName})`
              : `Kirim Konfirmasi Diproses ke WA (${order.customerName})`,
          href: waHref,
        });
      }
      if (selectedOrder?.orderCode === order.orderCode) {
        setSelectedOrder({ ...order, status: nextStatus });
      }
      await onRefresh();
    } catch {
      setErrorMsg(`Gagal memperbarui status pesanan ${order.orderCode}. Silakan coba lagi.`);
    } finally {
      setUpdatingCode(null);
    }
  };

  const handleDeliverableFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setDlvError('');
    setDlvSuccess('');
    if (!file) {
      setDlvFile(null);
      return;
    }
    if (file.size > MAX_INLINE_DELIVERABLE_BYTES) {
      setDlvError(
        `Ukuran file (${formatBytes(file.size)}) melebihi batas unggah langsung 650 KB. Gunakan tab "Tautan Unduh" (Google Drive/Dropbox/Figma) untuk file besar.`
      );
      setDlvFile(null);
      e.target.value = '';
      return;
    }
    setDlvFile(file);
    if (!dlvTitle.trim()) {
      setDlvTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleDeliverableSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setDlvError('');
    setDlvSuccess('');

    if (uploadKind === 'file') {
      if (!dlvFile) {
        setDlvError('Pilih file hasil pekerjaan terlebih dahulu.');
        return;
      }
      setUploadingDlv(true);
      try {
        const saved = await uploadOrderDeliverableFile({
          orderCode: selectedOrder.orderCode,
          title: dlvTitle.trim() || dlvFile.name,
          file: dlvFile,
          note: dlvNote.trim(),
        });
        setDeliverables((prev) => [saved, ...prev]);
        setDlvTitle('');
        setDlvNote('');
        setDlvFile(null);
        setDlvSuccess(`File "${saved.title}" berhasil diunggah dan sudah bisa diunduh pembeli.`);
      } catch (err) {
        if (err instanceof Error && err.message === 'FILE_TOO_LARGE') {
          setDlvError(
            'Ukuran file melebihi batas unggah langsung 650 KB. Gunakan tab "Tautan Unduh" untuk file besar.'
          );
        } else if (err instanceof Error && err.message === 'UNSUPPORTED_FILE_TYPE') {
          setDlvError(
            'Format file HTML, SVG, atau JS tidak diizinkan demi keamanan. Gunakan PDF, PNG, JPG, ZIP, DOC, atau tautan unduh.'
          );
        } else {
          setDlvError('Gagal mengunggah file hasil. Periksa koneksi Anda dan coba kembali.');
        }
      } finally {
        setUploadingDlv(false);
      }
    } else {
      if (!dlvTitle.trim()) {
        setDlvError('Masukkan nama file atau judul tautan.');
        return;
      }
      if (!isSafeHttpUrl(dlvUrl)) {
        setDlvError('Masukkan tautan yang valid diawali https:// atau http://');
        return;
      }
      setUploadingDlv(true);
      try {
        const saved = await addOrderDeliverableLink({
          orderCode: selectedOrder.orderCode,
          title: dlvTitle.trim(),
          downloadUrl: dlvUrl.trim(),
          note: dlvNote.trim(),
        });
        setDeliverables((prev) => [saved, ...prev]);
        setDlvTitle('');
        setDlvNote('');
        setDlvUrl('');
        setDlvSuccess(`Tautan "${saved.title}" berhasil disimpan dan sudah bisa dibuka pembeli.`);
      } catch {
        setDlvError('Gagal menyimpan tautan unduhan. Silakan coba lagi.');
      } finally {
        setUploadingDlv(false);
      }
    }
  };

  const handleDeleteDeliverable = async (item: OrderDeliverable) => {
    if (!selectedOrder) return;
    setDlvError('');
    setDlvSuccess('');
    try {
      await deleteOrderDeliverable(selectedOrder.orderCode, item.id, item.title);
      setDeliverables((prev) => prev.filter((d) => d.id !== item.id));
      setDlvSuccess(`File "${item.title}" dihapus dari pesanan.`);
    } catch {
      setDlvError('Gagal menghapus file hasil.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">Manajemen Pesanan</h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Pantau pesanan, lihat foto produk, ubah status, dan unggah file hasil agar bisa langsung diunduh pembeli.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface">
          <ClipboardList className="w-4 h-4 text-primary" aria-hidden="true" />
          <span className="tabular-nums">{activeCount} Pesanan Aktif</span>
        </span>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </span>
          {waPrompt && (
            <a
              href={waPrompt.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 text-brand-orange shrink-0" aria-hidden="true" />
              <span>{waPrompt.label}</span>
            </a>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <section className="bg-surface rounded-xl border border-outline p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Semua (${orders.length})` },
              { id: 'new', label: 'Baru' },
              { id: 'awaiting_payment', label: 'Menunggu Bayar' },
              { id: 'processing', label: 'Diproses' },
              { id: 'completed', label: 'Selesai' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-ink text-on-ink'
                  : 'bg-secondary text-on-secondary hover:bg-outline'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor pesanan, produk, pelanggan..."
            className="w-full pl-9 pr-3 py-2.5 sm:py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
          />
        </div>
      </section>

      {/* Orders Mobile Cards (< md) */}
      <section className="md:hidden flex flex-col gap-3">
        {filteredOrders.length === 0 ? (
          <div className="rounded-xl border border-outline bg-surface p-8 text-center flex flex-col items-center gap-2.5">
            <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
              <ShoppingBag className="w-6 h-6" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold text-on-surface">Belum ada pesanan masuk</h2>
            <p className="text-xs text-on-surface-muted">
              Pesanan baru dari checkout langsung maupun WhatsApp akan muncul di sini.
            </p>
          </div>
        ) : (
          filteredOrders.map((order) => {
            const firstItem = order.items[0];
            const extraCount = Math.max(0, order.items.length - 1);
            return (
              <article
                key={order.orderCode}
                className={`rounded-xl border bg-surface p-4 flex flex-col gap-3 ${
                  selectedOrder?.orderCode === order.orderCode
                    ? 'border-brand-orange ring-1 ring-brand-orange/30'
                    : 'border-outline'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="font-mono text-sm font-bold text-primary hover:underline cursor-pointer"
                    >
                      {order.orderCode}
                    </button>
                    <p className="text-[11px] text-on-surface-muted">
                      {formatDateTimeId(order.createdAt)} ·{' '}
                      {order.channel === 'whatsapp' ? 'WhatsApp' : 'Langsung'}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-on-surface tabular-nums shrink-0">
                    {formatRupiah(order.totalAmount)}
                  </span>
                </div>

                {/* Product Photo & Summary */}
                {firstItem && (
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="flex items-center gap-3 p-2.5 rounded-lg bg-surface-muted border border-outline text-left w-full cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                      <SafeImage
                        src={firstItem.imageUrl}
                        alt={firstItem.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-on-surface line-clamp-1">
                        {firstItem.name}
                      </p>
                      <p className="text-[11px] text-on-surface-muted mt-0.5">
                        {firstItem.quantity}x · {PRODUCT_TYPE_SHORT[firstItem.type]}
                        {extraCount > 0 ? ` · +${extraCount} item lainnya` : ''}
                      </p>
                    </div>
                  </button>
                )}

                <div className="text-xs">
                  <p className="font-semibold text-on-surface">{order.customerName}</p>
                  <p className="font-mono text-on-surface-muted">{order.customerPhone}</p>
                </div>

                <div className="pt-2.5 border-t border-outline flex flex-wrap items-center justify-between gap-2.5">
                  <span
                    className={`text-xs font-semibold ${
                      order.paymentStatus === 'verified'
                        ? 'text-success'
                        : order.paymentStatus === 'rejected'
                        ? 'text-error'
                        : 'text-warning'
                    }`}
                  >
                    {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {(order.status === 'processing' ||
                      order.status === 'completed' ||
                      order.paymentStatus === 'verified') && (
                      <a
                        href={buildOrderCustomerWhatsAppUrl(
                          order,
                          order.status === 'completed'
                            ? 'completed'
                            : order.paymentStatus === 'verified' && order.status !== 'processing'
                            ? 'confirmed'
                            : 'processing',
                          storeName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Kirim WhatsApp ke ${order.customerName}`}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                        <span>WA</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold hover:opacity-90 whitespace-nowrap cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload File</span>
                    </button>
                    <select
                      aria-label={`Ubah status ${order.orderCode}`}
                      disabled={updatingCode === order.orderCode}
                      value={order.status}
                      onChange={(e) => void handleStatusChange(order, e.target.value as OrderStatus)}
                      className="px-2.5 min-h-[38px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface"
                    >
                      <option value="new">Baru</option>
                      <option value="awaiting_payment">Menunggu Bayar</option>
                      <option value="processing">Diproses</option>
                      <option value="completed">Selesai</option>
                      <option value="cancelled">Dibatalkan</option>
                    </select>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Orders Table (md+) */}
      <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
        <table className="w-full text-left border-collapse">
          <thead className="bg-secondary border-b border-outline">
            <tr>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                No. Pesanan
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Produk
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Pelanggan
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Total
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Pembayaran
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Status &amp; File
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-2.5">
                    <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                      <ShoppingBag className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <h2 className="text-sm font-semibold text-on-surface">
                      Belum ada pesanan masuk
                    </h2>
                    <p className="text-xs text-on-surface-muted">
                      Pesanan baru dari checkout langsung maupun WhatsApp akan muncul di tabel ini secara langsung.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => {
                const firstItem = order.items[0];
                const extraCount = Math.max(0, order.items.length - 1);
                return (
                  <tr
                    key={order.orderCode}
                    className={
                      selectedOrder?.orderCode === order.orderCode
                        ? 'bg-primary-container/25'
                        : 'hover:bg-surface-muted'
                    }
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="font-mono text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {order.orderCode}
                      </button>
                      <p className="text-[11px] text-on-surface-muted">
                        {formatDateTimeId(order.createdAt)}
                      </p>
                      <p className="text-[11px] text-on-surface-muted">
                        {order.channel === 'whatsapp' ? 'WhatsApp' : 'Checkout Langsung'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {firstItem ? (
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="flex items-center gap-3 text-left max-w-[230px] cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                            <SafeImage
                              src={firstItem.imageUrl}
                              alt={firstItem.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-on-surface truncate">
                              {firstItem.name}
                            </p>
                            <p className="text-[11px] text-on-surface-muted">
                              {firstItem.quantity}x
                              {extraCount > 0 ? ` · +${extraCount} item lagi` : ''}
                            </p>
                          </div>
                        </button>
                      ) : (
                        <span className="text-xs text-on-surface-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-on-surface">{order.customerName}</p>
                      <p className="text-xs text-on-surface-muted font-mono">{order.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-on-surface text-right tabular-nums whitespace-nowrap">
                      {formatRupiah(order.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          order.paymentStatus === 'verified'
                            ? 'text-success'
                            : order.paymentStatus === 'rejected'
                            ? 'text-error'
                            : 'text-warning'
                        }
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {(order.status === 'processing' ||
                          order.status === 'completed' ||
                          order.paymentStatus === 'verified') && (
                          <a
                            href={buildOrderCustomerWhatsAppUrl(
                              order,
                              order.status === 'completed'
                                ? 'completed'
                                : order.paymentStatus === 'verified' && order.status !== 'processing'
                                ? 'confirmed'
                                : 'processing',
                              storeName
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Kirim notifikasi otomatis ke WhatsApp pelanggan"
                            aria-label={`Kirim WhatsApp ke ${order.customerName}`}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                            <span>WA</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary-container text-xs font-semibold hover:opacity-90 cursor-pointer"
                        >
                          <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>File Hasil</span>
                        </button>
                        <select
                          aria-label={`Ubah status ${order.orderCode}`}
                          disabled={updatingCode === order.orderCode}
                          value={order.status}
                          onChange={(e) => void handleStatusChange(order, e.target.value as OrderStatus)}
                          className="px-2.5 py-1.5 rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface focus:border-ink focus:outline-none"
                        >
                          <option value="new">Baru</option>
                          <option value="awaiting_payment">Menunggu Bayar</option>
                          <option value="processing">Diproses</option>
                          <option value="completed">Selesai</option>
                          <option value="cancelled">Dibatalkan</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      {/* Order Detail & Deliverable Upload Panel */}
      {selectedOrder && (
        <section
          ref={detailPanelRef}
          className="bg-surface rounded-xl border border-outline p-5 sm:p-6 flex flex-col gap-6"
        >
          <div className="flex items-start justify-between gap-4 pb-3 border-b border-outline">
            <div>
              <p className="text-xs text-on-surface-muted">Detail Pesanan &amp; Pengiriman File</p>
              <h2 className="font-mono text-lg font-bold text-on-surface">
                {selectedOrder.orderCode}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="px-3 py-1.5 rounded-lg bg-secondary text-xs font-semibold text-on-surface hover:bg-outline cursor-pointer"
            >
              Tutup
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-semibold text-on-surface-muted">Pemesan</p>
              <p className="font-medium text-on-surface mt-0.5">{selectedOrder.customerName}</p>
              <p className="font-mono text-xs text-on-surface-muted">{selectedOrder.customerPhone}</p>
              {selectedOrder.customerAddress && (
                <p className="text-xs text-on-surface-muted mt-1">{selectedOrder.customerAddress}</p>
              )}
              <a
                href={buildOrderCustomerWhatsAppUrl(
                  selectedOrder,
                  selectedOrder.status === 'completed'
                    ? 'completed'
                    : selectedOrder.paymentStatus === 'verified' && selectedOrder.status !== 'processing'
                    ? 'confirmed'
                    : 'processing',
                  storeName
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                <span>
                  {selectedOrder.status === 'completed'
                    ? 'Kirim WA: Pesanan Selesai'
                    : 'Kirim WA: Konfirmasi Pesanan'}
                </span>
              </a>
            </div>
            <div>
              <p className="text-xs font-semibold text-on-surface-muted">Catatan</p>
              <p className="text-xs text-on-surface mt-0.5">
                {selectedOrder.notes || 'Tidak ada catatan tambahan.'}
              </p>
            </div>
          </div>

          {/* Items with Product Photos */}
          <div>
            <p className="text-xs font-semibold text-on-surface-muted mb-2">Produk yang Dipesan</p>
            <ul className="divide-y divide-outline border border-outline rounded-lg overflow-hidden">
              {selectedOrder.items.map((item, idx) => (
                <li
                  key={`${item.productId}-${idx}`}
                  className="p-3 bg-surface-muted/50 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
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
                      <p className="text-xs text-on-surface-muted">
                        {PRODUCT_TYPE_SHORT[item.type]} · {item.quantity} × {formatRupiah(item.price)}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                    {formatRupiah(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="pt-3 flex justify-between text-sm font-semibold">
              <span>Total Pesanan</span>
              <span className="font-mono tabular-nums">{formatRupiah(selectedOrder.totalAmount)}</span>
            </div>
          </div>

          {/* Upload Finished File / Download Link for Customer */}
          <div className="pt-5 border-t border-outline flex flex-col gap-4">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-on-surface">
                  File Hasil untuk Pelanggan Unduh
                </h3>
                <p className="text-xs text-on-surface-muted mt-0.5">
                  File atau tautan yang dikirim di sini otomatis tampil di halaman Lacak Pesanan ({selectedOrder.orderCode}).
                </p>
              </div>
              <div className="inline-flex w-fit items-center gap-1 p-1 bg-secondary rounded-lg border border-outline">
                <button
                  type="button"
                  onClick={() => {
                    setUploadKind('file');
                    setDlvError('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    uploadKind === 'file'
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload File</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadKind('link');
                    setDlvError('');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    uploadKind === 'link'
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tautan Unduh</span>
                </button>
              </div>
            </header>

            {dlvError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-error-container text-on-error-container border border-error text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{dlvError}</span>
              </div>
            )}

            {dlvSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{dlvSuccess}</span>
              </div>
            )}

            <form
              onSubmit={(e) => void handleDeliverableSubmit(e)}
              className="rounded-xl border border-outline bg-surface-muted p-4 flex flex-col gap-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Judul / Nama File</span>
                  <input
                    type="text"
                    required
                    value={dlvTitle}
                    onChange={(e) => setDlvTitle(e.target.value)}
                    placeholder="Contoh: Sertifikat NIB Resmi / Desain Final"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-sm focus:border-ink focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">Catatan untuk Pembeli (Opsional)</span>
                  <input
                    type="text"
                    value={dlvNote}
                    onChange={(e) => setDlvNote(e.target.value)}
                    placeholder="Contoh: File PDF siap cetak & revisi final"
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-sm focus:border-ink focus:outline-none"
                  />
                </label>
              </div>

              {uploadKind === 'file' ? (
                <label className="flex items-center justify-between gap-3 px-4 py-4 rounded-lg border border-dashed border-outline-strong bg-surface cursor-pointer hover:border-ink">
                  <span className="flex items-center gap-2.5 text-sm text-on-surface-muted min-w-0">
                    <UploadCloud className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                    <span className="break-words">
                      {dlvFile
                        ? `${dlvFile.name} (${formatBytes(dlvFile.size)})`
                        : 'Pilih file PDF, gambar, DOCX, atau ZIP (maks 650 KB untuk unggah langsung)'}
                    </span>
                  </span>
                  <input
                    type="file"
                    onChange={handleDeliverableFileSelect}
                    className="sr-only"
                  />
                </label>
              ) : (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-on-surface">
                    URL Unduhan (Google Drive, Dropbox, Figma, Canva, dll.)
                  </span>
                  <input
                    type="url"
                    required
                    value={dlvUrl}
                    onChange={(e) => setDlvUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs focus:border-ink focus:outline-none"
                  />
                </label>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={uploadingDlv}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
                >
                  {uploadKind === 'file' ? (
                    <UploadCloud className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {uploadingDlv
                      ? 'Mengirim...'
                      : uploadKind === 'file'
                      ? 'Unggah & Kirim File'
                      : 'Simpan Tautan Unduhan'}
                  </span>
                </button>
              </div>
            </form>

            {/* Existing Deliverables */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-on-surface">
                File Terkirim ({deliverables.length})
              </p>
              {loadingDeliverables ? (
                <div className="p-4 rounded-lg border border-outline bg-surface-muted text-xs text-on-surface-muted animate-pulse">
                  Memuat file hasil...
                </div>
              ) : deliverables.length === 0 ? (
                <div className="p-4 rounded-lg border border-outline bg-surface-muted text-xs text-on-surface-muted">
                  Belum ada file hasil yang dikirim untuk pesanan ini.
                </div>
              ) : (
                <ul className="divide-y divide-outline rounded-lg border border-outline overflow-hidden">
                  {deliverables.map((item) => (
                    <li
                      key={item.id}
                      className="p-3.5 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                          {item.kind === 'link' ? (
                            <Link2 className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <FileText className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-on-surface break-words">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-on-surface-muted">
                            {item.kind === 'link'
                              ? 'Tautan Eksternal'
                              : `${item.fileName || 'File'} · ${formatBytes(item.fileSize)}`}{' '}
                            · {formatDateTimeId(item.createdAt)}
                          </p>
                          {item.note && (
                            <p className="text-xs text-on-surface-muted mt-0.5 break-words">
                              {item.note}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.kind === 'link' && item.downloadUrl && isSafeHttpUrl(item.downloadUrl) ? (
                          <a
                            href={item.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Buka</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => downloadDeliverableFile(item)}
                            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary whitespace-nowrap cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Unduh</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Hapus ${item.title}`}
                          onClick={() => void handleDeleteDeliverable(item)}
                          className="w-9 h-9 flex items-center justify-center rounded-lg border border-outline-strong text-error hover:bg-error-container cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

interface AdminPaymentsTabProps {
  proofs: PaymentProof[];
  orders: Order[];
  storeName: string;
  onRefresh: () => Promise<void>;
}

export function AdminPaymentsTab({ proofs, orders, storeName, onRefresh }: AdminPaymentsTabProps) {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [waPrompt, setWaPrompt] = useState<{ label: string; href: string } | null>(null);
  const [manualPayOrder, setManualPayOrder] = useState<Order | null>(null);

  const orderMap = useMemo(() => new Map(orders.map((o) => [o.orderCode, o])), [orders]);

  const unpaidOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'cancelled' &&
          (o.paymentStatus === 'unpaid' ||
            o.paymentStatus === 'pending_verification' ||
            o.paymentStatus === 'rejected')
      ),
    [orders]
  );

  const summary = useMemo(() => {
    const pending = proofs.filter((p) => p.status === 'pending').length;
    const verifiedTotal = proofs
      .filter((p) => p.status === 'verified')
      .reduce((s, p) => s + p.amount, 0);
    const rejected = proofs.filter((p) => p.status === 'rejected').length;
    return { pending, verifiedTotal, totalCount: proofs.length, rejected };
  }, [proofs]);

  const handleDecision = async (proof: PaymentProof, decision: 'verified' | 'rejected') => {
    setProcessingId(proof.id);
    setNotice('');
    setWaPrompt(null);
    try {
      await reviewPaymentProofAdmin(
        proof,
        decision,
        decision === 'verified' ? 'Transfer terkonfirmasi oleh admin.' : 'Bukti belum sesuai.'
      );
      setNotice(
        `Pembayaran ${proof.orderCode} berhasil ${decision === 'verified' ? 'disetujui' : 'ditolak'}.`
      );
      if (decision === 'verified') {
        const matchedOrder = orderMap.get(proof.orderCode);
        if (matchedOrder) {
          setWaPrompt({
            label: `Kirim Konfirmasi WA (${matchedOrder.customerName})`,
            href: buildOrderCustomerWhatsAppUrl(matchedOrder, 'confirmed', storeName),
          });
        }
      }
      await onRefresh();
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            Verifikasi Pembayaran
          </h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Periksa bukti transfer pelanggan sebelum menyetujui pembayaran atau mengirim produk digital.
          </p>
        </div>
        <span className="text-xs font-semibold text-warning tabular-nums">
          {summary.pending} Menunggu Verifikasi
        </span>
      </header>

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-success-container text-on-success-container border border-success text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <span>{notice}</span>
          {waPrompt && (
            <a
              href={waPrompt.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 text-brand-orange shrink-0" aria-hidden="true" />
              <span>{waPrompt.label}</span>
            </a>
          )}
        </div>
      )}

      {/* Summary Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col gap-1">
          <span className="text-xs font-medium text-on-surface-muted">Total Terverifikasi</span>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {formatRupiah(summary.verifiedTotal)}
          </p>
        </article>
        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col gap-1">
          <span className="text-xs font-medium text-on-surface-muted">Bukti Masuk</span>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {summary.totalCount}
          </p>
        </article>
        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col gap-1">
          <span className="text-xs font-medium text-on-surface-muted">Ditolak</span>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {summary.rejected}
          </p>
        </article>
      </section>

      {/* Unpaid Orders — Manual Payment Confirmation */}
      {unpaidOrders.length > 0 && (
        <section className="rounded-xl border border-outline bg-surface p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline">
            <div>
              <h2 className="text-sm font-bold text-on-surface">
                Pesanan Belum Bayar / Menunggu Konfirmasi ({unpaidOrders.length})
              </h2>
              <p className="text-xs text-on-surface-muted">
                Gunakan aksi <strong>Bayar Manual</strong> jika pelanggan membayar tunai di toko, transfer langsung, QRIS, atau e-wallet tanpa unggah bukti.
              </p>
            </div>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {unpaidOrders.map((ord) => (
              <li
                key={ord.orderCode}
                className="rounded-lg border border-outline bg-surface-muted p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-on-surface truncate">
                    {ord.customerName}{' '}
                    <span className="font-mono text-[11px] font-normal text-on-surface-muted">
                      ({ord.orderCode})
                    </span>
                  </p>
                  <p className="text-[11px] text-on-surface-muted">
                    <span className="font-mono font-bold text-on-surface tabular-nums">
                      {formatRupiah(ord.totalAmount)}
                    </span>{' '}
                    · {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setManualPayOrder(ord)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-lg bg-brand-orange text-on-brand-orange text-[11px] font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bayar Manual</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Payment Queue Mobile Cards (< md) */}
      <section className="md:hidden flex flex-col gap-3">
        {proofs.length === 0 ? (
          <div className="rounded-xl border border-outline bg-surface p-8 text-center flex flex-col items-center gap-2.5">
            <span className="w-12 h-12 rounded-full bg-secondary text-on-secondary flex items-center justify-center">
              <FileCheck2 className="w-6 h-6" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold text-on-surface">
              Belum ada bukti pembayaran masuk
            </h2>
            <p className="text-xs text-on-surface-muted">
              Bukti transfer yang diunggah pelanggan akan tampil di antrean ini.
            </p>
          </div>
        ) : (
          proofs.map((proof) => (
            <article
              key={proof.id}
              className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-on-surface">{proof.orderCode}</p>
                  <p className="text-[11px] text-on-surface-muted">
                    {formatDateTimeId(proof.createdAt)}
                  </p>
                </div>
                <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                  {formatRupiah(proof.amount)}
                </span>
              </div>
              <div className="text-xs">
                <p className="font-semibold text-on-surface">{proof.senderName}</p>
                <p className="text-on-surface-muted">
                  {proof.bankName || proof.method} · {proof.fileName || 'Konfirmasi manual'} (
                  {formatBytes(proof.fileSize)})
                </p>
                {proof.referenceNote && (
                  <p className="text-on-surface-muted mt-1">{proof.referenceNote}</p>
                )}
              </div>
              <div className="pt-2.5 border-t border-outline">
                {proof.status === 'pending' ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={processingId === proof.id}
                      onClick={() => void handleDecision(proof, 'verified')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg bg-success text-on-success text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Setujui</span>
                    </button>
                    {orderMap.get(proof.orderCode) && (
                      <button
                        type="button"
                        disabled={processingId === proof.id}
                        onClick={() => setManualPayOrder(orderMap.get(proof.orderCode)!)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-50 cursor-pointer"
                      >
                        <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Bayar Manual</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={processingId === proof.id}
                      onClick={() => void handleDecision(proof, 'rejected')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg border border-error text-error text-xs font-semibold hover:bg-error-container disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tolak</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold ${
                        proof.status === 'verified' ? 'text-success' : 'text-error'
                      }`}
                    >
                      {PROOF_STATUS_LABELS[proof.status]}
                    </span>
                    {proof.status === 'verified' && orderMap.get(proof.orderCode) && (
                      <a
                        href={buildOrderCustomerWhatsAppUrl(
                          orderMap.get(proof.orderCode)!,
                          'confirmed',
                          storeName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                        <span>Kirim WA</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </section>

      {/* Queue Table (md+) */}
      <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
        <table className="w-full text-left border-collapse">
          <thead className="bg-secondary border-b border-outline">
            <tr>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                No. Pesanan
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Pengirim &amp; Metode
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Nominal
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Bukti Transfer
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {proofs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-2.5">
                    <span className="w-12 h-12 rounded-full bg-secondary text-on-secondary flex items-center justify-center">
                      <FileCheck2 className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <h2 className="text-sm font-semibold text-on-surface">
                      Belum ada bukti pembayaran masuk
                    </h2>
                    <p className="text-xs text-on-surface-muted">
                      Bukti transfer yang diunggah pelanggan dari halaman Status Pesanan akan tampil di antrean ini.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              proofs.map((proof) => (
                <tr key={proof.id} className="hover:bg-surface-muted">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-mono text-xs font-semibold text-on-surface">
                      {proof.orderCode}
                    </p>
                    <p className="text-[11px] text-on-surface-muted">
                      {formatDateTimeId(proof.createdAt)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-on-surface">{proof.senderName}</p>
                    <p className="text-xs text-on-surface-muted">
                      {proof.bankName || proof.method}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-on-surface text-right tabular-nums whitespace-nowrap">
                    {formatRupiah(proof.amount)}
                  </td>
                  <td className="px-4 py-3 text-xs text-on-surface-muted">
                    <p className="text-on-surface truncate max-w-[200px]">
                      {proof.fileName || 'Konfirmasi manual'}
                    </p>
                    <p className="text-[11px]">
                      {formatBytes(proof.fileSize)}
                      {proof.referenceNote ? ` · ${proof.referenceNote}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {proof.status === 'pending' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={processingId === proof.id}
                          onClick={() => void handleDecision(proof, 'verified')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-success text-on-success text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Setujui</span>
                        </button>
                        {orderMap.get(proof.orderCode) && (
                          <button
                            type="button"
                            disabled={processingId === proof.id}
                            onClick={() => setManualPayOrder(orderMap.get(proof.orderCode)!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-50 cursor-pointer"
                          >
                            <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bayar Manual</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={processingId === proof.id}
                          onClick={() => void handleDecision(proof, 'rejected')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-error text-error text-xs font-semibold hover:bg-error-container disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            proof.status === 'verified' ? 'text-success' : 'text-error'
                          }`}
                        >
                          {PROOF_STATUS_LABELS[proof.status]}
                        </span>
                        {proof.status === 'verified' && orderMap.get(proof.orderCode) && (
                          <a
                            href={buildOrderCustomerWhatsAppUrl(
                              orderMap.get(proof.orderCode)!,
                              'confirmed',
                              storeName
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-outline-strong bg-surface text-[11px] font-semibold text-on-surface hover:bg-secondary"
                          >
                            <MessageCircle className="w-3 h-3 text-success" aria-hidden="true" />
                            <span>Kirim WA</span>
                          </a>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {manualPayOrder && (
        <ManualPaymentModal
          order={manualPayOrder}
          pendingProofs={proofs.filter(
            (p) => p.status === 'pending' && p.orderCode === manualPayOrder.orderCode
          )}
          storeName={storeName}
          onClose={() => setManualPayOrder(null)}
          onConfirmed={onRefresh}
        />
      )}
    </div>
  );
}
