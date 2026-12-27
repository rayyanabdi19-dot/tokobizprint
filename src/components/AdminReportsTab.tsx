import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Printer,
  Search,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  extractOrderCodeFromRentalNotes,
  formatRupiah,
  getLocalTodayIso,
} from '../lib/constants';
import type { ClothingRental, Order, StoreSettings } from '../types';

interface AdminReportsTabProps {
  orders: Order[];
  rentals: ClothingRental[];
  settings: StoreSettings;
}

type PeriodMode = 'day' | 'month' | 'year' | 'all';
type SourceFilter = 'all' | 'order' | 'rental' | 'late_fee';

interface ReportRow {
  id: string;
  dateIso: string; // YYYY-MM-DD
  code: string;
  source: 'order' | 'rental' | 'late_fee';
  sourceLabel: string;
  customerName: string;
  description: string;
  grossAmount: number;
  costAmount: number;
  netProfit: number;
  statusLabel: string;
}

interface ReportCostConfig {
  orderCostPct: number;
  rentalCostPct: number;
  operationalExpense: number;
  rowCostOverrides: Record<string, number>;
}

const COST_CONFIG_KEY = 'bizprint_report_cost_config_v1';

const DEFAULT_COST_CONFIG: ReportCostConfig = {
  orderCostPct: 0,
  rentalCostPct: 0,
  operationalExpense: 0,
  rowCostOverrides: {},
};

function loadCostConfig(): ReportCostConfig {
  try {
    const raw = localStorage.getItem(COST_CONFIG_KEY);
    if (!raw) return DEFAULT_COST_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ReportCostConfig>;
    return {
      orderCostPct: Math.min(100, Math.max(0, Number(parsed.orderCostPct) || 0)),
      rentalCostPct: Math.min(100, Math.max(0, Number(parsed.rentalCostPct) || 0)),
      operationalExpense: Math.max(0, Math.round(Number(parsed.operationalExpense) || 0)),
      rowCostOverrides:
        parsed.rowCostOverrides && typeof parsed.rowCostOverrides === 'object'
          ? parsed.rowCostOverrides
          : {},
    };
  } catch {
    return DEFAULT_COST_CONFIG;
  }
}

function toLocalIsoDate(date?: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatIsoDisplay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(y, m - 1, d));
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function AdminReportsTab({ orders, rentals, settings }: AdminReportsTabProps) {
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const currentMonth = todayIso.slice(0, 7);
  const currentYear = todayIso.slice(0, 4);

  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCostPanel, setShowCostPanel] = useState(false);
  const [costConfig, setCostConfig] = useState<ReportCostConfig>(loadCostConfig);

  useEffect(() => {
    try {
      localStorage.setItem(COST_CONFIG_KEY, JSON.stringify(costConfig));
    } catch {
      // ignore storage quota errors
    }
  }, [costConfig]);

  const rawRows = useMemo(() => {
    const entries: Omit<ReportRow, 'costAmount' | 'netProfit'>[] = [];

    // Verified Orders
    const verifiedOrderCodes = new Set<string>();
    for (const o of orders) {
      if (o.paymentStatus !== 'verified' || o.status === 'cancelled') continue;
      verifiedOrderCodes.add(o.orderCode);
      const dateIso = toLocalIsoDate(o.createdAt) || toLocalIsoDate(o.updatedAt) || todayIso;
      const itemsSummary = o.items.map((i) => `${i.name} (x${i.quantity})`).join(', ');
      entries.push({
        id: `ord:${o.orderCode}`,
        dateIso,
        code: o.orderCode,
        source: 'order',
        sourceLabel: 'Pesanan',
        customerName: o.customerName,
        description: itemsSummary || `${o.itemCount} item`,
        grossAmount: Math.max(0, Math.round(o.totalAmount || 0)),
        statusLabel: 'Terverifikasi',
      });
    }

    // Active / Returned Rentals (skip rentalPrice when linked order is already counted above)
    for (const r of rentals) {
      if (r.status === 'cancelled') continue;
      const linkedOrderCode = extractOrderCodeFromRentalNotes(r.notes);
      const alreadyCountedAsOrder = Boolean(linkedOrderCode && verifiedOrderCodes.has(linkedOrderCode));
      const dateIso =
        (r.startDate && /^\d{4}-\d{2}-\d{2}$/.test(r.startDate) ? r.startDate : '') ||
        toLocalIsoDate(r.createdAt) ||
        todayIso;
      if (!alreadyCountedAsOrder && (r.status === 'picked_up' || r.status === 'returned') && r.rentalPrice > 0) {
        entries.push({
          id: `rnt:${r.id}`,
          dateIso,
          code: r.rentalCode,
          source: 'rental',
          sourceLabel: 'Sewa Baju',
          customerName: r.customerName,
          description: `${r.productName} (${r.quantity} set, Uk. ${r.size})`,
          grossAmount: Math.max(0, Math.round(r.rentalPrice || 0)),
          statusLabel: r.status === 'returned' ? 'Kembali' : 'Sedang Disewa',
        });
      }

      if (r.lateFeeAmount && r.lateFeeAmount > 0 && r.lateFeePaid) {
        const feeDateIso =
          (r.actualReturnDate && /^\d{4}-\d{2}-\d{2}$/.test(r.actualReturnDate)
            ? r.actualReturnDate
            : '') ||
          toLocalIsoDate(r.updatedAt) ||
          dateIso;
        entries.push({
          id: `fee:${r.id}`,
          dateIso: feeDateIso,
          code: r.rentalCode,
          source: 'late_fee',
          sourceLabel: 'Denda Sewa',
          customerName: r.customerName,
          description: `Denda terlambat ${r.lateDays || 0} hari · ${r.productName}`,
          grossAmount: Math.max(0, Math.round(r.lateFeeAmount)),
          statusLabel: 'Denda Lunas',
        });
      }
    }

    return entries.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }, [orders, rentals, todayIso]);

  const availableYears = useMemo(() => {
    const years = new Set<string>([currentYear]);
    for (const r of rawRows) {
      if (/^\d{4}/.test(r.dateIso)) years.add(r.dateIso.slice(0, 4));
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [rawRows, currentYear]);

  const filteredRows: ReportRow[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rawRows
      .filter((r) => {
        if (periodMode === 'day' && r.dateIso !== selectedDate) return false;
        if (periodMode === 'month' && !r.dateIso.startsWith(selectedMonth)) return false;
        if (periodMode === 'year' && !r.dateIso.startsWith(selectedYear)) return false;
        if (sourceFilter !== 'all' && r.source !== sourceFilter) return false;
        if (q) {
          const hay = `${r.code} ${r.customerName} ${r.description} ${r.sourceLabel}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((r) => {
        const override = costConfig.rowCostOverrides[r.id];
        let costAmount = 0;
        if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
          costAmount = Math.round(override);
        } else if (r.source === 'order') {
          costAmount = Math.round((r.grossAmount * costConfig.orderCostPct) / 100);
        } else if (r.source === 'rental') {
          costAmount = Math.round((r.grossAmount * costConfig.rentalCostPct) / 100);
        }
        return {
          ...r,
          costAmount,
          netProfit: r.grossAmount - costAmount,
        };
      });
  }, [rawRows, periodMode, selectedDate, selectedMonth, selectedYear, sourceFilter, searchQuery, costConfig]);

  const summary = useMemo(() => {
    const totalGross = filteredRows.reduce((s, r) => s + r.grossAmount, 0);
    const totalItemCost = filteredRows.reduce((s, r) => s + r.costAmount, 0);
    const operationalExpense = Math.max(0, Math.round(costConfig.operationalExpense || 0));
    const totalCostGlobal = totalItemCost + operationalExpense;
    const totalNetGlobal = totalGross - totalCostGlobal;
    const marginPct = totalGross > 0 ? Math.round((totalNetGlobal / totalGross) * 1000) / 10 : 0;

    const orderGross = filteredRows
      .filter((r) => r.source === 'order')
      .reduce((s, r) => s + r.grossAmount, 0);
    const rentalGross = filteredRows
      .filter((r) => r.source === 'rental')
      .reduce((s, r) => s + r.grossAmount, 0);
    const lateFeeGross = filteredRows
      .filter((r) => r.source === 'late_fee')
      .reduce((s, r) => s + r.grossAmount, 0);

    return {
      totalGross,
      totalItemCost,
      operationalExpense,
      totalCostGlobal,
      totalNetGlobal,
      marginPct,
      orderGross,
      rentalGross,
      lateFeeGross,
    };
  }, [filteredRows, costConfig.operationalExpense]);

  const periodLabel = useMemo(() => {
    if (periodMode === 'day') return formatIsoDisplay(selectedDate);
    if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      if (!y || !m) return selectedMonth;
      return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
        new Date(y, m - 1, 1)
      );
    }
    if (periodMode === 'year') return `Tahun ${selectedYear}`;
    return 'Semua Periode';
  }, [periodMode, selectedDate, selectedMonth, selectedYear]);

  const handleRowCostChange = (rowId: string, rawValue: string) => {
    setCostConfig((prev) => {
      const next = { ...prev.rowCostOverrides };
      if (rawValue.trim() === '') {
        delete next[rowId];
      } else {
        next[rowId] = Math.max(0, Math.round(Number(rawValue) || 0));
      }
      return { ...prev, rowCostOverrides: next };
    });
  };

  const handleExportCsv = () => {
    const header = [
      'Tanggal',
      'Kode',
      'Sumber',
      'Pelanggan',
      'Item / Keterangan',
      'Laba Kotor / Pendapatan (Rp)',
      'Modal / Biaya (Rp)',
      'Laba Bersih (Rp)',
      'Status',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...filteredRows.map((r) =>
        [
          r.dateIso,
          r.code,
          r.sourceLabel,
          r.customerName,
          r.description,
          r.grossAmount,
          r.costAmount,
          r.netProfit,
          r.statusLabel,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
      [
        '',
        '',
        '',
        '',
        'Biaya Operasional Periode',
        0,
        summary.operationalExpense,
        -summary.operationalExpense,
        periodLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
      [
        '',
        '',
        '',
        '',
        'TOTAL GLOBAL',
        summary.totalGross,
        summary.totalCostGlobal,
        summary.totalNetGlobal,
        periodLabel,
      ]
        .map(escapeCsvCell)
        .join(','),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-${settings.storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${
      periodMode === 'all' ? 'semua' : periodMode === 'day' ? selectedDate : periodMode === 'month' ? selectedMonth : selectedYear
    }.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:border-b print:border-outline print:pb-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            Laporan Keuangan &amp; Pendapatan
          </h1>
          <p className="text-sm text-on-surface-muted mt-0.5">
            Periode aktif: <strong className="text-on-surface">{periodLabel}</strong> — laba kotor &amp; laba bersih per transaksi serta total global.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setShowCostPanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-outline-strong bg-surface text-xs font-semibold text-on-surface hover:bg-secondary cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-brand-orange" aria-hidden="true" />
            <span>Atur Modal &amp; Biaya</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg bg-ink text-on-ink text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg bg-brand-orange text-on-brand-orange text-xs font-semibold hover:bg-brand-orange-hover cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <section className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-3.5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'day', label: 'Per Tanggal' },
                { id: 'month', label: 'Per Bulan' },
                { id: 'year', label: 'Per Tahun' },
                { id: 'all', label: 'Semua' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriodMode(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  periodMode === opt.id
                    ? 'bg-ink text-on-ink'
                    : 'bg-secondary text-on-secondary hover:bg-outline'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {periodMode === 'day' && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Pilih tanggal laporan"
                className="ml-1 px-3 py-1.5 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs focus:border-ink focus:outline-none"
              />
            )}
            {periodMode === 'month' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                aria-label="Pilih bulan laporan"
                className="ml-1 px-3 py-1.5 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs focus:border-ink focus:outline-none"
              />
            )}
            {periodMode === 'year' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Pilih tahun laporan"
                className="ml-1 px-3 py-1.5 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs focus:border-ink focus:outline-none"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="relative w-full lg:w-64">
            <Search
              className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, pelanggan, item..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-strong text-base sm:text-xs focus:border-ink focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-outline">
          <span className="text-[11px] font-medium text-on-surface-muted mr-1">Sumber:</span>
          {(
            [
              { id: 'all', label: 'Semua Pendapatan' },
              { id: 'order', label: 'Pesanan Produk/Jasa' },
              { id: 'rental', label: 'Sewa Baju' },
              { id: 'late_fee', label: 'Denda Sewa' },
            ] as const
          ).map((src) => (
            <button
              key={src.id}
              type="button"
              onClick={() => setSourceFilter(src.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                sourceFilter === src.id
                  ? 'bg-brand-orange text-on-brand-orange'
                  : 'bg-secondary text-on-secondary hover:bg-outline'
              }`}
            >
              {src.label}
            </button>
          ))}
        </div>
      </section>

      {/* Collapsible Modal / HPP & Biaya Operasional Settings */}
      {showCostPanel && (
        <section className="bg-surface rounded-xl border border-outline p-5 flex flex-col gap-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline">
            <div>
              <h2 className="text-sm font-bold text-on-surface">
                Pengaturan Modal (HPP) &amp; Biaya Operasional
              </h2>
              <p className="text-xs text-on-surface-muted">
                Digunakan untuk menghitung <strong>Laba Bersih</strong> otomatis dari setiap transaksi dan global. Nilai modal per baris juga bisa diubah langsung di tabel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCostConfig(DEFAULT_COST_CONFIG)}
              className="text-xs font-semibold text-error hover:underline cursor-pointer"
            >
              Reset ke 0
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">
                Modal / HPP Pesanan (%)
              </span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={costConfig.orderCostPct}
                onChange={(e) =>
                  setCostConfig((prev) => ({
                    ...prev,
                    orderCostPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  }))
                }
                className="px-3 py-2 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs tabular-nums focus:border-ink focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">
                Biaya Perawatan / Modal Sewa (%)
              </span>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={costConfig.rentalCostPct}
                onChange={(e) =>
                  setCostConfig((prev) => ({
                    ...prev,
                    rentalCostPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  }))
                }
                className="px-3 py-2 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs tabular-nums focus:border-ink focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-on-surface">
                Biaya Operasional Periode (Rp)
              </span>
              <input
                type="number"
                min="0"
                value={costConfig.operationalExpense}
                onChange={(e) =>
                  setCostConfig((prev) => ({
                    ...prev,
                    operationalExpense: Math.max(0, Math.round(Number(e.target.value) || 0)),
                  }))
                }
                placeholder="Listrik, gaji, laundry, dll"
                className="px-3 py-2 rounded-lg border border-outline-strong bg-surface font-mono text-base sm:text-xs tabular-nums focus:border-ink focus:outline-none"
              />
            </label>
          </div>
          <p className="text-[11px] text-on-surface-muted">
            Catatan: Parameter modal &amp; biaya operasional disimpan lokal di perangkat ini agar laporan bisa disesuaikan kapan saja tanpa mengubah data transaksi asli.
          </p>
        </section>
      )}

      {/* Global KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1.5">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Laba Kotor (Global)</span>
            <Wallet className="w-4 h-4 text-primary" aria-hidden="true" />
          </span>
          <p className="font-mono text-xl font-bold text-on-surface tabular-nums truncate">
            {formatRupiah(summary.totalGross)}
          </p>
          <span className="text-[11px] text-on-surface-muted">
            {filteredRows.length} transaksi tercatat
          </span>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1.5">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Total Modal &amp; Biaya</span>
            <TrendingDown className="w-4 h-4 text-error" aria-hidden="true" />
          </span>
          <p className="font-mono text-xl font-bold text-error tabular-nums truncate">
            {formatRupiah(summary.totalCostGlobal)}
          </p>
          <span className="text-[11px] text-on-surface-muted">
            Item {formatRupiah(summary.totalItemCost)} · Ops {formatRupiah(summary.operationalExpense)}
          </span>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1.5">
          <span className="inline-flex items-center justify-between text-xs text-on-surface-muted">
            <span>Laba Bersih (Global)</span>
            <TrendingUp className="w-4 h-4 text-success" aria-hidden="true" />
          </span>
          <p
            className={`font-mono text-xl font-bold tabular-nums truncate ${
              summary.totalNetGlobal < 0 ? 'text-error' : 'text-success'
            }`}
          >
            {formatRupiah(summary.totalNetGlobal)}
          </p>
          <span className="text-[11px] text-on-surface-muted">
            Margin bersih: <strong className="font-mono">{summary.marginPct}%</strong>
          </span>
        </article>

        <article className="bg-surface rounded-xl border border-outline p-4 flex flex-col gap-1.5 text-xs">
          <span className="inline-flex items-center justify-between text-on-surface-muted">
            <span>Rincian Kotor</span>
            <FileSpreadsheet className="w-4 h-4 text-on-surface-muted" aria-hidden="true" />
          </span>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-muted">Pesanan</span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {formatRupiah(summary.orderGross)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-muted">Sewa Baju</span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {formatRupiah(summary.rentalGross)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-muted">Denda Lunas</span>
            <span className="font-mono font-semibold text-on-surface tabular-nums">
              {formatRupiah(summary.lateFeeGross)}
            </span>
          </div>
        </article>
      </section>

      {/* Main Tabular Report */}
      <section className="w-full overflow-x-auto rounded-xl border border-outline bg-surface">
        <table className="w-full min-w-[820px] text-left border-collapse text-xs">
          <thead className="bg-secondary border-b border-outline">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted">
                Tanggal
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted">
                Kode
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted">
                Sumber
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted">
                Pelanggan
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted">
                Item / Keterangan
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted text-right">
                Laba Kotor
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted text-right">
                Modal / Biaya
              </th>
              <th scope="col" className="px-4 py-3 font-semibold text-on-surface-muted text-right">
                Laba Bersih
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-on-surface-muted">
                  Belum ada pendapatan terverifikasi pada periode{' '}
                  <strong className="text-on-surface">{periodLabel}</strong>.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const hasOverride = typeof costConfig.rowCostOverrides[row.id] === 'number';
                return (
                  <tr key={row.id} className="hover:bg-surface-muted">
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-on-surface">
                      {formatIsoDisplay(row.dateIso)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono font-semibold text-on-surface">
                      {row.code}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-semibold text-on-surface">{row.sourceLabel}</span>
                      <p className="text-[10px] text-on-surface-muted">{row.statusLabel}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-on-surface whitespace-nowrap">
                      {row.customerName}
                    </td>
                    <td className="px-4 py-3 text-on-surface-muted max-w-[220px] truncate">
                      {row.description}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-on-surface tabular-nums whitespace-nowrap">
                      {formatRupiah(row.grossAmount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <input
                        type="number"
                        min="0"
                        value={hasOverride ? costConfig.rowCostOverrides[row.id] : ''}
                        onChange={(e) => handleRowCostChange(row.id, e.target.value)}
                        placeholder={String(row.costAmount)}
                        aria-label={`Modal atau biaya untuk ${row.code}`}
                        className="w-28 text-right px-2 py-1 rounded border border-outline-strong bg-surface font-mono text-xs tabular-nums focus:border-ink focus:outline-none print:hidden"
                      />
                      <span className="hidden print:inline font-mono tabular-nums">
                        {formatRupiah(row.costAmount)}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        row.netProfit < 0 ? 'text-error' : 'text-success'
                      }`}
                    >
                      {formatRupiah(row.netProfit)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {filteredRows.length > 0 && (
            <tfoot className="bg-secondary border-t-2 border-outline-strong">
              {summary.operationalExpense > 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-2.5 text-right font-medium text-on-surface-muted">
                    Biaya Operasional Periode ({periodLabel})
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-on-surface-muted">
                    Rp 0
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-error tabular-nums">
                    {formatRupiah(summary.operationalExpense)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-error tabular-nums">
                    − {formatRupiah(summary.operationalExpense)}
                  </td>
                </tr>
              )}
              <tr>
                <td colSpan={5} className="px-4 py-3.5 text-right font-bold text-on-surface">
                  TOTAL GLOBAL ({periodLabel})
                </td>
                <td className="px-4 py-3.5 text-right font-mono font-bold text-on-surface tabular-nums whitespace-nowrap">
                  {formatRupiah(summary.totalGross)}
                </td>
                <td className="px-4 py-3.5 text-right font-mono font-bold text-error tabular-nums whitespace-nowrap">
                  {formatRupiah(summary.totalCostGlobal)}
                </td>
                <td
                  className={`px-4 py-3.5 text-right font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                    summary.totalNetGlobal < 0 ? 'text-error' : 'text-success'
                  }`}
                >
                  {formatRupiah(summary.totalNetGlobal)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </section>
    </div>
  );
}
