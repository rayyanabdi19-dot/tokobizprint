import {
  ClothingRental,
  DepositStatus,
  OrderStatus,
  PaymentStatus,
  ProductType,
  ProofStatus,
  RentalStatus,
  StoreSettings,
} from '../types';

export const OLD_HERO_BANNER_PATH = '/src/assets/images/bizprint_hero_studio_1798141529297.jpg';

export const BIZPRINT_IMAGES = {
  heroStudio: '/assets/aistudio/BizPrint__Belanja__Sewa___Layanan_Lengkap__1__e02f696a.png',
  businessCards: '/src/assets/images/product_business_cards_1798141530176.jpg',
  packagingBox: '/src/assets/images/product_packaging_box_1798141530841.jpg',
  brandTemplates: '/src/assets/images/product_brand_templates_1798141529756.jpg',
  brochurePrint: '/src/assets/images/product_brochure_print_1798141531279.jpg',
  merchTotebag: '/src/assets/images/product_merch_totebag_1798141538178.jpg',
  sewaBaju: '/src/assets/images/product_sewa_baju_1798142194905.jpg',
  legalitasUsaha: '/src/assets/images/product_legalitas_usaha_1798142194536.jpg',
  freelanceWeb: '/src/assets/images/product_freelance_web_1798142197278.jpg',
  freelanceKonten: '/src/assets/images/product_freelance_konten_1798142196843.jpg',
};

export const IMAGE_PRESETS = [
  { label: 'Sewa Baju', url: BIZPRINT_IMAGES.sewaBaju },
  { label: 'Legalitas Usaha', url: BIZPRINT_IMAGES.legalitasUsaha },
  { label: 'Freelance Web', url: BIZPRINT_IMAGES.freelanceWeb },
  { label: 'Konten & Video', url: BIZPRINT_IMAGES.freelanceKonten },
  { label: 'Kartu Nama', url: BIZPRINT_IMAGES.businessCards },
  { label: 'Packaging Box', url: BIZPRINT_IMAGES.packagingBox },
  { label: 'Template Digital', url: BIZPRINT_IMAGES.brandTemplates },
  { label: 'Brosur & Profil', url: BIZPRINT_IMAGES.brochurePrint },
  { label: 'Merchandise', url: BIZPRINT_IMAGES.merchTotebag },
  { label: 'Banner Studio', url: BIZPRINT_IMAGES.heroStudio },
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'BIZPRINT',
  tagline: 'Your Business, One Link.',
  description:
    'Solusi cetak bisnis, produk digital siap pakai, dan layanan desain custom dalam satu tautan resmi.',
  themeColor: '#F97316',
  logoUrl: '',
  bannerUrl: BIZPRINT_IMAGES.heroStudio,
  whatsapp: '',
  email: '',
  instagram: '',
  facebook: '',
  businessHours: 'Senin - Sabtu, 08:00 - 17:00 WIB',
  address: '',
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
  paymentGatewayUrl: '',
  rentalLateFeePerDay: 25000,
  rentalGracePeriodDays: 0,
};

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  physical: 'Produk Fisik',
  digital: 'Produk Digital',
  service: 'Layanan & Jasa',
};

export const PRODUCT_TYPE_SHORT: Record<ProductType, string> = {
  physical: 'Fisik',
  digital: 'Digital',
  service: 'Jasa',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Baru',
  awaiting_payment: 'Menunggu Bayar',
  processing: 'Diproses',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'Belum Bayar',
  pending_verification: 'Menunggu Verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
};

export const PROOF_STATUS_LABELS: Record<ProofStatus, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Disetujui',
  rejected: 'Ditolak',
};

export const RENTAL_STATUS_LABELS: Record<RentalStatus, string> = {
  booked: 'Booking',
  picked_up: 'Sedang Disewa',
  returned: 'Dikembalikan',
  cancelled: 'Dibatalkan',
};

export const DEPOSIT_STATUS_LABELS: Record<DepositStatus, string> = {
  held: 'Ditahan',
  returned: 'Dikembalikan',
  forfeited: 'Dipotong/Hangus',
};

export function generateRentalCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SW-${result}`;
}

const SKU_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const SKU_DIGITS = '23456789';
const SKU_STOP_WORDS = new Set(['DAN', 'ATAU', 'PLUS', 'WITH', 'THE', 'FOR', 'SET', 'DARI', 'KE']);

function extractSkuTag(source: string | undefined, fallback: string): string {
  const words = (source || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !SKU_STOP_WORDS.has(w));

  if (words.length === 0) return fallback;
  if (words.length >= 3) {
    return `${words[0][0]}${words[1][0]}${words[2][0]}`;
  }
  if (words.length === 2) {
    return `${words[0].slice(0, 2)}${words[1][0]}`.slice(0, 3);
  }
  const single = words[0];
  if (single.length >= 3) {
    const consonants = single.slice(1).replace(/[AEIOU]/g, '');
    return `${single[0]}${consonants}${single.slice(1)}`.slice(0, 3);
  }
  return single.padEnd(3, 'X').slice(0, 3);
}

function randomSkuAlnum4(): string {
  const chars = [
    SKU_LETTERS[Math.floor(Math.random() * SKU_LETTERS.length)],
    SKU_LETTERS[Math.floor(Math.random() * SKU_LETTERS.length)],
    SKU_DIGITS[Math.floor(Math.random() * SKU_DIGITS.length)],
    SKU_DIGITS[Math.floor(Math.random() * SKU_DIGITS.length)],
  ];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function generateProductSku(options: {
  type: ProductType;
  name?: string;
  categoryId?: string;
  categoryName?: string;
  isRental?: boolean;
  existingSkus?: string[];
  reuseSuffix?: string;
}): string {
  const isRental =
    Boolean(options.isRental) ||
    isClothingRentalProduct({
      name: options.name,
      categoryId: options.categoryId,
      categoryName: options.categoryName,
      type: options.type,
    });

  const typeCode = isRental
    ? 'SWA'
    : options.type === 'digital'
    ? 'DGT'
    : options.type === 'service'
    ? 'JSA'
    : 'FSK';

  const fallbackTag = isRental
    ? 'KST'
    : options.type === 'digital'
    ? 'DIG'
    : options.type === 'service'
    ? 'SRV'
    : 'PRD';

  const tagSource = (options.name || '').trim() || (options.categoryName || '').trim();
  const tag = extractSkuTag(tagSource, fallbackTag);

  const taken = new Set(
    (options.existingSkus || []).map((s) => (s || '').trim().toUpperCase()).filter(Boolean)
  );

  const prefix = `BP-${typeCode}-${tag}`;
  const validReuse =
    options.reuseSuffix &&
    /^[A-Z0-9]{4}$/.test(options.reuseSuffix) &&
    /[A-Z]/.test(options.reuseSuffix) &&
    /[0-9]/.test(options.reuseSuffix)
      ? options.reuseSuffix
      : '';

  if (validReuse) {
    const candidate = `${prefix}-${validReuse}`;
    if (!taken.has(candidate)) return candidate;
  }

  for (let attempt = 0; attempt < 30; attempt++) {
    const candidate = `${prefix}-${randomSkuAlnum4()}`;
    if (!taken.has(candidate)) return candidate;
  }

  const tail = `${Date.now().toString(36).slice(-3).toUpperCase()}${SKU_DIGITS[Math.floor(Math.random() * SKU_DIGITS.length)]}`;
  return `${prefix}-${tail}`.slice(0, 40);
}

export function getDiscountPercent(price: number, compareAtPrice?: number): number {
  if (!compareAtPrice || compareAtPrice <= price || price < 0) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return 'Rp ' + safe.toLocaleString('id-ID');
}

export function formatDateId(date?: Date | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeId(date?: Date | null): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function generateOrderCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `BZ-${result}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 72);
}

export function formatWhatsAppLink(phone: string, message?: string): string {
  const cleaned = phone.replace(/[^\d]/g, '');
  const normalized = cleaned.startsWith('0')
    ? `62${cleaned.slice(1)}`
    : cleaned;
  const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export type CustomerWaNotificationKind = 'confirmed' | 'processing' | 'completed';

export function buildOrderCustomerWhatsAppUrl(
  order: {
    orderCode: string;
    customerName: string;
    customerPhone: string;
    totalAmount: number;
    items?: { name: string; quantity: number }[];
  },
  kind: CustomerWaNotificationKind,
  storeName: string
): string {
  const trackingUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#/status/${order.orderCode}`
      : `#/status/${order.orderCode}`;
  const itemsText =
    order.items && order.items.length > 0
      ? order.items.map((item) => `- ${item.name} (${item.quantity}x)`).join('\n')
      : '';

  let headline = '';
  let closing = '';
  if (kind === 'completed') {
    headline = `Pesanan Anda *${order.orderCode}* telah *SELESAI*!`;
    closing = `Silakan cek status serta unduh file/bukti hasil pesanan melalui tautan berikut:\n${trackingUrl}\n\nTerima kasih telah berbelanja di ${storeName}!`;
  } else if (kind === 'confirmed') {
    headline = `Pembayaran untuk pesanan *${order.orderCode}* telah kami *TERIMA & KONFIRMASI*!`;
    closing = `Pesanan Anda segera kami proses. Pantau progresnya secara langsung di:\n${trackingUrl}\n\nTerima kasih telah mempercayakan kebutuhan Anda kepada ${storeName}.`;
  } else {
    headline = `Pesanan Anda *${order.orderCode}* sudah kami *KONFIRMASI* dan sedang *DIPROSES*.`;
    closing = `Anda dapat memantau status pesanan di tautan berikut:\n${trackingUrl}\n\nTerima kasih, ${storeName}.`;
  }

  const lines = [
    `Halo Kak ${order.customerName},`,
    '',
    headline,
    ...(itemsText ? ['', 'Rincian:', itemsText] : []),
    `Total: ${formatRupiah(order.totalAmount)}`,
    '',
    closing,
  ];
  return formatWhatsAppLink(order.customerPhone, lines.join('\n'));
}

export const CLOTHING_SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'All Size'] as const;

export function parseSizesFromSpecs(specs?: string): string[] {
  if (!specs) return [];
  const lower = specs.toLowerCase();
  const explicitMatch = specs.match(/ukuran\s*[:\-]?\s*([^·|\n]+)/i);
  const raw = explicitMatch ? explicitMatch[1].trim() : '';

  if (raw) {
    // Handle range like "S–XXL" or "S-XL"
    const rangeMatch = raw.match(/\b(XS|S|M|L|XL|XXL)\s*[–\-]\s*(XS|S|M|L|XL|XXL)\b/i);
    if (rangeMatch) {
      const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
      const start = order.indexOf(rangeMatch[1].toUpperCase());
      const end = order.indexOf(rangeMatch[2].toUpperCase());
      if (start >= 0 && end >= start) {
        return order.slice(start, end + 1);
      }
    }
    const tokens = raw
      .split(/[,/&]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length > 0) return tokens;
  }

  if (lower.includes('all size')) return ['All Size'];
  return [];
}

export function stripSizesFromSpecs(specs?: string): string {
  if (!specs) return '';
  return specs
    .split(/\s*[·|]\s*/)
    .map((part) => part.trim())
    .filter((part) => part && !/^ukuran\s*[:\-]/i.test(part) && !/^ukuran\s+(xs|s|m|l|xl|xxl|all\s*size)/i.test(part))
    .join(' · ');
}

export function isClothingRentalProduct(item: {
  name?: string;
  categoryId?: string;
  categoryName?: string;
  type?: string;
}): boolean {
  if (item.type && item.type !== 'physical') return false;
  const hay = `${item.name || ''} ${item.categoryId || ''} ${item.categoryName || ''}`.toLowerCase();
  return (
    hay.includes('sewa') ||
    hay.includes('baju') ||
    hay.includes('kostum') ||
    hay.includes('kebaya') ||
    hay.includes('gaun') ||
    hay.includes('tuxedo') ||
    /\bjas\b/.test(hay)
  );
}

export function extractOrderCodeFromRentalNotes(notes?: string): string | null {
  if (!notes) return null;
  const match = notes.match(/\b(BZ-[A-Z0-9]{6})\b/);
  return match ? match[1] : null;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface RentalLateFeeBreakdown {
  referenceDate: string;
  overdueDays: number;
  graceDays: number;
  chargeableDays: number;
  ratePerDay: number;
  quantity: number;
  calculatedFee: number;
  effectiveFee: number;
  isLate: boolean;
  isCustomFee: boolean;
  depositHeld: number;
  depositApplied: number;
  refundToCustomer: number;
  amountDueFromCustomer: number;
  lateFeePaid: boolean;
}

function parseLocalIsoDate(iso?: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function diffCalendarDays(fromIso: string, toIso: string): number {
  const from = parseLocalIsoDate(fromIso);
  const to = parseLocalIsoDate(toIso);
  if (!from || !to) return 0;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function calculateRentalLateFee(
  rental: {
    endDate: string;
    quantity: number;
    depositAmount: number;
    depositStatus: DepositStatus;
    status: RentalStatus;
    actualReturnDate?: string;
    lateDays?: number;
    lateFeeAmount?: number;
    lateFeeRateApplied?: number;
    lateFeePaid?: boolean;
  },
  settings: {
    rentalLateFeePerDay?: number;
    rentalGracePeriodDays?: number;
  },
  referenceDateOverride?: string
): RentalLateFeeBreakdown {
  const referenceDate =
    referenceDateOverride ||
    (rental.actualReturnDate && /^\d{4}-\d{2}-\d{2}$/.test(rental.actualReturnDate)
      ? rental.actualReturnDate
      : getLocalTodayIso());
  const quantity = Math.max(1, Math.round(Number(rental.quantity) || 1));
  const graceDays = Math.min(30, Math.max(0, Math.round(Number(settings.rentalGracePeriodDays) || 0)));
  const storeRate = Math.max(0, Math.round(Number(settings.rentalLateFeePerDay) || 0));
  const ratePerDay =
    rental.status === 'returned' && typeof rental.lateFeeRateApplied === 'number' && rental.lateFeeRateApplied >= 0
      ? Math.round(rental.lateFeeRateApplied)
      : storeRate;

  const isReturned = rental.status === 'returned';
  const rawOverdueDays =
    rental.status === 'cancelled'
      ? 0
      : Math.max(0, diffCalendarDays(rental.endDate, referenceDate));

  const overdueDays =
    isReturned && !referenceDateOverride && !rental.actualReturnDate && typeof rental.lateDays === 'number'
      ? Math.max(0, Math.round(rental.lateDays))
      : rawOverdueDays;

  const chargeableDays =
    isReturned && !referenceDateOverride && typeof rental.lateDays === 'number'
      ? Math.max(0, Math.round(rental.lateDays))
      : Math.max(0, overdueDays - graceDays);

  const calculatedFee = chargeableDays * ratePerDay * quantity;
  const hasStoredFee =
    !referenceDateOverride &&
    typeof rental.lateFeeAmount === 'number' &&
    (isReturned ? rental.lateFeeAmount >= 0 : rental.lateFeeAmount > 0);
  const effectiveFee =
    rental.status === 'cancelled'
      ? 0
      : hasStoredFee
      ? Math.round(rental.lateFeeAmount!)
      : calculatedFee;
  const isCustomFee = hasStoredFee && Math.round(rental.lateFeeAmount!) !== calculatedFee;

  const depositHeld =
    rental.depositStatus === 'returned' || rental.status === 'cancelled'
      ? 0
      : Math.max(0, Math.round(Number(rental.depositAmount) || 0));
  const depositApplied = Math.min(depositHeld, effectiveFee);
  const refundToCustomer = Math.max(0, depositHeld - effectiveFee);
  const amountDueFromCustomer = Math.max(0, effectiveFee - depositHeld);

  return {
    referenceDate,
    overdueDays,
    graceDays,
    chargeableDays,
    ratePerDay,
    quantity,
    calculatedFee,
    effectiveFee,
    isLate: effectiveFee > 0 || chargeableDays > 0 || overdueDays > 0,
    isCustomFee,
    depositHeld,
    depositApplied,
    refundToCustomer,
    amountDueFromCustomer,
    lateFeePaid: Boolean(rental.lateFeePaid),
  };
}

export interface RentalAlertEntry {
  rental: ClothingRental;
  fee: RentalLateFeeBreakdown;
  daysUntilDue: number;
  kind: 'overdue' | 'due_today' | 'due_tomorrow';
}

export interface RentalAlertsSummary {
  todayStr: string;
  overdue: RentalAlertEntry[];
  dueToday: RentalAlertEntry[];
  dueTomorrow: RentalAlertEntry[];
  dueSoon: RentalAlertEntry[];
  totalEstimatedLateFee: number;
  urgentCount: number;
  totalAlertCount: number;
}

export function classifyRentalAlerts(
  rentals: ClothingRental[],
  settings: Pick<StoreSettings, 'rentalLateFeePerDay' | 'rentalGracePeriodDays'>,
  todayOverride?: string
): RentalAlertsSummary {
  const todayStr = todayOverride || getLocalTodayIso();
  const overdue: RentalAlertEntry[] = [];
  const dueToday: RentalAlertEntry[] = [];
  const dueTomorrow: RentalAlertEntry[] = [];

  for (const rental of rentals) {
    if (rental.status !== 'picked_up' && rental.status !== 'booked') continue;
    if (!rental.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(rental.endDate)) continue;
    const daysUntilDue = diffCalendarDays(todayStr, rental.endDate);
    if (daysUntilDue < 0) {
      overdue.push({
        rental,
        fee: calculateRentalLateFee(rental, settings, todayStr),
        daysUntilDue,
        kind: 'overdue',
      });
    } else if (daysUntilDue === 0) {
      dueToday.push({
        rental,
        fee: calculateRentalLateFee(rental, settings, todayStr),
        daysUntilDue: 0,
        kind: 'due_today',
      });
    } else if (daysUntilDue === 1) {
      dueTomorrow.push({
        rental,
        fee: calculateRentalLateFee(rental, settings, todayStr),
        daysUntilDue: 1,
        kind: 'due_tomorrow',
      });
    }
  }

  overdue.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
  const dueSoon = [...dueToday, ...dueTomorrow];
  const totalEstimatedLateFee = overdue.reduce((s, item) => s + item.fee.effectiveFee, 0);

  return {
    todayStr,
    overdue,
    dueToday,
    dueTomorrow,
    dueSoon,
    totalEstimatedLateFee,
    urgentCount: overdue.length + dueToday.length,
    totalAlertCount: overdue.length + dueSoon.length,
  };
}
