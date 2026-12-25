import {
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
  whatsapp: '6281234567890',
  email: 'halo@bizprint.id',
  instagram: '@bizprint.id',
  facebook: 'BizPrint Official',
  businessHours: 'Senin - Sabtu, 08:00 - 17:00 WIB',
  address: 'Jl. Kemang Raya No. 18, Jakarta Selatan',
  bankName: 'Bank BCA',
  bankAccountNumber: '1234567890',
  bankAccountHolder: 'PT BizPrint Kreasi Nusantara',
  paymentGatewayUrl: '',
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
    : cleaned || '6281234567890';
  const base = `https://wa.me/${normalized}`;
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

export const SAMPLE_SEED_CATEGORIES = [
  {
    id: 'cat-sewa-baju',
    name: 'Sewa Baju & Kostum',
    slug: 'sewa-baju-kostum',
    type: 'physical' as ProductType,
    description: 'Penyewaan kebaya, jas formal, gaun pesta, dan kostum acara siap pakai.',
  },
  {
    id: 'cat-legalitas-usaha',
    name: 'Legalitas Usaha',
    slug: 'legalitas-usaha',
    type: 'service' as ProductType,
    description: 'Pengurusan NIB (OSS RBA), NPWP pribadi/badan, dan pendirian usaha resmi.',
  },
  {
    id: 'cat-jasa-freelance',
    name: 'Jasa Freelance',
    slug: 'jasa-freelance',
    type: 'service' as ProductType,
    description: 'Layanan pembuatan website, kelola media sosial, edit video, dan copywriting.',
  },
  {
    id: 'cat-cetak-bisnis',
    name: 'Cetak Bisnis',
    slug: 'cetak-bisnis',
    type: 'physical' as ProductType,
    description: 'Kartu nama, brosur, company profile, dan perlengkapan cetak kantor.',
  },
  {
    id: 'cat-kemasan',
    name: 'Kemasan & Merch',
    slug: 'kemasan-merch',
    type: 'physical' as ProductType,
    description: 'Mailer box custom, tote bag kanvas, dan merchandise brand.',
  },
  {
    id: 'cat-template-digital',
    name: 'Template Digital',
    slug: 'template-digital',
    type: 'digital' as ProductType,
    description: 'Kit identitas visual, template presentasi, dan aset media sosial siap pakai.',
  },
  {
    id: 'cat-jasa-desain',
    name: 'Jasa Desain',
    slug: 'jasa-desain',
    type: 'service' as ProductType,
    description: 'Konsultasi branding, desain kemasan, dan layout cetak profesional.',
  },
];

export const SAMPLE_SEED_PRODUCTS = [
  {
    id: 'prod-sewa-kebaya-modern',
    name: 'Sewa Kebaya Modern & Setelan Kain',
    sku: 'BP-SWA-KBY',
    categoryId: 'cat-sewa-baju',
    categoryName: 'Sewa Baju & Kostum',
    type: 'physical' as ProductType,
    price: 275000,
    compareAtPrice: 350000,
    rating: 4.9,
    reviewCount: 64,
    stock: 14,
    active: true,
    description:
      'Penyewaan kebaya brokat/payet modern untuk acara wisuda, lamaran, atau kondangan. Termasuk kain lilit senada, selendang, dan biaya dry clean setelah pengembalian.',
    specs: 'Durasi sewa 3 hari · Ukuran S–XXL · Termasuk dry clean · Deposit Rp 150.000',
    imageUrl: BIZPRINT_IMAGES.sewaBaju,
  },
  {
    id: 'prod-sewa-jas-formal',
    name: 'Sewa Jas Formal & Tuxedo Pria',
    sku: 'BP-SWA-JAS',
    categoryId: 'cat-sewa-baju',
    categoryName: 'Sewa Baju & Kostum',
    type: 'physical' as ProductType,
    price: 320000,
    compareAtPrice: 400000,
    rating: 4.8,
    reviewCount: 48,
    stock: 18,
    active: true,
    description:
      'Setelan blazer wool-blend charcoal, celana bahan slim-fit, kemeja putih, dan dasi pilihan. Siap pakai untuk sidang, pernikahan, maupun acara korporat.',
    specs: 'Durasi sewa 3 hari · Ukuran S–XXL · Gratis fitting & dasi · Termasuk dry clean',
    imageUrl: BIZPRINT_IMAGES.sewaBaju,
  },
  {
    id: 'prod-legalitas-nib-oss',
    name: 'Pengurusan NIB (OSS RBA) & KBLI UMKM',
    sku: 'BP-LGL-NIB',
    categoryId: 'cat-legalitas-usaha',
    categoryName: 'Legalitas Usaha',
    type: 'service' as ProductType,
    price: 250000,
    compareAtPrice: 350000,
    rating: 4.9,
    reviewCount: 112,
    stock: 50,
    active: true,
    description:
      'Pendampingan penuh penerbitan Nomor Induk Berusaha (NIB) resmi melalui sistem OSS RBA, termasuk konsultasi pemilihan kode KBLI sesuai bidang usaha Anda.',
    specs: 'Estimasi 1–2 hari kerja · Dokumen PDF resmi OSS · Termasuk konsultasi KBLI',
    imageUrl: BIZPRINT_IMAGES.legalitasUsaha,
  },
  {
    id: 'prod-legalitas-npwp',
    name: 'Pendaftaran NPWP Pribadi & Badan Usaha',
    sku: 'BP-LGL-NPWP',
    categoryId: 'cat-legalitas-usaha',
    categoryName: 'Legalitas Usaha',
    type: 'service' as ProductType,
    price: 175000,
    compareAtPrice: 250000,
    rating: 4.8,
    reviewCount: 89,
    stock: 50,
    active: true,
    description:
      'Layanan pengurusan NPWP baru atau pemadanan NIK–NPWP secara tertib untuk kebutuhan legalitas usaha, pengajuan rekening bisnis, dan administrasi pajak.',
    specs: 'Estimasi 1–3 hari kerja · Kartu NPWP digital · Panduan aktivasi EFIN',
    imageUrl: BIZPRINT_IMAGES.legalitasUsaha,
  },
  {
    id: 'prod-legalitas-paket-lengkap',
    name: 'Paket Legalitas Lengkap (PT Perorangan + NIB + NPWP)',
    sku: 'BP-LGL-PKT',
    categoryId: 'cat-legalitas-usaha',
    categoryName: 'Legalitas Usaha',
    type: 'service' as ProductType,
    price: 890000,
    compareAtPrice: 1200000,
    rating: 5.0,
    reviewCount: 41,
    stock: 30,
    active: true,
    description:
      'Paket all-in-one siap jalan untuk UMKM dan startup: pendaftaran PT Perorangan Kemenkumham, penerbitan NIB OSS RBA, dan registrasi NPWP badan usaha.',
    specs: 'Estimasi 3–5 hari kerja · SK Kemenkumham, NIB & NPWP · Konsultasi WA langsung',
    imageUrl: BIZPRINT_IMAGES.legalitasUsaha,
  },
  {
    id: 'prod-freelance-website',
    name: 'Jasa Pembuatan Website & Landing Page UMKM',
    sku: 'BP-FRL-WEB',
    categoryId: 'cat-jasa-freelance',
    categoryName: 'Jasa Freelance',
    type: 'service' as ProductType,
    price: 1450000,
    compareAtPrice: 1950000,
    rating: 4.9,
    reviewCount: 37,
    stock: 10,
    active: true,
    description:
      'Pembuatan website profil bisnis atau landing page penjualan yang responsif di ponsel dan desktop, lengkap dengan integrasi tombol WhatsApp dan optimasi dasar.',
    specs: 'Estimasi 5–7 hari kerja · Responsif semua layar · 2x revisi · Panduan kelola',
    imageUrl: BIZPRINT_IMAGES.freelanceWeb,
  },
  {
    id: 'prod-freelance-socmed',
    name: 'Jasa Kelola Social Media & Konten Bulanan',
    sku: 'BP-FRL-SMM',
    categoryId: 'cat-jasa-freelance',
    categoryName: 'Jasa Freelance',
    type: 'service' as ProductType,
    price: 1200000,
    compareAtPrice: 1500000,
    rating: 4.8,
    reviewCount: 29,
    stock: 12,
    active: true,
    description:
      'Pengelolaan konten Instagram/TikTok selama 1 bulan mencakup perencanaan ide, 16 desain feed/carousel, caption persuasif, riset hashtag, dan jadwal tayang.',
    specs: 'Durasi 30 hari · 16 konten desain + caption · Laporan performa bulanan',
    imageUrl: BIZPRINT_IMAGES.freelanceKonten,
  },
  {
    id: 'prod-freelance-edit-video',
    name: 'Jasa Edit Video Pendek (Reels / TikTok / Shorts)',
    sku: 'BP-FRL-VID',
    categoryId: 'cat-jasa-freelance',
    categoryName: 'Jasa Freelance',
    type: 'service' as ProductType,
    price: 350000,
    compareAtPrice: 450000,
    rating: 4.9,
    reviewCount: 53,
    stock: 25,
    active: true,
    description:
      'Editing profesional untuk 5 video vertikal berdurasi hingga 60 detik lengkap dengan subtitle dinamis, color grading rapi, transisi halus, dan audio bebas hak cipta.',
    specs: 'Paket 5 video vertikal · Maks 60 detik/video · 2x revisi · Output Full HD',
    imageUrl: BIZPRINT_IMAGES.freelanceKonten,
  },
  {
    id: 'prod-freelance-copywriting',
    name: 'Jasa Copywriting, Artikel SEO & Profil Usaha',
    sku: 'BP-FRL-CPY',
    categoryId: 'cat-jasa-freelance',
    categoryName: 'Jasa Freelance',
    type: 'service' as ProductType,
    price: 295000,
    compareAtPrice: 380000,
    rating: 4.8,
    reviewCount: 34,
    stock: 20,
    active: true,
    description:
      'Penulisan naskah promosi, company profile, atau 4 artikel SEO ramah pembaca agar pesan bisnis lebih jelas, meyakinkan, dan mudah ditemukan di pencarian.',
    specs: 'Estimasi 3–4 hari kerja · 4 artikel @600 kata atau 1 profil · 2x revisi',
    imageUrl: BIZPRINT_IMAGES.brandTemplates,
  },
  {
    id: 'prod-kartu-nama-310',
    name: 'Paket Cetak Kartu Nama Bisnis',
    sku: 'BP-CARD-310',
    categoryId: 'cat-cetak-bisnis',
    categoryName: 'Cetak Bisnis',
    type: 'physical' as ProductType,
    price: 85000,
    compareAtPrice: 115000,
    rating: 4.9,
    reviewCount: 128,
    stock: 120,
    active: true,
    description:
      'Dicetak dengan kertas Art Carton 310gsm laminasi doff dua sisi dan opsi aksen foil tepi. Termasuk kotak akrilik penyimpan isi 100 lembar.',
    specs: 'Ukuran 9 x 5,5 cm · Art Carton 310gsm · Cetak 2 sisi · Isi 100 lembar',
    imageUrl: BIZPRINT_IMAGES.businessCards,
  },
  {
    id: 'prod-mailer-box-custom',
    name: 'Custom Rigid Mailer Box (50 pcs)',
    sku: 'BP-BOX-050',
    categoryId: 'cat-kemasan',
    categoryName: 'Kemasan & Merch',
    type: 'physical' as ProductType,
    price: 425000,
    compareAtPrice: 520000,
    rating: 4.9,
    reviewCount: 46,
    stock: 45,
    active: true,
    description:
      'Kotak pengiriman corrugated kraft atau matte putih dilengkapi sabuk kertas brand. Cocok untuk produk skincare, kopi, dan apparel.',
    specs: 'Dimensi 22 x 15 x 7 cm · Kraft / Matte White · Termasuk 50 belly band',
    imageUrl: BIZPRINT_IMAGES.packagingBox,
  },
  {
    id: 'prod-brosur-company-profile',
    name: 'Brosur Tri-Fold & Company Profile',
    sku: 'BP-BRO-200',
    categoryId: 'cat-cetak-bisnis',
    categoryName: 'Cetak Bisnis',
    type: 'physical' as ProductType,
    price: 290000,
    compareAtPrice: 360000,
    rating: 4.7,
    reviewCount: 38,
    stock: 60,
    active: true,
    description:
      'Paket cetak brosur lipat tiga presisi tinggi di atas Art Paper 150gsm matte dengan hasil warna konsisten untuk pameran dan presentasi klien.',
    specs: 'Ukuran A4 lipat 3 · Art Paper 150gsm · Matte finish · Isi 200 lembar',
    imageUrl: BIZPRINT_IMAGES.brochurePrint,
  },
  {
    id: 'prod-brand-kit-digital',
    name: 'Brand Identity & Grid System Kit',
    sku: 'BP-DIG-101',
    categoryId: 'cat-template-digital',
    categoryName: 'Template Digital',
    type: 'digital' as ProductType,
    price: 149000,
    compareAtPrice: 249000,
    rating: 5.0,
    reviewCount: 92,
    stock: 999,
    active: true,
    description:
      'Aset digital lengkap berisi 40+ slide panduan merek, template konten media sosial, palet tipografi, dan sistem grid siap edit.',
    specs: 'Format Figma & PDF · Lisensi komersial · Tautan unduh setelah verifikasi',
    imageUrl: BIZPRINT_IMAGES.brandTemplates,
  },
  {
    id: 'prod-merch-totebag-mug',
    name: 'Starter Pack Merchandise Kantor',
    sku: 'BP-MRC-025',
    categoryId: 'cat-kemasan',
    categoryName: 'Kemasan & Merch',
    type: 'physical' as ProductType,
    price: 540000,
    compareAtPrice: 675000,
    rating: 4.8,
    reviewCount: 31,
    stock: 30,
    active: true,
    description:
      'Bundling tote bag kanvas tebal dan mug keramik matte lengkap dengan hang tag kraft untuk kebutuhan onboarding tim atau event.',
    specs: 'Isi 10 set · Kanvas 12oz & Keramik 320ml · Hang tag custom',
    imageUrl: BIZPRINT_IMAGES.merchTotebag,
  },
  {
    id: 'prod-jasa-desain-kemasan',
    name: 'Jasa Desain Branding & Kemasan Custom',
    sku: 'BP-SRV-DES',
    categoryId: 'cat-jasa-desain',
    categoryName: 'Jasa Desain',
    type: 'service' as ProductType,
    price: 750000,
    compareAtPrice: 950000,
    rating: 4.9,
    reviewCount: 58,
    stock: 15,
    active: true,
    description:
      'Sesi konsultasi kreatif, eksplorasi konsep visual, hingga file final siap cetak (CMYK + bleed) dengan 3 kali putaran revisi terarah.',
    specs: 'Durasi 5 hari kerja · 3x revisi · File AI, PDF cetak & preview 3D',
    imageUrl: BIZPRINT_IMAGES.heroStudio,
  },
];
