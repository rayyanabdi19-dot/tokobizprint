export type ProductType = 'physical' | 'digital' | 'service';
export type CheckoutChannel = 'direct' | 'whatsapp';
export type OrderStatus = 'new' | 'awaiting_payment' | 'processing' | 'completed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'pending_verification' | 'verified' | 'rejected';
export type ProofStatus = 'pending' | 'verified' | 'rejected';

export interface AdminUser {
  uid: string;
  displayName: string;
  phone?: string;
  email: string;
  role: 'owner' | 'admin';
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  description: string;
  themeColor: string;
  logoUrl: string;
  bannerUrl: string;
  whatsapp: string;
  email: string;
  instagram: string;
  facebook: string;
  businessHours: string;
  address: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  paymentGatewayUrl: string;
  rentalLateFeePerDay?: number;
  rentalGracePeriodDays?: number;
  updatedAt?: Date | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  description?: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface Product {
  id: string;
  name: string;
  sku?: string;
  categoryId?: string;
  categoryName?: string;
  type: ProductType;
  price: number;
  compareAtPrice?: number;
  rating?: number;
  reviewCount?: number;
  stock: number;
  active: boolean;
  description?: string;
  specs?: string;
  imageUrl?: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  type: ProductType;
  imageUrl?: string;
}

export interface Order {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  channel: CheckoutChannel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  itemCount: number;
  notes?: string;
  items: OrderItem[];
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface PaymentProof {
  id: string;
  orderCode: string;
  method: string;
  senderName: string;
  bankName?: string;
  amount: number;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  referenceNote?: string;
  status: ProofStatus;
  reviewNote?: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ActivityLog {
  id: string;
  action: string;
  entityType?: string;
  entityId?: string;
  summary: string;
  actorEmail?: string;
  createdAt?: Date | null;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  address: string;
  orderCount: number;
  totalSpent: number;
  lastOrderCode: string;
  lastOrderAt?: Date | null;
}

export type AppRoute =
  | { page: 'store' }
  | { page: 'product'; productId: string }
  | { page: 'checkout' }
  | { page: 'status'; orderCode?: string }
  | { page: 'contact' }
  | { page: 'about' }
  | { page: 'admin-login' }
  | { page: 'admin'; tab: AdminTab };

export type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'rentals'
  | 'orders'
  | 'payments'
  | 'customers'
  | 'reports'
  | 'settings'
  | 'profile';

export interface BackupCategorySnapshot {
  id: string;
  name: string;
  slug: string;
  type: ProductType;
  description?: string;
}

export interface BackupProductSnapshot {
  id: string;
  name: string;
  sku?: string;
  categoryId?: string;
  categoryName?: string;
  type: ProductType;
  price: number;
  compareAtPrice?: number;
  rating?: number;
  reviewCount?: number;
  stock: number;
  active: boolean;
  description?: string;
  specs?: string;
  imageUrl?: string;
}

export interface DatabaseBackup {
  id: string;
  label: string;
  createdBy: string;
  settings: Omit<StoreSettings, 'updatedAt'>;
  categories: BackupCategorySnapshot[];
  products: BackupProductSnapshot[];
  categoryCount: number;
  productCount: number;
  byteSize: number;
  createdAt?: Date | null;
}

export type DeliverableKind = 'file' | 'link';

export interface OrderDeliverable {
  id: string;
  orderCode: string;
  title: string;
  kind: DeliverableKind;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  fileDataBase64?: string;
  downloadUrl?: string;
  note?: string;
  createdBy?: string;
  createdAt?: Date | null;
}

export type RentalStatus = 'booked' | 'picked_up' | 'returned' | 'cancelled';
export type DepositStatus = 'held' | 'returned' | 'forfeited';

export interface ClothingRental {
  id: string;
  rentalCode: string;
  customerName: string;
  customerPhone: string;
  productId?: string;
  productName: string;
  size: string;
  quantity: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  rentalPrice: number;
  depositAmount: number;
  depositStatus: DepositStatus;
  status: RentalStatus;
  notes?: string;
  actualReturnDate?: string; // YYYY-MM-DD
  lateDays?: number;
  lateFeeAmount?: number;
  lateFeeRateApplied?: number;
  lateFeePaid?: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ProductReview {
  id: string;
  orderCode: string;
  productId: string;
  productName: string;
  reviewerName: string;
  rating: number;
  comment?: string;
  synced?: boolean;
  createdAt?: Date | null;
}

export interface PublicProductReview {
  id: string;
  productId: string;
  reviewerName: string;
  rating: number;
  comment?: string;
  createdAt?: Date | null;
}

export interface HeroBannerSlide {
  id: string;
  imageUrl: string;
  altText?: string;
  sortOrder: number;
  active: boolean;
  updatedAt?: Date | null;
}


