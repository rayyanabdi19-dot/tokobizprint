import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Shirt,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEPOSIT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  RENTAL_STATUS_LABELS,
  calculateRentalLateFee,
  classifyRentalAlerts,
  extractOrderCodeFromRentalNotes,
  formatDateTimeId,
  formatRupiah,
  formatWhatsAppLink,
  isClothingRentalProduct,
} from '../lib/constants';
import {
  deleteRentalAdmin,
  saveRentalAdmin,
  updateRentalQuickStatusAdmin,
} from '../lib/storeService';
import type {
  Category,
  ClothingRental,
  DepositStatus,
  Order,
  Product,
  RentalStatus,
  StoreSettings,
} from '../types';
import { AdminRentalProductsSection } from './AdminRentalProductsSection';
import { RentalAlertsBanner } from './RentalAlertsBanner';
import { RentalReceiptModal } from './RentalReceiptModal';
import { SafeImage } from './SafeImage';

interface AdminRentalsTabProps {
  rentals: ClothingRental[];
  orders: Order[];
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  onOpenOrders: () => void;
  onRefresh: () => Promise<void>;
}

const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'All Size'];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortIsoDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const d = new Date(`${iso}T00:00:00`);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function isRentalOverdue(rental: ClothingRental, todayStr: string): boolean {
  return (
    (rental.status === 'picked_up' || rental.status === 'booked') &&
    Boolean(rental.endDate) &&
    rental.endDate < todayStr
  );
}

export function AdminRentalsTab({
  rentals,
  orders,
  products,
  categories,
  settings,
  onOpenOrders,
  onRefresh,
}: AdminRentalsTabProps) {
  const [activeView, setActiveView] = useState<'schedule' | 'history' | 'products'>('schedule');
  const todayStr = useMemo(() => getTodayIso(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RentalStatus | 'overdue'>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'checkout' | 'manual' | 'done'>('all');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [receiptRental, setReceiptRental] = useState<ClothingRental | null>(null);

  // Form panel state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClothingRental | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [productId, setProductId] = useState('');
  const [productName, setProductName] = useState('');
  const [size, setSize] = useState('M');
  const [quantity, setQuantity] = useState('1');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(() => addDaysIso(todayStr, 3));
  const [rentalPrice, setRentalPrice] = useState('275000');
  const [depositAmount, setDepositAmount] = useState('150000');
  const [depositStatus, setDepositStatus] = useState<DepositStatus>('held');
  const [status, setStatus] = useState<RentalStatus>('booked');
  const [notes, setNotes] = useState('');
  const [actualReturnDate, setActualReturnDate] = useState('');
  const [lateDays, setLateDays] = useState('0');
  const [lateFeeAmount, setLateFeeAmount] = useState('0');
  const [lateFeePaid, setLateFeePaid] = useState(false);
  const [saving, setSaving] = useState(false);

  const rentalProductOptions = useMemo(() => {
    const tagged = products.filter((p) => isClothingRentalProduct(p));
    return tagged.length > 0 ? tagged : products.filter((p) => p.type === 'physical');
  }, [products]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const orderMap = useMemo(() => new Map(orders.map((o) => [o.orderCode, o])), [orders]);

  // Unified transaction history: combines storefront clothing rental orders + manual bookings
  const rentalHistory = useMemo(() => {
    const seenRefs = new Set<string>();
    const entries: {
      id: string;
      source: 'checkout' | 'manual';
      refCode: string;
      orderCode?: string;
      customerName: string;
      customerPhone: string;
      productName: string;
      imageUrl?: string;
      quantity: number;
      size: string;
      amount: number;
      depositAmount: number;
      statusLabel: string;
      paymentLabel: string;
      isPaid: boolean;
      isDone: boolean;
      date?: Date | null;
      periodText: string;
    }[] = [];

    for (const r of rentals) {
      const linkedOrderCode = extractOrderCodeFromRentalNotes(r.notes);
      const linkedOrder = linkedOrderCode ? orderMap.get(linkedOrderCode) : undefined;
      if (linkedOrderCode) {
        seenRefs.add(`${linkedOrderCode}::${r.productId || r.productName.toLowerCase()}`);
      }
      const prod = r.productId ? productMap.get(r.productId) : undefined;
      const isPaid = linkedOrder
        ? linkedOrder.paymentStatus === 'verified'
        : r.status === 'picked_up' || r.status === 'returned';
      entries.push({
        id: `rnt-${r.id}`,
        source: linkedOrderCode ? 'checkout' : 'manual',
        refCode: r.rentalCode,
        orderCode: linkedOrderCode || undefined,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        productName: r.productName,
        imageUrl: prod?.imageUrl || '',
        quantity: r.quantity,
        size: r.size,
        amount: r.rentalPrice,
        depositAmount: r.depositAmount,
        statusLabel: RENTAL_STATUS_LABELS[r.status],
        paymentLabel: linkedOrder
          ? PAYMENT_STATUS_LABELS[linkedOrder.paymentStatus]
          : isPaid
          ? 'Tercatat'
          : 'Booking',
        isPaid,
        isDone: r.status === 'returned',
        date: linkedOrder?.createdAt || r.createdAt || r.updatedAt,
        periodText: `${formatShortIsoDate(r.startDate)} – ${formatShortIsoDate(r.endDate)}`,
      });
    }

    // Include any storefront rental order item not yet synced into /rentals
    for (const order of orders) {
      for (const item of order.items) {
        const prod = productMap.get(item.productId);
        const isRental =
          item.type === 'physical' &&
          (prod ? isClothingRentalProduct(prod) : isClothingRentalProduct(item));
        if (!isRental) continue;
        const key = `${order.orderCode}::${item.productId || item.name.toLowerCase()}`;
        if (seenRefs.has(key)) continue;
        seenRefs.add(key);
        entries.push({
          id: `ord-${order.orderCode}-${item.productId}`,
          source: 'checkout',
          refCode: order.orderCode,
          orderCode: order.orderCode,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          productName: item.name,
          imageUrl: item.imageUrl || prod?.imageUrl || '',
          quantity: item.quantity,
          size: 'All Size',
          amount: item.price * item.quantity,
          depositAmount: 0,
          statusLabel: ORDER_STATUS_LABELS[order.status],
          paymentLabel: PAYMENT_STATUS_LABELS[order.paymentStatus],
          isPaid: order.paymentStatus === 'verified',
          isDone: order.status === 'completed',
          date: order.createdAt || order.updatedAt,
          periodText: 'Menunggu jadwal ambil',
        });
      }
    }

    return entries.sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  }, [rentals, orders, orderMap, productMap]);

  const historyStats = useMemo(() => {
    const totalCount = rentalHistory.length;
    const paidRevenue = rentalHistory
      .filter((h) => h.isPaid)
      .reduce((s, h) => s + h.amount, 0);
    const awaitingCount = rentalHistory.filter((h) => !h.isPaid && !h.isDone).length;
    return { totalCount, paidRevenue, awaitingCount };
  }, [rentalHistory]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rentalHistory.filter((h) => {
      if (historyFilter === 'checkout' && h.source !== 'checkout') return false;
      if (historyFilter === 'manual' && h.source !== 'manual') return false;
      if (historyFilter === 'done' && !h.isDone) return false;
      if (q) {
        const hay = `${h.refCode} ${h.orderCode || ''} ${h.customerName} ${h.customerPhone} ${h.productName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rentalHistory, historyFilter, searchQuery]);

  const rentalAlerts = useMemo(
    () => classifyRentalAlerts(rentals, settings, todayStr),
    [rentals, settings, todayStr]
  );

  const stats = useMemo(() => {
    const activeCount = rentals.filter((r) => r.status === 'picked_up').length;
    const bookedCount = rentals.filter((r) => r.status === 'booked').length;
    const overdueCount = rentals.filter((r) => isRentalOverdue(r, todayStr)).length;
    const heldDepositTotal = rentals
      .filter((r) => r.depositStatus === 'held' && r.status !== 'cancelled')
      .reduce((s, r) => s + (r.depositAmount || 0), 0);
    return { activeCount, bookedCount, overdueCount, heldDepositTotal };
  }, [rentals, todayStr]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rentals.filter((r) => {
      if (statusFilter === 'overdue') {
        if (!isRentalOverdue(r, todayStr)) return false;
      } else if (statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.rentalCode} ${r.customerName} ${r.customerPhone} ${r.productName} ${r.size}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rentals, searchQuery, statusFilter, todayStr]);

  const openNewForm = (prefillProduct?: Product) => {
    const first = prefillProduct || rentalProductOptions[0];
    setEditing(null);
    setCustomerName('');
    setCustomerPhone('');
    setProductId(first?.id || '');
    setProductName(first?.name || '');
    setSize('M');
    setQuantity('1');
    setStartDate(todayStr);
    setEndDate(addDaysIso(todayStr, 3));
    setRentalPrice(first ? String(first.price) : '275000');
    setDepositAmount('150000');
    setDepositStatus('held');
    setStatus('booked');
    setNotes('');
    setActualReturnDate('');
    setLateDays('0');
    setLateFeeAmount('0');
    setLateFeePaid(false);
    setError('');
    setNotice('');
    setActiveView('schedule');
    setFormOpen(true);
  };

  const openEditForm = (rental: ClothingRental) => {
    setEditing(rental);
    setCustomerName(rental.customerName);
    setCustomerPhone(rental.customerPhone);
    setProductId(rental.productId || '');
    setProductName(rental.productName);
    setSize(rental.size || 'All Size');
    setQuantity(String(rental.quantity || 1));
    setStartDate(rental.startDate || todayStr);
    setEndDate(rental.endDate || todayStr);
    setRentalPrice(String(rental.rentalPrice || 0));
    setDepositAmount(String(rental.depositAmount || 0));
    setDepositStatus(rental.depositStatus);
    setStatus(rental.status);
    setNotes(rental.notes || '');
    setActualReturnDate(rental.actualReturnDate || '');
    setLateDays(String(rental.lateDays || 0));
    setLateFeeAmount(String(rental.lateFeeAmount || 0));
    setLateFeePaid(Boolean(rental.lateFeePaid));
    setError('');
    setNotice('');
    setFormOpen(true);
  };

  const handleAutoCalculateFormFee = () => {
    const refDate = actualReturnDate && /^\d{4}-\d{2}-\d{2}$/.test(actualReturnDate)
      ? actualReturnDate
      : todayStr;
    const preview = calculateRentalLateFee(
      {
        endDate,
        quantity: Math.max(1, Number(quantity) || 1),
        depositAmount: Math.max(0, Number(depositAmount) || 0),
        depositStatus,
        status,
        lateFeeRateApplied: editing?.status === 'returned' ? editing.lateFeeRateApplied : undefined,
      },
      settings,
      refDate
    );
    if (!actualReturnDate && status === 'returned') {
      setActualReturnDate(refDate);
    }
    setLateDays(String(preview.chargeableDays));
    setLateFeeAmount(String(preview.calculatedFee));
  };

  const handleProductSelect = (selectedId: string) => {
    setProductId(selectedId);
    const found = products.find((p) => p.id === selectedId);
    if (found) {
      setProductName(found.name);
      setRentalPrice(String(found.price));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!customerName.trim()) {
      setError('Nama penyewa wajib diisi.');
      return;
    }
    if (!/^[0-9+\-\s()]{6,30}$/.test(customerPhone.trim())) {
      setError('Nomor WhatsApp tidak valid (contoh: 081234567890).');
      return;
    }
    if (!productName.trim()) {
      setError('Nama baju / kostum wajib diisi.');
      return;
    }
    if (endDate < startDate) {
      setError('Tanggal kembali tidak boleh lebih awal dari tanggal ambil.');
      return;
    }
    const storeRate = Math.max(0, Math.round(Number(settings.rentalLateFeePerDay) || 0));
    const parsedLateFee = Math.max(0, Math.round(Number(lateFeeAmount) || 0));
    const parsedLateDays = Math.min(3650, Math.max(0, Math.round(Number(lateDays) || 0)));
    const resolvedReturnDate =
      actualReturnDate && /^\d{4}-\d{2}-\d{2}$/.test(actualReturnDate)
        ? actualReturnDate
        : status === 'returned'
        ? todayStr
        : '';

    setSaving(true);
    try {
      await saveRentalAdmin(
        {
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          productId,
          productName: productName.trim(),
          size: size.trim() || 'All Size',
          quantity: Math.max(1, Number(quantity) || 1),
          startDate,
          endDate,
          rentalPrice: Math.max(0, Number(rentalPrice) || 0),
          depositAmount: Math.max(0, Number(depositAmount) || 0),
          depositStatus,
          status,
          notes: notes.trim(),
          actualReturnDate: resolvedReturnDate,
          lateDays: parsedLateDays,
          lateFeeAmount: parsedLateFee,
          lateFeeRateApplied:
            parsedLateFee > 0 || parsedLateDays > 0 || status === 'returned'
              ? editing?.lateFeeRateApplied ?? storeRate
              : 0,
          lateFeePaid: parsedLateFee > 0 ? lateFeePaid : false,
        },
        editing ? { id: editing.id, rentalCode: editing.rentalCode } : undefined
      );
      setFormOpen(false);
      setNotice(
        editing
          ? `Data sewa ${editing.rentalCode} berhasil diperbarui.`
          : 'Booking sewa baju baru berhasil dicatat.'
      );
      await onRefresh();
    } catch {
      setError('Gagal menyimpan data sewa baju. Periksa koneksi Anda lalu coba kembali.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (
    rental: ClothingRental,
    patch: {
      status?: RentalStatus;
      depositStatus?: DepositStatus;
      actualReturnDate?: string;
      lateDays?: number;
      lateFeeAmount?: number;
      lateFeeRateApplied?: number;
      lateFeePaid?: boolean;
    },
    successMsg: string
  ) => {
    setBusyId(rental.id);
    setError('');
    setNotice('');
    try {
      await updateRentalQuickStatusAdmin(rental, patch);
      setNotice(successMsg);
      await onRefresh();
    } catch {
      setError('Gagal memperbarui status sewa.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkReturnedWithFee = async (
    rental: ClothingRental,
    returnDate: string,
    chargeableDays: number,
    feeAmount: number,
    rateApplied: number
  ) => {
    setBusyId(rental.id);
    setError('');
    setNotice('');
    try {
      const patch = {
        status: 'returned' as RentalStatus,
        actualReturnDate: returnDate,
        lateDays: chargeableDays,
        lateFeeAmount: feeAmount,
        lateFeeRateApplied: rateApplied,
      };
      await updateRentalQuickStatusAdmin(rental, patch);
      const updated: ClothingRental = { ...rental, ...patch };
      setReceiptRental(updated);
      setNotice(
        feeAmount > 0
          ? `Baju ${rental.rentalCode} dikembalikan. Denda keterlambatan ${formatRupiah(feeAmount)} terkunci di struk.`
          : `Baju ${rental.rentalCode} ditandai sudah dikembalikan tepat waktu.`
      );
      await onRefresh();
    } catch {
      setError('Gagal memperbarui pengembalian sewa.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReturnRental = async (rental: ClothingRental) => {
    const fee = calculateRentalLateFee(rental, settings, todayStr);
    if (fee.effectiveFee > 0 || fee.overdueDays > 0) {
      await handleMarkReturnedWithFee(
        rental,
        todayStr,
        fee.chargeableDays,
        fee.effectiveFee,
        fee.ratePerDay
      );
      return;
    }
    await handleQuickPatch(
      rental,
      {
        status: 'returned',
        actualReturnDate: todayStr,
        lateDays: 0,
        lateFeeAmount: 0,
        lateFeeRateApplied: fee.ratePerDay,
      },
      `Baju ${rental.rentalCode} ditandai sudah dikembalikan tepat waktu.`
    );
  };

  const handleToggleLateFeePaid = async (rental: ClothingRental, nextPaid: boolean) => {
    setBusyId(rental.id);
    setError('');
    setNotice('');
    try {
      await updateRentalQuickStatusAdmin(rental, { lateFeePaid: nextPaid });
      setReceiptRental((prev) =>
        prev && prev.id === rental.id ? { ...prev, lateFeePaid: nextPaid } : prev
      );
      setNotice(
        nextPaid
          ? `Denda ${rental.rentalCode} ditandai sudah lunas.`
          : `Denda ${rental.rentalCode} ditandai belum lunas.`
      );
      await onRefresh();
    } catch {
      setError('Gagal memperbarui status pembayaran denda.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (rental: ClothingRental) => {
    setBusyId(rental.id);
    setError('');
    setNotice('');
    try {
      await deleteRentalAdmin(rental);
      setNotice(`Data sewa ${rental.rentalCode} dihapus.`);
      await onRefresh();
    } catch {
      setError('Gagal menghapus data sewa.');
    } finally {
      setBusyId(null);
    }
  };

  const statusTone = (r: ClothingRental): string => {
    if (isRentalOverdue(r, todayStr)) return 'text-error font-semibold';
    switch (r.status) {
      case 'picked_up':
        return 'text-primary font-semibold';
      case 'booked':
        return 'text-warning font-semibold';
      case 'returned':
        return 'text-success font-semibold';
      default:
        return 'text-on-surface-muted';
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            Kelola Sewa Baju &amp; Kostum
          </h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Atur katalog produk baju (foto, ukuran, harga, deskripsi) serta jadwal pengambilan dan pengembalian penyewa.
          </p>
          <p className="text-xs text-on-surface-muted mt-1 font-medium">
            Tarif denda aktif:{' '}
            <span className="font-mono text-on-surface">
              {formatRupiah(settings.rentalLateFeePerDay ?? 0)}
            </span>{' '}
            / hari / set · Toleransi{' '}
            <span className="font-mono text-on-surface">
              {settings.rentalGracePeriodDays ?? 0}
            </span>{' '}
            hari (diatur di menu Pengaturan).
          </p>
        </div>
        {activeView === 'schedule' && (
          <button
            type="button"
            onClick={() => openNewForm()}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Sewa Baru</span>
          </button>
        )}
      </header>

      {/* Sub-Menu Switcher: Jadwal Sewa vs Riwayat Transaksi vs Kelola Produk Baju */}
      <div className="inline-flex max-w-full overflow-x-auto no-scrollbar items-center gap-1 p-1 bg-surface rounded-lg border border-outline">
        <button
          type="button"
          onClick={() => setActiveView('schedule')}
          className={`px-3.5 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'schedule'
              ? 'bg-ink text-on-ink'
              : 'text-on-surface-muted hover:text-on-surface'
          }`}
        >
          Jadwal Sewa ({rentals.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveView('history')}
          className={`px-3.5 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'history'
              ? 'bg-ink text-on-ink'
              : 'text-on-surface-muted hover:text-on-surface'
          }`}
        >
          Riwayat Transaksi ({rentalHistory.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveView('products')}
          className={`px-3.5 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'products'
              ? 'bg-ink text-on-ink'
              : 'text-on-surface-muted hover:text-on-surface'
          }`}
        >
          Produk Baju ({rentalProductOptions.length})
        </button>
      </div>

      {activeView === 'products' ? (
        <AdminRentalProductsSection
          products={rentalProductOptions}
          categories={categories}
          onRefresh={onRefresh}
          onCreateBookingForProduct={(prod) => openNewForm(prod)}
        />
      ) : activeView === 'history' ? (
        <div className="flex flex-col gap-5">
          {/* History Summary KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Total Transaksi Sewa</span>
              <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
                {historyStats.totalCount}
              </p>
              <span className="text-[11px] text-on-surface-muted">
                Checkout toko &amp; booking manual
              </span>
            </article>
            <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Omzet Sewa Tercatat</span>
              <p className="font-mono text-xl sm:text-2xl font-bold text-on-surface tabular-nums truncate">
                {formatRupiah(historyStats.paidRevenue)}
              </p>
              <span className="text-[11px] text-on-surface-muted">
                Pembayaran terverifikasi / aktif
              </span>
            </article>
            <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1">
              <span className="text-xs text-on-surface-muted">Menunggu Pembayaran / Ambil</span>
              <p className="font-mono text-2xl font-bold text-warning tabular-nums">
                {historyStats.awaitingCount}
              </p>
              <span className="text-[11px] text-on-surface-muted">
                Perlu tindak lanjut admin
              </span>
            </article>
          </section>

          {/* History Filter Bar */}
          <section className="bg-surface rounded-xl border border-outline p-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Semua (${rentalHistory.length})` },
                  { id: 'checkout', label: 'Checkout Toko' },
                  { id: 'manual', label: 'Input Manual' },
                  { id: 'done', label: 'Selesai / Kembali' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    historyFilter === tab.id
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
                placeholder="Cari kode, nama penyewa, baju..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs focus:border-ink focus:outline-none"
              />
            </div>
          </section>

          {/* History Mobile Cards */}
          <section className="md:hidden flex flex-col gap-3">
            {filteredHistory.length === 0 ? (
              <div className="rounded-xl border border-outline bg-surface p-8 text-center text-xs text-on-surface-muted">
                Belum ada riwayat transaksi sewa baju. Transaksi dari checkout toko akan otomatis masuk ke sini.
              </div>
            ) : (
              filteredHistory.map((h) => (
                <article
                  key={h.id}
                  className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                      <SafeImage src={h.imageUrl} alt={h.productName} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] text-on-surface-muted">
                        {h.refCode}
                        {h.orderCode && h.orderCode !== h.refCode ? ` · ${h.orderCode}` : ''}
                      </p>
                      <p className="text-sm font-bold text-on-surface truncate">{h.productName}</p>
                      <p className="text-xs text-on-surface-muted">
                        {h.customerName} · {h.quantity} set ({h.size})
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs bg-surface-muted rounded-lg p-3 border border-outline">
                    <div>
                      <p className="text-[11px] text-on-surface-muted">
                        {h.source === 'checkout' ? 'Checkout Toko' : 'Input Manual'}
                      </p>
                      <p className="font-medium text-on-surface">{h.periodText}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-bold text-on-surface tabular-nums">
                        {formatRupiah(h.amount)}
                      </p>
                      <p className={`text-[11px] font-semibold ${h.isPaid ? 'text-success' : 'text-warning'}`}>
                        {h.paymentLabel} · {h.statusLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={formatWhatsAppLink(
                        h.customerPhone,
                        `Halo Kak ${h.customerName}, info transaksi sewa ${h.productName} (${h.orderCode || h.refCode}). Terima kasih!`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                      <span>WA</span>
                    </a>
                    {h.orderCode && (
                      <button
                        type="button"
                        onClick={onOpenOrders}
                        className="px-3 min-h-[36px] rounded-lg bg-secondary text-xs font-semibold text-on-surface cursor-pointer"
                      >
                        Lihat Pesanan
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>

          {/* History Desktop Table */}
          <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
            <table className="w-full text-left border-collapse">
              <thead className="bg-secondary border-b border-outline">
                <tr>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Kode &amp; Tanggal
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Produk Sewa
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Penyewa
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                    Sumber &amp; Jadwal
                  </th>
                  <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                    Nominal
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
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-xs text-on-surface-muted">
                      Belum ada riwayat transaksi sewa baju. Transaksi dari checkout toko akan otomatis tercatat di sini.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-surface-muted">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-on-surface">{h.refCode}</p>
                        {h.orderCode && h.orderCode !== h.refCode && (
                          <p className="font-mono text-[11px] text-primary">Order: {h.orderCode}</p>
                        )}
                        <p className="text-[11px] text-on-surface-muted">{formatDateTimeId(h.date)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5 max-w-[220px]">
                          <div className="w-9 h-9 rounded-lg overflow-hidden bg-secondary border border-outline shrink-0">
                            <SafeImage src={h.imageUrl} alt={h.productName} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-on-surface truncate">{h.productName}</p>
                            <p className="text-[11px] text-on-surface-muted">
                              {h.quantity} set · {h.size}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-on-surface">{h.customerName}</p>
                        <p className="font-mono text-[11px] text-on-surface-muted">{h.customerPhone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <p className="font-medium text-on-surface">
                          {h.source === 'checkout' ? 'Checkout Toko' : 'Input Manual'}
                        </p>
                        <p className="text-[11px] text-on-surface-muted">{h.periodText}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-on-surface tabular-nums whitespace-nowrap">
                        <p>{formatRupiah(h.amount)}</p>
                        {h.depositAmount > 0 && (
                          <p className="text-[10px] font-normal text-on-surface-muted">
                            Dep {formatRupiah(h.depositAmount)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <p className={`font-semibold ${h.isPaid ? 'text-success' : 'text-warning'}`}>
                          {h.paymentLabel}
                        </p>
                        <p className="text-[11px] text-on-surface-muted">{h.statusLabel}</p>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={formatWhatsAppLink(
                              h.customerPhone,
                              `Halo Kak ${h.customerName}, info transaksi sewa ${h.productName} (${h.orderCode || h.refCode}). Terima kasih!`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded hover:bg-secondary text-success"
                            aria-label={`WA ${h.customerName}`}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                          {h.orderCode && (
                            <button
                              type="button"
                              onClick={onOpenOrders}
                              className="px-2.5 py-1 rounded border border-outline-strong bg-surface text-[11px] font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                            >
                              Pesanan
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-2">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Sedang Disewa</span>
            <Shirt className="w-4 h-4 text-primary" aria-hidden="true" />
          </span>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {stats.activeCount}
          </p>
        </article>
        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-2">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Booking</span>
            <CalendarClock className="w-4 h-4 text-warning" aria-hidden="true" />
          </span>
          <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
            {stats.bookedCount}
          </p>
        </article>
        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-2">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Jatuh Tempo</span>
            <AlertTriangle className="w-4 h-4 text-error" aria-hidden="true" />
          </span>
          <p className={`font-mono text-2xl font-bold tabular-nums ${stats.overdueCount > 0 ? 'text-error' : 'text-on-surface'}`}>
            {stats.overdueCount}
          </p>
        </article>
        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-2">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Deposit Ditahan</span>
            <Wallet className="w-4 h-4 text-on-surface-muted" aria-hidden="true" />
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-on-surface tabular-nums truncate">
            {formatRupiah(stats.heldDepositTotal)}
          </p>
        </article>
      </section>

      <RentalAlertsBanner
        alerts={rentalAlerts}
        onOpenReceipt={(r) => setReceiptRental(r)}
        onFilterOverdue={() => setStatusFilter('overdue')}
      />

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

      {/* Inline Add / Edit Form */}
      {formOpen && (
        <section className="bg-surface rounded-xl border border-outline p-5 sm:p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between pb-3 border-b border-outline">
            <h2 className="text-base font-semibold text-on-surface">
              {editing ? `Edit Data Sewa (${editing.rentalCode})` : 'Catat Booking Sewa Baju Baru'}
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
              <span className="text-xs font-medium text-on-surface">Nama Penyewa</span>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Siti Rahmawati"
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Nomor WhatsApp Penyewa</span>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="081234567890"
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Pilih dari Katalog (Opsional)</span>
              <select
                value={productId}
                onChange={(e) => handleProductSelect(e.target.value)}
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              >
                <option value="">Input manual nama baju / kostum</option>
                {rentalProductOptions.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {prod.name} ({formatRupiah(prod.price)})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Nama Baju / Kostum</span>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Contoh: Kebaya Brokat Sage + Kain Lilit"
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Ukuran</span>
                <select
                  value={SIZE_OPTIONS.includes(size) ? size : 'All Size'}
                  onChange={(e) => setSize(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                >
                  {SIZE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Jumlah (Set)</span>
                <input
                  type="number"
                  min="1"
                  max="500"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Tanggal Ambil</span>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-3 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Tanggal Kembali</span>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Harga Sewa (Rp)</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={rentalPrice}
                  onChange={(e) => setRentalPrice(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Deposit / Jaminan (Rp)</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Status Sewa</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RentalStatus)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                >
                  <option value="booked">Booking</option>
                  <option value="picked_up">Sedang Disewa</option>
                  <option value="returned">Dikembalikan</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Status Deposit</span>
                <select
                  value={depositStatus}
                  onChange={(e) => setDepositStatus(e.target.value as DepositStatus)}
                  className="px-3.5 py-2.5 rounded-lg border border-outline-strong bg-surface text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                >
                  <option value="held">Ditahan</option>
                  <option value="returned">Dikembalikan</option>
                  <option value="forfeited">Dipotong/Hangus</option>
                </select>
              </label>
            </div>

            <div className="md:col-span-2 rounded-xl border border-outline bg-surface-muted p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline">
                <div>
                  <p className="text-xs font-semibold text-on-surface">
                    Pengembalian &amp; Denda Keterlambatan
                  </p>
                  <p className="text-[11px] text-on-surface-muted">
                    Tarif toko: {formatRupiah(settings.rentalLateFeePerDay ?? 0)}/hari/set · Toleransi {settings.rentalGracePeriodDays ?? 0} hari
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAutoCalculateFormFee}
                  className="px-3 min-h-[34px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
                >
                  Hitung Otomatis
                </button>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Tanggal Kembali Aktual</span>
                <input
                  type="date"
                  value={actualReturnDate}
                  onChange={(e) => setActualReturnDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Hari Terlambat (Kena Denda)</span>
                <input
                  type="number"
                  min="0"
                  max="3650"
                  value={lateDays}
                  onChange={(e) => setLateDays(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface">Denda Keterlambatan (Rp)</span>
                <input
                  type="number"
                  min="0"
                  max="1000000000"
                  value={lateFeeAmount}
                  onChange={(e) => setLateFeeAmount(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-sm tabular-nums focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
                />
              </label>
              {Number(lateFeeAmount) > 0 && (
                <label className="sm:col-span-3 inline-flex items-center gap-2 text-xs font-medium text-on-surface cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lateFeePaid}
                    onChange={(e) => setLateFeePaid(e.target.checked)}
                    className="w-4 h-4 accent-brand-orange rounded cursor-pointer"
                  />
                  <span>Denda keterlambatan sudah dibayar lunas</span>
                </label>
              )}
            </div>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">Catatan Kondisi / Kelengkapan</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Termasuk kain lilit + selendang, fitting Kamis sore."
                className="px-3.5 py-2.5 rounded-lg border border-outline-strong text-base sm:text-sm focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
              />
            </label>

            <div className="md:col-span-2 flex justify-end gap-2 pt-2 border-t border-outline">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 min-h-[42px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 min-h-[42px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Booking Sewa'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Bar */}
      <section className="bg-surface rounded-xl border border-outline p-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Semua (${rentals.length})` },
              { id: 'booked', label: 'Booking' },
              { id: 'picked_up', label: 'Disewa' },
              { id: 'overdue', label: `Jatuh Tempo (${stats.overdueCount})` },
              { id: 'returned', label: 'Kembali' },
              { id: 'cancelled', label: 'Batal' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.id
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
            placeholder="Cari kode, nama penyewa, baju..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs focus:border-ink focus:ring-1 focus:ring-ink focus:outline-none"
          />
        </div>
      </section>

      {/* Mobile Cards (< md) */}
      <section className="md:hidden flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-outline bg-surface p-8 text-center flex flex-col items-center gap-2.5">
            <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
              <Shirt className="w-6 h-6" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold text-on-surface">Belum ada catatan sewa baju</h2>
            <p className="text-xs text-on-surface-muted">
              Klik &ldquo;Tambah Sewa Baru&rdquo; untuk mencatat jadwal sewa, ukuran, dan deposit penyewa.
            </p>
          </div>
        ) : (
          filtered.map((rental) => {
            const overdue = isRentalOverdue(rental, todayStr);
            const fee = calculateRentalLateFee(rental, settings);
            const waMsg =
              fee.effectiveFee > 0
                ? `Halo Kak ${rental.customerName}, info keterlambatan sewa ${rental.productName} (${rental.rentalCode}). Estimasi denda ${formatRupiah(fee.effectiveFee)} (${fee.chargeableDays} hari kena denda). Mohon konfirmasi pengembalian ya. Terima kasih!`
                : `Halo Kak ${rental.customerName}, pengingat sewa ${rental.productName} (${rental.rentalCode}) jadwal kembali ${formatShortIsoDate(rental.endDate)}. Terima kasih!`;
            return (
              <article
                key={rental.id}
                className="rounded-xl border border-outline bg-surface p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-on-surface-muted">
                      {rental.rentalCode} · Ukuran {rental.size} ({rental.quantity} set)
                    </p>
                    <p className="text-sm font-bold text-on-surface break-words mt-0.5">
                      {rental.productName}
                    </p>
                    <p className="text-xs text-on-surface-muted mt-0.5">{rental.customerName}</p>
                  </div>
                  <span className={`text-xs shrink-0 ${statusTone(rental)}`}>
                    {overdue ? 'Jatuh Tempo' : RENTAL_STATUS_LABELS[rental.status]}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-surface-muted rounded-lg p-3 border border-outline">
                  <div>
                    <p className="text-[11px] text-on-surface-muted">Jadwal Sewa</p>
                    <p className="font-medium text-on-surface">
                      {formatShortIsoDate(rental.startDate)} – {formatShortIsoDate(rental.endDate)}
                    </p>
                    {rental.actualReturnDate && (
                      <p className="text-[11px] text-on-surface-muted mt-0.5">
                        Kembali: {formatShortIsoDate(rental.actualReturnDate)}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-on-surface-muted">Sewa / Deposit</p>
                    <p className="font-mono font-semibold text-on-surface tabular-nums">
                      {formatRupiah(rental.rentalPrice)}
                    </p>
                    <p className="text-[11px] text-on-surface-muted tabular-nums">
                      Dep: {formatRupiah(rental.depositAmount)} ({DEPOSIT_STATUS_LABELS[rental.depositStatus]})
                    </p>
                  </div>
                </div>

                {(overdue || fee.effectiveFee > 0) && (
                  <div
                    className={`rounded-lg px-3 py-2 text-xs border flex items-center justify-between gap-2 ${
                      fee.effectiveFee > 0 && fee.lateFeePaid
                        ? 'bg-success-container text-on-success-container border-success'
                        : 'bg-error-container text-on-error-container border-error'
                    }`}
                  >
                    <span>
                      {fee.chargeableDays > 0
                        ? `Telat ${fee.chargeableDays} hari kena denda`
                        : fee.overdueDays > 0
                        ? `Telat ${fee.overdueDays} hari (masa toleransi)`
                        : 'Denda keterlambatan'}
                    </span>
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {formatRupiah(fee.effectiveFee)}
                      {fee.effectiveFee > 0
                        ? fee.lateFeePaid
                          ? ' · Lunas'
                          : ' · Belum Lunas'
                        : ''}
                    </span>
                  </div>
                )}

                {rental.notes && (
                  <p className="text-xs text-on-surface-muted">{rental.notes}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline">
                  {rental.status === 'booked' && (
                    <button
                      type="button"
                      disabled={busyId === rental.id}
                      onClick={() =>
                        void handleQuickPatch(
                          rental,
                          { status: 'picked_up' },
                          `Baju ${rental.rentalCode} ditandai sedang disewa.`
                        )
                      }
                      className="px-3 min-h-[36px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Diambil
                    </button>
                  )}
                  {rental.status === 'picked_up' && (
                    <button
                      type="button"
                      disabled={busyId === rental.id}
                      onClick={() => void handleReturnRental(rental)}
                      className="px-3 min-h-[36px] rounded-lg bg-success text-on-success text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      Selesai Kembali
                    </button>
                  )}
                  {rental.status === 'returned' && rental.depositStatus === 'held' && (
                    <button
                      type="button"
                      disabled={busyId === rental.id}
                      onClick={() =>
                        void handleQuickPatch(
                          rental,
                          { depositStatus: 'returned' },
                          `Deposit ${rental.rentalCode} ditandai dikembalikan.`
                        )
                      }
                      className="px-3 min-h-[36px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface cursor-pointer disabled:opacity-60"
                    >
                      Kembalikan Deposit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setReceiptRental(rental)}
                    className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface cursor-pointer"
                  >
                    <ReceiptText className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
                    <span>Struk</span>
                  </button>
                  <a
                    href={formatWhatsAppLink(rental.customerPhone, waMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                    <span>WA</span>
                  </a>
                  <button
                    type="button"
                    aria-label={`Edit ${rental.rentalCode}`}
                    onClick={() => openEditForm(rental)}
                    className="p-2 rounded-lg border border-outline-strong text-on-surface cursor-pointer ml-auto"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${rental.rentalCode}`}
                    disabled={busyId === rental.id}
                    onClick={() => void handleDelete(rental)}
                    className="p-2 rounded-lg border border-outline-strong text-error cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Desktop Table (md+) */}
      <section className="hidden md:block w-full overflow-x-auto rounded-xl border border-outline bg-surface">
        <table className="w-full text-left border-collapse">
          <thead className="bg-secondary border-b border-outline">
            <tr>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Kode &amp; Penyewa
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Baju / Kostum
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Periode Sewa
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Sewa &amp; Deposit
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-xs font-medium text-on-surface-muted text-right">
                Aksi Cepat
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-2.5">
                    <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                      <Shirt className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <h2 className="text-sm font-semibold text-on-surface">
                      Belum ada catatan sewa baju
                    </h2>
                    <p className="text-xs text-on-surface-muted">
                      Catat booking sewa kebaya, jas, atau kostum acara agar jadwal ambil dan pengembalian selalu rapi.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((rental) => {
                const overdue = isRentalOverdue(rental, todayStr);
                const fee = calculateRentalLateFee(rental, settings);
                const waMsg =
                  fee.effectiveFee > 0
                    ? `Halo Kak ${rental.customerName}, info keterlambatan sewa ${rental.productName} (${rental.rentalCode}). Estimasi denda ${formatRupiah(fee.effectiveFee)} (${fee.chargeableDays} hari kena denda). Mohon konfirmasi pengembalian ya. Terima kasih!`
                    : `Halo Kak ${rental.customerName}, pengingat sewa ${rental.productName} (${rental.rentalCode}) jadwal kembali ${formatShortIsoDate(rental.endDate)}. Terima kasih!`;
                return (
                  <tr key={rental.id} className="hover:bg-surface-muted">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-on-surface">
                        {rental.rentalCode}
                      </p>
                      <p className="text-xs font-medium text-on-surface">{rental.customerName}</p>
                      <p className="font-mono text-[11px] text-on-surface-muted">
                        {rental.customerPhone}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-on-surface max-w-[210px] truncate">
                        {rental.productName}
                      </p>
                      <p className="text-[11px] text-on-surface-muted">
                        Ukuran {rental.size} · {rental.quantity} set
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface whitespace-nowrap">
                      <p>{formatShortIsoDate(rental.startDate)}</p>
                      <p className={`text-[11px] ${overdue ? 'text-error font-semibold' : 'text-on-surface-muted'}`}>
                        s/d {formatShortIsoDate(rental.endDate)}
                      </p>
                      {rental.actualReturnDate && (
                        <p className="text-[11px] text-on-surface-muted">
                          Kembali {formatShortIsoDate(rental.actualReturnDate)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <p className="font-semibold text-on-surface">
                        {formatRupiah(rental.rentalPrice)}
                      </p>
                      <p className="text-[11px] text-on-surface-muted">
                        Dep {formatRupiah(rental.depositAmount)} · {DEPOSIT_STATUS_LABELS[rental.depositStatus]}
                      </p>
                      {fee.effectiveFee > 0 && (
                        <p
                          className={`text-[11px] font-semibold ${
                            fee.lateFeePaid ? 'text-success' : 'text-error'
                          }`}
                        >
                          Denda {formatRupiah(fee.effectiveFee)}
                          {fee.lateFeePaid ? ' · Lunas' : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span className={statusTone(rental)}>
                        {overdue ? 'Jatuh Tempo' : RENTAL_STATUS_LABELS[rental.status]}
                      </span>
                      {(overdue || fee.chargeableDays > 0) && (
                        <p className="text-[11px] text-error font-medium">
                          {fee.chargeableDays > 0
                            ? `Telat ${fee.chargeableDays} hr`
                            : `Toleransi (${fee.overdueDays} hr)`}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {rental.status === 'booked' && (
                          <button
                            type="button"
                            disabled={busyId === rental.id}
                            onClick={() =>
                              void handleQuickPatch(
                                rental,
                                { status: 'picked_up' },
                                `Baju ${rental.rentalCode} ditandai sedang disewa.`
                              )
                            }
                            className="px-2.5 py-1 rounded bg-brand-orange text-on-brand-orange text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Diambil
                          </button>
                        )}
                        {rental.status === 'picked_up' && (
                          <button
                            type="button"
                            disabled={busyId === rental.id}
                            onClick={() => void handleReturnRental(rental)}
                            className="px-2.5 py-1 rounded bg-success text-on-success text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Kembali
                          </button>
                        )}
                        {rental.status === 'returned' && rental.depositStatus === 'held' && (
                          <button
                            type="button"
                            disabled={busyId === rental.id}
                            onClick={() =>
                              void handleQuickPatch(
                                rental,
                                { depositStatus: 'returned' },
                                `Deposit ${rental.rentalCode} dikembalikan.`
                              )
                            }
                            className="px-2.5 py-1 rounded border border-outline-strong bg-surface text-[11px] font-semibold text-on-surface cursor-pointer disabled:opacity-60"
                          >
                            Balik Dep
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Struk ${rental.rentalCode}`}
                          title="Lihat / Cetak Struk & Denda"
                          onClick={() => setReceiptRental(rental)}
                          className="p-1.5 rounded hover:bg-secondary text-brand-orange cursor-pointer"
                        >
                          <ReceiptText className="w-4 h-4" />
                        </button>
                        <a
                          href={formatWhatsAppLink(rental.customerPhone, waMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Hubungi WhatsApp ${rental.customerName}`}
                          className="p-1.5 rounded hover:bg-secondary text-success"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          aria-label={`Edit ${rental.rentalCode}`}
                          onClick={() => openEditForm(rental)}
                          className="p-1.5 rounded hover:bg-secondary text-on-surface-muted hover:text-on-surface cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus ${rental.rentalCode}`}
                          disabled={busyId === rental.id}
                          onClick={() => void handleDelete(rental)}
                          className="p-1.5 rounded hover:bg-error-container text-on-surface-muted hover:text-error cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>
        </>
      )}

      {receiptRental && (
        <RentalReceiptModal
          rental={receiptRental}
          settings={settings}
          busy={busyId === receiptRental.id}
          onClose={() => setReceiptRental(null)}
          onToggleLateFeePaid={handleToggleLateFeePaid}
          onMarkReturnedWithFee={handleMarkReturnedWithFee}
        />
      )}
    </div>
  );
}
