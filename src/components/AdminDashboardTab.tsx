import { useMemo, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Banknote,
  BarChart3,
  Clock,
  PackageCheck,
  ScanBarcode,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  PAYMENT_STATUS_LABELS,
  formatDateTimeId,
  formatRupiah,
  getDiscountPercent,
  isClothingRentalProduct,
} from '../lib/constants';
import { updateRentalQuickStatusAdmin } from '../lib/storeService';
import type {
  ActivityLog,
  AdminTab,
  ClothingRental,
  Order,
  PaymentProof,
  Product,
  StoreSettings,
} from '../types';
import { ManualPaymentModal } from './ManualPaymentModal';
import { RentalBarcodeScannerModal } from './RentalBarcodeScannerModal';
import { RentalReceiptModal } from './RentalReceiptModal';

interface AdminDashboardTabProps {
  products: Product[];
  orders: Order[];
  proofs: PaymentProof[];
  rentals: ClothingRental[];
  logs: ActivityLog[];
  settings: StoreSettings;
  onSelectTab: (tab: AdminTab) => void;
  onRefresh: () => Promise<void>;
}

export function AdminDashboardTab({
  products,
  orders,
  proofs,
  rentals,
  logs,
  settings,
  onSelectTab,
  onRefresh,
}: AdminDashboardTabProps) {
  const [scannerOpen, setScannerOpen] = useState(false);
  const [receiptRental, setReceiptRental] = useState<ClothingRental | null>(null);
  const [manualPayOrder, setManualPayOrder] = useState<Order | null>(null);
  const [receiptBusy, setReceiptBusy] = useState(false);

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

  const metrics = useMemo(() => {
    const verifiedOrders = orders.filter((o) => o.paymentStatus === 'verified');
    const totalRevenue = verifiedOrders.reduce((s, o) => s + o.totalAmount, 0);
    const verifiedCount = verifiedOrders.length;
    const totalOrders = orders.length;
    const newOrders = orders.filter((o) => o.status === 'new').length;
    const awaitingPayment = orders.filter(
      (o) => o.paymentStatus === 'unpaid' || o.paymentStatus === 'pending_verification'
    ).length;
    const activeProducts = products.filter((p) => p.active).length;
    const promoProducts = products.filter(
      (p) => p.active && getDiscountPercent(p.price, p.compareAtPrice) > 0
    ).length;
    const ratedProducts = products.filter((p) => p.rating && p.rating > 0);
    const avgRating =
      ratedProducts.length > 0
        ? ratedProducts.reduce((s, p) => s + (p.rating || 0), 0) / ratedProducts.length
        : 0;
    const pendingProofs = proofs.filter((p) => p.status === 'pending').length;

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const activeRentals = rentals.filter((r) => r.status === 'picked_up').length;
    const bookedRentals = rentals.filter((r) => r.status === 'booked').length;
    const overdueRentals = rentals.filter(
      (r) => (r.status === 'picked_up' || r.status === 'booked') && r.endDate && r.endDate < todayStr
    ).length;
    const productMap = new Map(products.map((p) => [p.id, p]));
    const rentalOrderCodes = new Set(
      orders
        .filter((o) =>
          o.items.some((i) => {
            const p = productMap.get(i.productId);
            return p ? isClothingRentalProduct(p) : isClothingRentalProduct(i);
          })
        )
        .map((o) => o.orderCode)
    );
    const syncedOrderCodes = new Set<string>();
    for (const r of rentals) {
      const m = r.notes?.match(/\b(BZ-[A-Z0-9]{6})\b/);
      if (m) syncedOrderCodes.add(m[1]);
    }
    const unsyncedRentalOrders = Array.from(rentalOrderCodes).filter(
      (code) => !syncedOrderCodes.has(code)
    ).length;
    const totalRentalTransactions = rentals.length + unsyncedRentalOrders;

    return {
      totalRevenue,
      verifiedCount,
      totalOrders,
      newOrders,
      awaitingPayment,
      activeProducts,
      promoProducts,
      avgRating,
      pendingProofs,
      activeRentals,
      bookedRentals,
      overdueRentals,
      totalRentalTransactions,
    };
  }, [orders, products, proofs, rentals]);

  const chartData = useMemo(() => {
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const now = new Date();
    const buckets: { label: string; key: string; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(now.getDate() - i);
      buckets.push({
        label: dayNames[d.getDay()],
        key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
        total: 0,
      });
    }
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const order of orders) {
      if (order.paymentStatus !== 'verified' || !order.createdAt) continue;
      const d = order.createdAt;
      const k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const bucket = map.get(k);
      if (bucket) bucket.total += order.totalAmount;
    }
    return buckets;
  }, [orders]);

  const topProducts = useMemo(() => {
    const counts = new Map<string, { name: string; qty: number }>();
    for (const order of orders) {
      if (order.status === 'cancelled') continue;
      for (const item of order.items) {
        const current = counts.get(item.productId) || { name: item.name, qty: 0 };
        current.qty += item.quantity;
        counts.set(item.productId, current);
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [orders]);

  const sevenDayRevenue = chartData.reduce((s, d) => s + d.total, 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">Ringkasan Bisnis</h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Data langsung dari database toko. Menampilkan nol saat belum ada transaksi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Atur Toko</span>
          </button>
        </div>
      </header>

      {/* Aksi Cepat: Scan Barcode Struk Pengembalian & Verifikasi Bayar Manual */}
      <section aria-label="Aksi Cepat" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <ScanBarcode className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-on-surface">
                Pengembalian Baju Cepat (Scan Struk)
              </h2>
              <p className="text-xs text-on-surface-muted mt-0.5">
                Scan barcode CODE128 pada struk thermal lewat kamera atau scanner USB untuk menampilkan detail penyewa, hitung denda, dan proses pengembalian.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-outline">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
            >
              <ScanBarcode className="w-4 h-4" aria-hidden="true" />
              <span>Scan Barcode Struk</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('rentals')}
              className="px-3.5 min-h-[40px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
            >
              Buka Sewa Baju
            </button>
          </div>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-11 h-11 rounded-xl bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-on-surface">
                  Verifikasi Pembayaran &amp; Bayar Manual
                </h2>
                <p className="text-xs text-on-surface-muted mt-0.5">
                  {unpaidOrders.length > 0
                    ? `${unpaidOrders.length} pesanan menunggu pembayaran / verifikasi.`
                    : 'Semua pesanan aktif sudah terverifikasi.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('payments')}
              className="text-xs font-semibold text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>

          {unpaidOrders.length > 0 ? (
            <ul className="flex flex-col gap-2 pt-2 border-t border-outline">
              {unpaidOrders.slice(0, 3).map((ord) => (
                <li
                  key={ord.orderCode}
                  className="rounded-lg bg-surface-muted border border-outline px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-on-surface truncate">
                      {ord.customerName}{' '}
                      <span className="font-mono text-[11px] font-normal text-on-surface-muted">
                        ({ord.orderCode})
                      </span>
                    </p>
                    <p className="text-[11px] text-on-surface-muted">
                      <span className="font-mono font-semibold text-on-surface tabular-nums">
                        {formatRupiah(ord.totalAmount)}
                      </span>{' '}
                      · {PAYMENT_STATUS_LABELS[ord.paymentStatus]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setManualPayOrder(ord)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-md bg-success text-on-success text-[11px] font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Banknote className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bayar Manual</span>
                  </button>
                </li>
              ))}
              {unpaidOrders.length > 3 && (
                <li className="text-[11px] text-on-surface-muted">
                  +{unpaidOrders.length - 3} pesanan lainnya di menu Pembayaran.
                </li>
              )}
            </ul>
          ) : (
            <div className="pt-2 border-t border-outline flex items-center justify-between gap-2 text-xs text-on-surface-muted">
              <span>Tidak ada antrean pembayaran manual saat ini.</span>
            </div>
          )}
        </article>
      </section>

      {/* 6 KPI Cards */}
      <section aria-label="Metrik Utama" className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-muted">Total Omzet</span>
            <span className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
              {formatRupiah(metrics.totalRevenue)}
            </p>
            <p className="text-xs text-on-surface-muted mt-0.5">
              {metrics.verifiedCount > 0
                ? 'Dari pembayaran terverifikasi'
                : 'Belum ada pendapatan tercatat'}
            </p>
          </div>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-muted">
              Pembayaran Terverifikasi
            </span>
            <span className="w-9 h-9 rounded-lg bg-success-container text-on-success-container flex items-center justify-center">
              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
              {metrics.verifiedCount}
            </p>
            <p className="text-xs text-on-surface-muted mt-0.5">Transaksi terkonfirmasi</p>
          </div>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-muted">Jumlah Pesanan</span>
            <span className="w-9 h-9 rounded-lg bg-secondary text-on-secondary flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
              {metrics.totalOrders}
            </p>
            <p className="text-xs text-on-surface-muted mt-0.5">Total seluruh pesanan masuk</p>
          </div>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-muted">Pesanan Baru</span>
            <span className="w-9 h-9 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
              {metrics.newOrders}
            </p>
            <p className="text-xs text-on-surface-muted mt-0.5">Menunggu diproses pemilik</p>
          </div>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-muted">Menunggu Pembayaran</span>
            <span className="w-9 h-9 rounded-lg bg-warning-container text-on-warning-container flex items-center justify-center">
              <Clock className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
              {metrics.awaitingPayment}
            </p>
            <p className="text-xs text-on-surface-muted mt-0.5">
              {metrics.pendingProofs > 0
                ? `${metrics.pendingProofs} bukti menunggu verifikasi`
                : 'Belum unggah bukti transfer'}
            </p>
          </div>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-muted">Katalog &amp; Rating</span>
            <span className="w-9 h-9 rounded-lg bg-secondary text-on-secondary flex items-center justify-center">
              <PackageCheck className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2.5">
              <p className="font-mono text-2xl font-bold text-on-surface tabular-nums">
                {metrics.activeProducts}
              </p>
              {metrics.avgRating > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-on-surface tabular-nums">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                  {metrics.avgRating.toFixed(1)}
                </span>
              )}
            </div>
            <p className="text-xs text-on-surface-muted mt-0.5">
              {metrics.promoProducts > 0
                ? `${metrics.promoProducts} produk promo harga coret aktif`
                : 'Fisik, digital, dan jasa aktif'}
            </p>
          </div>
        </article>
      </section>

      {/* Ringkasan Sewa Baju Shortcut */}
      <section className="rounded-xl border border-outline bg-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <Shirt className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-on-surface">Kelola Sewa Baju &amp; Kostum</h2>
            <p className="text-xs text-on-surface-muted mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span>
                Riwayat transaksi: <strong className="font-mono text-on-surface">{metrics.totalRentalTransactions}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Sedang disewa: <strong className="font-mono text-on-surface">{metrics.activeRentals}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Booking: <strong className="font-mono text-on-surface">{metrics.bookedRentals}</strong>
              </span>
              {metrics.overdueRentals > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-error font-semibold">
                    {metrics.overdueRentals} lewat jatuh tempo
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectTab('rentals')}
          className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Shirt className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Buka Jadwal Sewa</span>
        </button>
      </section>

      {/* Sales Chart & Top Products */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <article className="xl:col-span-8 bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-on-surface">Grafik Penjualan</h2>
              <p className="text-xs text-on-surface-muted">
                7 hari terakhir berdasarkan pembayaran terverifikasi
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
              {formatRupiah(sevenDayRevenue)} / 7 Hari
            </span>
          </header>

          {sevenDayRevenue === 0 ? (
            <div className="w-full h-56 rounded-lg bg-surface-muted border border-outline p-4 flex flex-col justify-between">
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                <span className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-on-surface">Belum ada data penjualan</p>
                <p className="text-xs text-on-surface-muted max-w-xs">
                  Grafik otomatis terisi setelah pesanan pertama terverifikasi.
                </p>
              </div>
              <div className="grid grid-cols-7 gap-2 pt-3 border-t border-outline text-center text-xs text-on-surface-muted">
                {chartData.map((d) => (
                  <span key={d.key}>{d.label}</span>
                ))}
              </div>
            </div>
          ) : (
            <div className="w-full h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#525252', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#525252', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => [formatRupiah(Number(value)), 'Omzet']}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5E5E5',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" fill="var(--bizprint-accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        <article className="xl:col-span-4 bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4">
          <header className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-on-surface">Produk Terlaris</h2>
            <TrendingUp className="w-4 h-4 text-primary" aria-hidden="true" />
          </header>

          <div className="overflow-x-auto rounded-lg border border-outline">
            <table className="w-full text-left border-collapse">
              <thead className="bg-secondary border-b border-outline">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 text-xs font-medium text-on-surface-muted">
                    Produk
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 text-xs font-medium text-on-surface-muted text-right"
                  >
                    Terjual
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {topProducts.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-xs text-on-surface-muted">
                      Belum ada produk terjual.
                    </td>
                  </tr>
                ) : (
                  topProducts.map((item) => (
                    <tr key={item.name} className="hover:bg-surface-muted">
                      <td className="px-3.5 py-2.5 text-xs font-medium text-on-surface truncate max-w-[180px]">
                        {item.name}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-xs text-on-surface text-right tabular-nums">
                        {item.qty}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      {/* Activity Logs */}
      <section className="bg-surface rounded-xl border border-outline p-6 flex flex-col gap-4">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-on-surface">Aktivitas Terbaru</h2>
            <p className="text-xs text-on-surface-muted">
              Catatan perubahan katalog, verifikasi pembayaran, dan pengaturan toko
            </p>
          </div>
        </header>

        {logs.length === 0 ? (
          <div className="rounded-lg border border-outline bg-surface-muted p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="w-10 h-10 rounded-lg bg-secondary text-on-secondary flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-on-surface">Belum ada log aktivitas</p>
                <p className="text-xs text-on-surface-muted">
                  Setiap perubahan produk, pesanan, dan pengaturan toko akan tercatat di sini.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="px-4 py-2 rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lengkapi Profil Toko
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-outline">
            {logs.slice(0, 8).map((log) => (
              <li
                key={log.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
              >
                <span className="text-on-surface">{log.summary}</span>
                <span className="font-mono text-xs text-on-surface-muted whitespace-nowrap">
                  {formatDateTimeId(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {scannerOpen && (
        <RentalBarcodeScannerModal
          rentals={rentals}
          settings={settings}
          onClose={() => setScannerOpen(false)}
          onOpenReceipt={(r) => {
            setScannerOpen(false);
            setReceiptRental(r);
          }}
          onRefresh={onRefresh}
        />
      )}

      {receiptRental && (
        <RentalReceiptModal
          rental={receiptRental}
          settings={settings}
          busy={receiptBusy}
          onClose={() => setReceiptRental(null)}
          onToggleLateFeePaid={async (r, nextPaid) => {
            setReceiptBusy(true);
            try {
              await updateRentalQuickStatusAdmin(r, { lateFeePaid: nextPaid });
              setReceiptRental({ ...r, lateFeePaid: nextPaid });
              await onRefresh();
            } finally {
              setReceiptBusy(false);
            }
          }}
          onMarkReturnedWithFee={async (r, returnDate, lateDays, lateFeeAmount, rateApplied) => {
            setReceiptBusy(true);
            try {
              const patch = {
                status: 'returned' as const,
                actualReturnDate: returnDate,
                lateDays,
                lateFeeAmount,
                lateFeeRateApplied: rateApplied,
              };
              await updateRentalQuickStatusAdmin(r, patch);
              setReceiptRental({ ...r, ...patch });
              await onRefresh();
            } finally {
              setReceiptBusy(false);
            }
          }}
        />
      )}

      {manualPayOrder && (
        <ManualPaymentModal
          order={manualPayOrder}
          pendingProofs={proofs.filter(
            (p) => p.status === 'pending' && p.orderCode === manualPayOrder.orderCode
          )}
          storeName={settings.storeName}
          onClose={() => setManualPayOrder(null)}
          onConfirmed={onRefresh}
        />
      )}
    </div>
  );
}
