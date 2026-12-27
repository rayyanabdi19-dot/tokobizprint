import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_STORE_SETTINGS,
  OLD_HERO_BANNER_PATH,
  generateRentalCode,
} from './constants';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  ActivityLog,
  AdminUser,
  BackupCategorySnapshot,
  BackupProductSnapshot,
  Category,
  ClothingRental,
  DatabaseBackup,
  DepositStatus,
  HeroBannerSlide,
  Order,
  OrderDeliverable,
  OrderStatus,
  PaymentProof,
  PaymentStatus,
  Product,
  ProductReview,
  ProductType,
  ProofStatus,
  PublicProductReview,
  RentalStatus,
  StoreSettings,
} from '../types';

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function mapStoreSettings(raw?: Record<string, unknown>): StoreSettings {
  if (!raw) return DEFAULT_STORE_SETTINGS;
  return {
    storeName: String(raw.storeName || DEFAULT_STORE_SETTINGS.storeName),
    tagline: String(raw.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
    description: String(raw.description ?? DEFAULT_STORE_SETTINGS.description),
    themeColor: String(raw.themeColor || DEFAULT_STORE_SETTINGS.themeColor),
    logoUrl: String(raw.logoUrl ?? ''),
    bannerUrl: (() => {
      const rawBanner = String(raw.bannerUrl ?? '').trim();
      return !rawBanner || rawBanner === OLD_HERO_BANNER_PATH
        ? DEFAULT_STORE_SETTINGS.bannerUrl
        : rawBanner;
    })(),
    whatsapp: String(raw.whatsapp ?? DEFAULT_STORE_SETTINGS.whatsapp),
    email: String(raw.email ?? DEFAULT_STORE_SETTINGS.email),
    instagram: String(raw.instagram ?? DEFAULT_STORE_SETTINGS.instagram),
    facebook: String(raw.facebook ?? DEFAULT_STORE_SETTINGS.facebook),
    businessHours: String(raw.businessHours ?? DEFAULT_STORE_SETTINGS.businessHours),
    address: String(raw.address ?? DEFAULT_STORE_SETTINGS.address),
    bankName: String(raw.bankName ?? DEFAULT_STORE_SETTINGS.bankName),
    bankAccountNumber: String(raw.bankAccountNumber ?? DEFAULT_STORE_SETTINGS.bankAccountNumber),
    bankAccountHolder: String(raw.bankAccountHolder ?? DEFAULT_STORE_SETTINGS.bankAccountHolder),
    paymentGatewayUrl: String(raw.paymentGatewayUrl ?? DEFAULT_STORE_SETTINGS.paymentGatewayUrl),
    rentalLateFeePerDay: Math.max(
      0,
      Math.min(
        100_000_000,
        Math.round(
          typeof raw.rentalLateFeePerDay === 'number'
            ? raw.rentalLateFeePerDay
            : Number(raw.rentalLateFeePerDay ?? DEFAULT_STORE_SETTINGS.rentalLateFeePerDay ?? 0) || 0
        )
      )
    ),
    rentalGracePeriodDays: Math.max(
      0,
      Math.min(
        30,
        Math.round(
          typeof raw.rentalGracePeriodDays === 'number'
            ? raw.rentalGracePeriodDays
            : Number(raw.rentalGracePeriodDays ?? DEFAULT_STORE_SETTINGS.rentalGracePeriodDays ?? 0) || 0
        )
      )
    ),
    updatedAt: toDate(raw.updatedAt),
  };
}

// ---------- Store Settings ----------
export async function fetchStoreSettings(): Promise<StoreSettings> {
  const path = 'storeSettings/default';
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'default'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    return mapStoreSettings(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStoreSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  const path = 'storeSettings/default';
  try {
    await setDoc(doc(db, 'storeSettings', 'default'), {
      storeName: settings.storeName.trim().slice(0, 80),
      tagline: settings.tagline.trim().slice(0, 120),
      description: settings.description.trim().slice(0, 600),
      themeColor: /^#[0-9A-Fa-f]{6}$/.test(settings.themeColor)
        ? settings.themeColor.toUpperCase()
        : '#F97316',
      logoUrl: settings.logoUrl.trim().slice(0, 120_000),
      bannerUrl: settings.bannerUrl.trim().slice(0, 450_000),
      whatsapp: settings.whatsapp.trim().slice(0, 30),
      email: settings.email.trim().slice(0, 160),
      instagram: settings.instagram.trim().slice(0, 100),
      facebook: settings.facebook.trim().slice(0, 100),
      businessHours: settings.businessHours.trim().slice(0, 120),
      address: settings.address.trim().slice(0, 240),
      bankName: settings.bankName.trim().slice(0, 80),
      bankAccountNumber: settings.bankAccountNumber.trim().slice(0, 60),
      bankAccountHolder: settings.bankAccountHolder.trim().slice(0, 120),
      paymentGatewayUrl: (settings.paymentGatewayUrl || '').trim().slice(0, 500),
      rentalLateFeePerDay: Math.min(
        100_000_000,
        Math.max(0, Math.round(Number(settings.rentalLateFeePerDay) || 0))
      ),
      rentalGracePeriodDays: Math.min(
        30,
        Math.max(0, Math.round(Number(settings.rentalGracePeriodDays) || 0))
      ),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      'UPDATE_STORE_SETTINGS',
      `Pengaturan toko "${settings.storeName.trim()}" diperbarui.`,
      'storeSettings',
      'default'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- Categories ----------
export async function fetchCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), orderBy('name', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        slug: String(data.slug || d.id),
        type: (data.type as Category['type']) || 'physical',
        description: data.description ? String(data.description) : '',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCategory(
  input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = makeDocId('cat');
  const path = `categories/${id}`;
  try {
    await setDoc(doc(db, 'categories', id), {
      name: input.name.trim().slice(0, 80),
      slug: input.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80) || id,
      type: input.type,
      description: (input.description || '').trim().slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity('CREATE_CATEGORY', `Kategori "${input.name.trim()}" ditambahkan.`, 'category', id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCategory(categoryId: string, name: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    await logActivity('DELETE_CATEGORY', `Kategori "${name}" dihapus.`, 'category', categoryId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Products ----------
export async function fetchActiveProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          sku: data.sku ? String(data.sku) : '',
          categoryId: data.categoryId ? String(data.categoryId) : '',
          categoryName: data.categoryName ? String(data.categoryName) : '',
          type: (data.type as Product['type']) || 'physical',
          price: Number(data.price || 0),
          compareAtPrice: Number(data.compareAtPrice || 0),
          rating: Number(data.rating || 0),
          reviewCount: Number(data.reviewCount || 0),
          stock: Number(data.stock || 0),
          active: Boolean(data.active),
          description: data.description ? String(data.description) : '',
          specs: data.specs ? String(data.specs) : '',
          imageUrl: data.imageUrl ? String(data.imageUrl) : '',
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || ''),
        sku: data.sku ? String(data.sku) : '',
        categoryId: data.categoryId ? String(data.categoryId) : '',
        categoryName: data.categoryName ? String(data.categoryName) : '',
        type: (data.type as Product['type']) || 'physical',
        price: Number(data.price || 0),
        compareAtPrice: Number(data.compareAtPrice || 0),
        rating: Number(data.rating || 0),
        reviewCount: Number(data.reviewCount || 0),
        stock: Number(data.stock || 0),
        active: Boolean(data.active),
        description: data.description ? String(data.description) : '',
        specs: data.specs ? String(data.specs) : '',
        imageUrl: data.imageUrl ? String(data.imageUrl) : '',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const path = `products/${productId}`;
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      name: String(data.name || ''),
      sku: data.sku ? String(data.sku) : '',
      categoryId: data.categoryId ? String(data.categoryId) : '',
      categoryName: data.categoryName ? String(data.categoryName) : '',
      type: (data.type as Product['type']) || 'physical',
      price: Number(data.price || 0),
      compareAtPrice: Number(data.compareAtPrice || 0),
      rating: Number(data.rating || 0),
      reviewCount: Number(data.reviewCount || 0),
      stock: Number(data.stock || 0),
      active: Boolean(data.active),
      description: data.description ? String(data.description) : '',
      specs: data.specs ? String(data.specs) : '',
      imageUrl: data.imageUrl ? String(data.imageUrl) : '',
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveProduct(
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const id = existingId || makeDocId('prod');
  const path = `products/${id}`;
  try {
    const payload = {
      name: input.name.trim().slice(0, 120),
      sku: (input.sku || '').trim().slice(0, 40),
      categoryId: (input.categoryId || '').trim().slice(0, 128),
      categoryName: (input.categoryName || '').trim().slice(0, 80),
      type: input.type,
      price: Math.max(0, Math.round(Number(input.price) || 0)),
      compareAtPrice: Math.max(0, Math.round(Number(input.compareAtPrice) || 0)),
      rating: Math.min(5, Math.max(0, Math.round((Number(input.rating) || 0) * 10) / 10)),
      reviewCount: Math.max(0, Math.round(Number(input.reviewCount) || 0)),
      stock: Math.max(0, Math.round(Number(input.stock) || 0)),
      active: Boolean(input.active),
      description: (input.description || '').trim().slice(0, 1200),
      specs: (input.specs || '').trim().slice(0, 400),
      imageUrl: (input.imageUrl || '').trim().slice(0, 180_000),
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'products', id), payload);
      await logActivity('UPDATE_PRODUCT', `Produk "${payload.name}" diperbarui.`, 'product', id);
    } else {
      await setDoc(doc(db, 'products', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      await logActivity('CREATE_PRODUCT', `Produk baru "${payload.name}" ditambahkan.`, 'product', id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProduct(productId: string, name: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
    await logActivity('DELETE_PRODUCT', `Produk "${name}" dihapus.`, 'product', productId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Orders ----------
export async function createOrder(order: Omit<Order, 'createdAt' | 'updatedAt'>): Promise<Order> {
  const path = `orders/${order.orderCode}`;
  try {
    await setDoc(doc(db, 'orders', order.orderCode), {
      orderCode: order.orderCode,
      customerName: order.customerName.trim().slice(0, 120),
      customerPhone: order.customerPhone.trim().slice(0, 30),
      customerAddress: (order.customerAddress || '').trim().slice(0, 500),
      channel: order.channel,
      status: order.channel === 'direct' ? 'awaiting_payment' : 'new',
      paymentStatus: 'unpaid',
      totalAmount: Math.max(0, Math.round(order.totalAmount)),
      itemCount: Math.max(1, Math.round(order.itemCount)),
      notes: (order.notes || '').trim().slice(0, 500),
      items: order.items.slice(0, 20).map((item) => ({
        productId: item.productId,
        name: item.name.slice(0, 120),
        price: Math.max(0, Math.round(item.price)),
        quantity: Math.max(1, Math.round(item.quantity)),
        type: item.type,
        imageUrl:
          item.imageUrl && !item.imageUrl.trim().startsWith('data:')
            ? item.imageUrl.trim().slice(0, 500)
            : '',
      })),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...order,
      status: order.channel === 'direct' ? 'awaiting_payment' : 'new',
      paymentStatus: 'unpaid',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupOrderByCode(rawCode: string): Promise<Order | null> {
  const code = rawCode.trim().toUpperCase();
  if (!/^BZ-[A-Z0-9]{6}$/.test(code)) return null;
  const path = `orders/${code}`;
  try {
    const snap = await getDoc(doc(db, 'orders', code));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      orderCode: String(data.orderCode || snap.id),
      customerName: String(data.customerName || ''),
      customerPhone: String(data.customerPhone || ''),
      customerAddress: data.customerAddress ? String(data.customerAddress) : '',
      channel: (data.channel as Order['channel']) || 'direct',
      status: (data.status as OrderStatus) || 'new',
      paymentStatus: (data.paymentStatus as PaymentStatus) || 'unpaid',
      totalAmount: Number(data.totalAmount || 0),
      itemCount: Number(data.itemCount || 0),
      notes: data.notes ? String(data.notes) : '',
      items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
      createdAt: toDate(data.createdAt),
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        orderCode: String(data.orderCode || d.id),
        customerName: String(data.customerName || ''),
        customerPhone: String(data.customerPhone || ''),
        customerAddress: data.customerAddress ? String(data.customerAddress) : '',
        channel: (data.channel as Order['channel']) || 'direct',
        status: (data.status as OrderStatus) || 'new',
        paymentStatus: (data.paymentStatus as PaymentStatus) || 'unpaid',
        totalAmount: Number(data.totalAmount || 0),
        itemCount: Number(data.itemCount || 0),
        notes: data.notes ? String(data.notes) : '',
        items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatusAdmin(
  orderCode: string,
  status: OrderStatus,
  paymentStatus?: PaymentStatus
): Promise<void> {
  const path = `orders/${orderCode}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (paymentStatus) payload.paymentStatus = paymentStatus;
    await updateDoc(doc(db, 'orders', orderCode), payload);
    await logActivity(
      'UPDATE_ORDER_STATUS',
      `Status pesanan ${orderCode} diubah ke ${status}.`,
      'order',
      orderCode
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Payment Proofs ----------
export async function submitPaymentProof(input: {
  orderCode: string;
  method: string;
  senderName: string;
  bankName: string;
  amount: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  referenceNote: string;
}): Promise<string> {
  const proofId = makeDocId('prf');
  const orderCode = input.orderCode.trim().toUpperCase();
  const path = `paymentProofs/${proofId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'paymentProofs', proofId), {
      orderCode,
      method: input.method.trim().slice(0, 60),
      senderName: input.senderName.trim().slice(0, 120),
      bankName: input.bankName.trim().slice(0, 80),
      amount: Math.max(0, Math.round(input.amount)),
      fileName: input.fileName.trim().slice(0, 200),
      fileType: input.fileType.trim().slice(0, 80),
      fileSize: Math.max(0, Math.round(input.fileSize)),
      referenceNote: input.referenceNote.trim().slice(0, 400),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', orderCode), {
      paymentStatus: 'pending_verification',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return proofId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllPaymentProofsAdmin(): Promise<PaymentProof[]> {
  const path = 'paymentProofs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        orderCode: String(data.orderCode || ''),
        method: String(data.method || 'Transfer Bank'),
        senderName: String(data.senderName || ''),
        bankName: data.bankName ? String(data.bankName) : '',
        amount: Number(data.amount || 0),
        fileName: data.fileName ? String(data.fileName) : '',
        fileType: data.fileType ? String(data.fileType) : '',
        fileSize: Number(data.fileSize || 0),
        referenceNote: data.referenceNote ? String(data.referenceNote) : '',
        status: (data.status as ProofStatus) || 'pending',
        reviewNote: data.reviewNote ? String(data.reviewNote) : '',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewPaymentProofAdmin(
  proof: PaymentProof,
  decision: 'verified' | 'rejected',
  reviewNote: string
): Promise<void> {
  const path = `paymentProofs/${proof.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'paymentProofs', proof.id), {
      status: decision,
      reviewNote: reviewNote.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orders', proof.orderCode), {
      paymentStatus: decision,
      status: decision === 'verified' ? 'processing' : 'awaiting_payment',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await logActivity(
      decision === 'verified' ? 'VERIFY_PAYMENT' : 'REJECT_PAYMENT',
      `Pembayaran pesanan ${proof.orderCode} ${decision === 'verified' ? 'disetujui' : 'ditolak'}.`,
      'paymentProof',
      proof.id
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordManualPaymentAdmin(
  order: Order,
  method: string,
  note: string,
  pendingProofsForOrder: PaymentProof[] = []
): Promise<void> {
  const path = `orders/${order.orderCode}`;
  try {
    const cleanMethod = method.trim().slice(0, 60) || 'Tunai / Kasir';
    const cleanNote = note.trim().slice(0, 120);
    const manualTag = `[Bayar Manual: ${cleanMethod}${cleanNote ? ` - ${cleanNote}` : ''}]`;
    const mergedNotes = [order.notes?.trim() || '', manualTag]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 500);
    const nextStatus: OrderStatus =
      order.status === 'new' || order.status === 'awaiting_payment'
        ? 'processing'
        : order.status;

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.orderCode), {
      paymentStatus: 'verified',
      status: nextStatus,
      notes: mergedNotes,
      updatedAt: serverTimestamp(),
    });
    for (const proof of pendingProofsForOrder) {
      if (proof.status === 'pending' && proof.orderCode === order.orderCode) {
        batch.update(doc(db, 'paymentProofs', proof.id), {
          status: 'verified',
          reviewNote: `Dikonfirmasi bayar manual (${cleanMethod})${cleanNote ? `: ${cleanNote}` : ''}`.slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    await logActivity(
      'MANUAL_PAYMENT',
      `Pembayaran manual pesanan ${order.orderCode} (${cleanMethod}) dikonfirmasi.`,
      'order',
      order.orderCode
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Admin Profile ----------
export async function fetchOrCreateAdminProfile(
  uid: string,
  email: string,
  fallbackName: string
): Promise<AdminUser> {
  const path = `admins/${uid}`;
  try {
    const ref = doc(db, 'admins', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || uid),
        displayName: String(data.displayName || fallbackName),
        phone: data.phone ? String(data.phone) : '',
        email: String(data.email || email),
        role: (data.role as AdminUser['role']) || 'owner',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }
    await setDoc(ref, {
      uid,
      displayName: fallbackName.trim().slice(0, 100) || 'Pemilik BizPrint',
      phone: '',
      email: email.trim().slice(0, 160),
      role: 'owner',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      displayName: fallbackName || 'Pemilik BizPrint',
      phone: '',
      email,
      role: 'owner',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateAdminProfile(
  uid: string,
  displayName: string,
  phone: string
): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await updateDoc(doc(db, 'admins', uid), {
      displayName: displayName.trim().slice(0, 100),
      phone: phone.trim().slice(0, 30),
      updatedAt: serverTimestamp(),
    });
    await logActivity('UPDATE_ADMIN_PROFILE', 'Profil admin diperbarui.', 'admin', uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Activity Logs ----------
export async function logActivity(
  action: string,
  summary: string,
  entityType = 'system',
  entityId = ''
): Promise<void> {
  const id = makeDocId('log');
  const path = `activityLogs/${id}`;
  try {
    await setDoc(doc(db, 'activityLogs', id), {
      action: action.slice(0, 80),
      entityType: entityType.slice(0, 40),
      entityId: entityId.slice(0, 128),
      summary: summary.slice(0, 240),
      actorEmail: (auth.currentUser?.email || 'system').slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch {
    if (import.meta.env.DEV) {
      console.warn('Activity log skipped.');
    }
  }
}

export async function fetchActivityLogsAdmin(): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        action: String(data.action || ''),
        entityType: data.entityType ? String(data.entityType) : '',
        entityId: data.entityId ? String(data.entityId) : '',
        summary: String(data.summary || ''),
        actorEmail: data.actorEmail ? String(data.actorEmail) : '',
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Database Backup & 1-Click Rollback (Admin Only) ----------
function sanitizeSettingsForBackup(settings: StoreSettings): Omit<StoreSettings, 'updatedAt'> {
  return {
    storeName: settings.storeName.trim().slice(0, 80) || DEFAULT_STORE_SETTINGS.storeName,
    tagline: settings.tagline.trim().slice(0, 120),
    description: settings.description.trim().slice(0, 600),
    themeColor: /^#[0-9A-Fa-f]{6}$/.test(settings.themeColor)
      ? settings.themeColor.toUpperCase()
      : '#F97316',
    logoUrl: settings.logoUrl.trim().slice(0, 120_000),
    bannerUrl: settings.bannerUrl.trim().slice(0, 450_000),
    whatsapp: settings.whatsapp.trim().slice(0, 30),
    email: settings.email.trim().slice(0, 160),
    instagram: settings.instagram.trim().slice(0, 100),
    facebook: settings.facebook.trim().slice(0, 100),
    businessHours: settings.businessHours.trim().slice(0, 120),
    address: settings.address.trim().slice(0, 240),
    bankName: settings.bankName.trim().slice(0, 80),
    bankAccountNumber: settings.bankAccountNumber.trim().slice(0, 60),
    bankAccountHolder: settings.bankAccountHolder.trim().slice(0, 120),
    paymentGatewayUrl: (settings.paymentGatewayUrl || '').trim().slice(0, 500),
    rentalLateFeePerDay: Math.min(
      100_000_000,
      Math.max(0, Math.round(Number(settings.rentalLateFeePerDay) || 0))
    ),
    rentalGracePeriodDays: Math.min(
      30,
      Math.max(0, Math.round(Number(settings.rentalGracePeriodDays) || 0))
    ),
  };
}

function isValidProductType(v: unknown): v is ProductType {
  return v === 'physical' || v === 'digital' || v === 'service';
}

export async function fetchDatabaseBackupsAdmin(): Promise<DatabaseBackup[]> {
  const path = 'backups';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        label: String(data.label || 'Backup'),
        createdBy: String(data.createdBy || ''),
        settings: mapStoreSettings(data.settings as Record<string, unknown> | undefined),
        categories: Array.isArray(data.categories)
          ? (data.categories as BackupCategorySnapshot[])
          : [],
        products: Array.isArray(data.products)
          ? (data.products as BackupProductSnapshot[])
          : [],
        categoryCount: Number(data.categoryCount || 0),
        productCount: Number(data.productCount || 0),
        byteSize: Number(data.byteSize || 0),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDatabaseBackup(label?: string): Promise<DatabaseBackup> {
  const backupId = makeDocId('bkp');
  const path = `backups/${backupId}`;
  try {
    const [settings, categories, products] = await Promise.all([
      fetchStoreSettings(),
      fetchCategories(),
      fetchAllProductsAdmin(),
    ]);

    const cleanSettings = sanitizeSettingsForBackup(settings);
    const cleanCategories: BackupCategorySnapshot[] = categories.slice(0, 200).map((c) => ({
      id: c.id,
      name: c.name.slice(0, 80),
      slug: c.slug.slice(0, 80),
      type: isValidProductType(c.type) ? c.type : 'physical',
      description: (c.description || '').slice(0, 240),
    }));
    const cleanProducts: BackupProductSnapshot[] = products.slice(0, 300).map((p) => ({
      id: p.id,
      name: p.name.slice(0, 120),
      sku: (p.sku || '').slice(0, 40),
      categoryId: (p.categoryId || '').slice(0, 128),
      categoryName: (p.categoryName || '').slice(0, 80),
      type: isValidProductType(p.type) ? p.type : 'physical',
      price: Math.max(0, Math.round(Number(p.price) || 0)),
      compareAtPrice: Math.max(0, Math.round(Number(p.compareAtPrice) || 0)),
      rating: Math.min(5, Math.max(0, Math.round((Number(p.rating) || 0) * 10) / 10)),
      reviewCount: Math.max(0, Math.round(Number(p.reviewCount) || 0)),
      stock: Math.max(0, Math.round(Number(p.stock) || 0)),
      active: Boolean(p.active),
      description: (p.description || '').slice(0, 1200),
      specs: (p.specs || '').slice(0, 400),
      imageUrl:
        p.imageUrl && !p.imageUrl.trim().startsWith('data:')
          ? p.imageUrl.trim().slice(0, 500)
          : '',
    }));

    const finalLabel =
      (label || '').trim().slice(0, 120) ||
      `Backup ${new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date())}`;

    const serialized = JSON.stringify({
      settings: cleanSettings,
      categories: cleanCategories,
      products: cleanProducts,
    });
    const byteSize = new TextEncoder().encode(serialized).length;
    if (byteSize > 900_000) {
      throw new Error('BACKUP_TOO_LARGE');
    }

    const createdBy = (auth.currentUser?.email || 'owner').slice(0, 160);
    await setDoc(doc(db, 'backups', backupId), {
      label: finalLabel,
      createdBy,
      settings: cleanSettings,
      categories: cleanCategories,
      products: cleanProducts,
      categoryCount: cleanCategories.length,
      productCount: cleanProducts.length,
      byteSize,
      createdAt: serverTimestamp(),
    });

    await logActivity(
      'CREATE_BACKUP',
      `Backup database "${finalLabel}" dibuat (${cleanProducts.length} produk, ${cleanCategories.length} kategori).`,
      'backup',
      backupId
    );

    return {
      id: backupId,
      label: finalLabel,
      createdBy,
      settings: cleanSettings,
      categories: cleanCategories,
      products: cleanProducts,
      categoryCount: cleanCategories.length,
      productCount: cleanProducts.length,
      byteSize,
      createdAt: new Date(),
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'BACKUP_TOO_LARGE') {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDatabaseBackup(backupId: string, label: string): Promise<void> {
  const path = `backups/${backupId}`;
  try {
    await deleteDoc(doc(db, 'backups', backupId));
    await logActivity('DELETE_BACKUP', `Backup "${label}" dihapus.`, 'backup', backupId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function parseAndValidateBackupJson(rawText: string): {
  label: string;
  settings: Omit<StoreSettings, 'updatedAt'>;
  categories: BackupCategorySnapshot[];
  products: BackupProductSnapshot[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Format file JSON tidak valid.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Isi file backup tidak sesuai format.');
  }
  const obj = parsed as Record<string, unknown>;
  if (!obj.settings || typeof obj.settings !== 'object') {
    throw new Error('File backup tidak memiliki data pengaturan toko.');
  }
  if (!Array.isArray(obj.categories) || !Array.isArray(obj.products)) {
    throw new Error('File backup harus berisi daftar categories dan products.');
  }
  if (obj.categories.length > 200 || obj.products.length > 300) {
    throw new Error('Jumlah data dalam file backup melebihi batas aman restorasi.');
  }

  const settings = sanitizeSettingsForBackup(
    mapStoreSettings(obj.settings as Record<string, unknown>)
  );

  const safeId = (val: unknown, fallbackPrefix: string) => {
    const str = String(val || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    return str || makeDocId(fallbackPrefix);
  };

  const categories: BackupCategorySnapshot[] = obj.categories.map((raw) => {
    const c = (raw || {}) as Record<string, unknown>;
    return {
      id: safeId(c.id, 'cat'),
      name: String(c.name || 'Kategori').trim().slice(0, 80) || 'Kategori',
      slug:
        String(c.slug || 'kategori')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '-')
          .slice(0, 80) || 'kategori',
      type: isValidProductType(c.type) ? c.type : 'physical',
      description: String(c.description || '').trim().slice(0, 240),
    };
  });

  const products: BackupProductSnapshot[] = obj.products.map((raw) => {
    const p = (raw || {}) as Record<string, unknown>;
    return {
      id: safeId(p.id, 'prod'),
      name: String(p.name || 'Produk').trim().slice(0, 120) || 'Produk',
      sku: String(p.sku || '').trim().slice(0, 40),
      categoryId: String(p.categoryId || '').trim().slice(0, 128),
      categoryName: String(p.categoryName || '').trim().slice(0, 80),
      type: isValidProductType(p.type) ? p.type : 'physical',
      price: Math.max(0, Math.round(Number(p.price) || 0)),
      compareAtPrice: Math.max(0, Math.round(Number(p.compareAtPrice) || 0)),
      rating: Math.min(5, Math.max(0, Math.round((Number(p.rating) || 0) * 10) / 10)),
      reviewCount: Math.max(0, Math.round(Number(p.reviewCount) || 0)),
      stock: Math.max(0, Math.round(Number(p.stock) || 0)),
      active: Boolean(p.active),
      description: String(p.description || '').trim().slice(0, 1200),
      specs: String(p.specs || '').trim().slice(0, 400),
      imageUrl: String(p.imageUrl || '').trim().slice(0, 500),
    };
  });

  return {
    label: String(obj.label || 'Impor Backup JSON').trim().slice(0, 120),
    settings,
    categories,
    products,
  };
}

export async function restoreDatabaseBackup(snapshot: {
  label: string;
  settings: Omit<StoreSettings, 'updatedAt'>;
  categories: BackupCategorySnapshot[];
  products: BackupProductSnapshot[];
}): Promise<{ safetyBackupLabel: string }> {
  try {
    // 1. Always capture a safety backup first so even rollback can be undone in 1 click
    const safety = await createDatabaseBackup(`Pra-Rollback (sebelum "${snapshot.label}")`);

    // 2. Fetch existing IDs so we respect Firestore createdAt immutability rules
    const [existingCatsSnap, existingProdsSnap] = await Promise.all([
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'products')),
    ]);
    const existingCatIds = new Set(existingCatsSnap.docs.map((d) => d.id));
    const existingProdIds = new Set(existingProdsSnap.docs.map((d) => d.id));
    const targetCatIds = new Set(snapshot.categories.map((c) => c.id));
    const targetProdIds = new Set(snapshot.products.map((p) => p.id));

    type BatchOp = (b: ReturnType<typeof writeBatch>) => void;
    const ops: BatchOp[] = [];

    // Restore store settings
    const cleanSettings = sanitizeSettingsForBackup(snapshot.settings);
    ops.push((b) =>
      b.set(doc(db, 'storeSettings', 'default'), {
        ...cleanSettings,
        updatedAt: serverTimestamp(),
      })
    );

    // Restore categories
    for (const c of snapshot.categories) {
      const catPayload = {
        name: c.name.trim().slice(0, 80) || 'Kategori',
        slug: c.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80) || c.id,
        type: isValidProductType(c.type) ? c.type : 'physical',
        description: (c.description || '').trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      };
      if (existingCatIds.has(c.id)) {
        ops.push((b) => b.update(doc(db, 'categories', c.id), catPayload));
      } else {
        ops.push((b) =>
          b.set(doc(db, 'categories', c.id), { ...catPayload, createdAt: serverTimestamp() })
        );
      }
    }
    for (const existingId of existingCatIds) {
      if (!targetCatIds.has(existingId)) {
        ops.push((b) => b.delete(doc(db, 'categories', existingId)));
      }
    }

    // Restore products
    for (const p of snapshot.products) {
      const prodPayload = {
        name: p.name.trim().slice(0, 120) || 'Produk',
        sku: (p.sku || '').trim().slice(0, 40),
        categoryId: (p.categoryId || '').trim().slice(0, 128),
        categoryName: (p.categoryName || '').trim().slice(0, 80),
        type: isValidProductType(p.type) ? p.type : 'physical',
        price: Math.max(0, Math.round(Number(p.price) || 0)),
        compareAtPrice: Math.max(0, Math.round(Number(p.compareAtPrice) || 0)),
        rating: Math.min(5, Math.max(0, Math.round((Number(p.rating) || 0) * 10) / 10)),
        reviewCount: Math.max(0, Math.round(Number(p.reviewCount) || 0)),
        stock: Math.max(0, Math.round(Number(p.stock) || 0)),
        active: Boolean(p.active),
        description: (p.description || '').trim().slice(0, 1200),
        specs: (p.specs || '').trim().slice(0, 400),
        imageUrl: (p.imageUrl || '').trim().slice(0, 180_000),
        updatedAt: serverTimestamp(),
      };
      if (existingProdIds.has(p.id)) {
        const existingImg = existingProdsSnap.docs.find((d) => d.id === p.id)?.data()?.imageUrl;
        const nextPayload =
          !prodPayload.imageUrl && typeof existingImg === 'string' && existingImg.startsWith('data:')
            ? { ...prodPayload, imageUrl: existingImg }
            : prodPayload;
        ops.push((b) => b.update(doc(db, 'products', p.id), nextPayload));
      } else {
        ops.push((b) =>
          b.set(doc(db, 'products', p.id), { ...prodPayload, createdAt: serverTimestamp() })
        );
      }
    }
    for (const existingId of existingProdIds) {
      if (!targetProdIds.has(existingId)) {
        ops.push((b) => b.delete(doc(db, 'products', existingId)));
      }
    }

    // Commit in chunks of 400 writes (well below Firestore's 500 op batch limit)
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        op(batch);
      }
      await batch.commit();
    }

    await logActivity(
      'ROLLBACK_DATABASE',
      `Rollback berhasil ke "${snapshot.label}" (${snapshot.products.length} produk, ${snapshot.categories.length} kategori).`,
      'backup',
      safety.id
    );

    return { safetyBackupLabel: safety.label };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'backups/restore');
  }
}

// ---------- Order Deliverables (Finished Files & Download Links) ----------
export const MAX_INLINE_DELIVERABLE_BYTES = 650 * 1024; // ~650 KB raw file fits safely inside 1 MB Firestore doc

export function isSafeHttpUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function fetchOrderDeliverables(rawOrderCode: string): Promise<OrderDeliverable[]> {
  const orderCode = rawOrderCode.trim().toUpperCase();
  if (!/^BZ-[A-Z0-9]{6}$/.test(orderCode)) return [];
  const path = `orders/${orderCode}/deliverables`;
  try {
    const q = query(collection(db, 'orders', orderCode, 'deliverables'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        orderCode: String(data.orderCode || orderCode),
        title: String(data.title || 'File Hasil'),
        kind: data.kind === 'link' ? 'link' : 'file',
        fileName: data.fileName ? String(data.fileName) : '',
        mimeType: data.mimeType ? String(data.mimeType) : 'application/octet-stream',
        fileSize: Number(data.fileSize || 0),
        fileDataBase64: data.fileDataBase64 ? String(data.fileDataBase64) : '',
        downloadUrl: data.downloadUrl ? String(data.downloadUrl) : '',
        note: data.note ? String(data.note) : '',
        createdBy: data.createdBy ? String(data.createdBy) : '',
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadOrderDeliverableFile(input: {
  orderCode: string;
  title: string;
  file: File;
  note?: string;
}): Promise<OrderDeliverable> {
  const orderCode = input.orderCode.trim().toUpperCase();
  if (!/^BZ-[A-Z0-9]{6}$/.test(orderCode)) {
    throw new Error('Nomor pesanan tidak valid.');
  }
  if (input.file.size > MAX_INLINE_DELIVERABLE_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }
  const deliverableId = makeDocId('dlv');
  const path = `orders/${orderCode}/deliverables/${deliverableId}`;
  try {
    const base64 = await readFileAsBase64(input.file);
    if (base64.length > 940_000) {
      throw new Error('FILE_TOO_LARGE');
    }
    const rawMime = (input.file.type || 'application/octet-stream').trim().toLowerCase().slice(0, 120);
    const blockedMimes = new Set([
      'text/html',
      'application/xhtml+xml',
      'image/svg+xml',
      'text/javascript',
      'application/javascript',
    ]);
    const cleanFileName = input.file.name.trim().replace(/[\\/]+/g, '_').slice(0, 200) || 'file-hasil';
    if (blockedMimes.has(rawMime) || /\.(html?|svg|js|mjs|cjs)$/i.test(cleanFileName)) {
      throw new Error('UNSUPPORTED_FILE_TYPE');
    }
    const cleanTitle = (input.title || cleanFileName).trim().slice(0, 140) || 'File Hasil';
    const cleanMime = rawMime || 'application/octet-stream';
    const cleanNote = (input.note || '').trim().slice(0, 500);
    const createdBy = (auth.currentUser?.email || 'owner').slice(0, 160);

    await setDoc(doc(db, 'orders', orderCode, 'deliverables', deliverableId), {
      orderCode,
      title: cleanTitle,
      kind: 'file',
      fileName: cleanFileName,
      mimeType: cleanMime,
      fileSize: input.file.size,
      fileDataBase64: base64,
      note: cleanNote,
      createdBy,
      createdAt: serverTimestamp(),
    });

    await logActivity(
      'UPLOAD_DELIVERABLE',
      `File hasil "${cleanTitle}" diunggah untuk pesanan ${orderCode}.`,
      'order',
      orderCode
    );

    return {
      id: deliverableId,
      orderCode,
      title: cleanTitle,
      kind: 'file',
      fileName: cleanFileName,
      mimeType: cleanMime,
      fileSize: input.file.size,
      fileDataBase64: base64,
      note: cleanNote,
      createdBy,
      createdAt: new Date(),
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'FILE_TOO_LARGE' || error.message === 'UNSUPPORTED_FILE_TYPE')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addOrderDeliverableLink(input: {
  orderCode: string;
  title: string;
  downloadUrl: string;
  note?: string;
}): Promise<OrderDeliverable> {
  const orderCode = input.orderCode.trim().toUpperCase();
  const cleanUrl = input.downloadUrl.trim();
  if (!/^BZ-[A-Z0-9]{6}$/.test(orderCode)) {
    throw new Error('Nomor pesanan tidak valid.');
  }
  if (!isSafeHttpUrl(cleanUrl)) {
    throw new Error('Tautan unduh harus diawali https:// atau http://');
  }
  const deliverableId = makeDocId('dlv');
  const path = `orders/${orderCode}/deliverables/${deliverableId}`;
  try {
    const cleanTitle = input.title.trim().slice(0, 140) || 'Tautan Unduhan';
    const cleanNote = (input.note || '').trim().slice(0, 500);
    const createdBy = (auth.currentUser?.email || 'owner').slice(0, 160);

    await setDoc(doc(db, 'orders', orderCode, 'deliverables', deliverableId), {
      orderCode,
      title: cleanTitle,
      kind: 'link',
      downloadUrl: cleanUrl.slice(0, 1000),
      note: cleanNote,
      createdBy,
      createdAt: serverTimestamp(),
    });

    await logActivity(
      'ADD_DELIVERABLE_LINK',
      `Tautan unduhan "${cleanTitle}" ditambahkan untuk pesanan ${orderCode}.`,
      'order',
      orderCode
    );

    return {
      id: deliverableId,
      orderCode,
      title: cleanTitle,
      kind: 'link',
      downloadUrl: cleanUrl.slice(0, 1000),
      note: cleanNote,
      createdBy,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteOrderDeliverable(
  orderCode: string,
  deliverableId: string,
  title: string
): Promise<void> {
  const code = orderCode.trim().toUpperCase();
  const path = `orders/${code}/deliverables/${deliverableId}`;
  try {
    await deleteDoc(doc(db, 'orders', code, 'deliverables', deliverableId));
    await logActivity(
      'DELETE_DELIVERABLE',
      `File hasil "${title}" dihapus dari pesanan ${code}.`,
      'order',
      code
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function downloadDeliverableFile(deliverable: OrderDeliverable): void {
  if (deliverable.kind !== 'file' || !deliverable.fileDataBase64) return;
  const binary = atob(deliverable.fileDataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const lowerMime = (deliverable.mimeType || '').toLowerCase();
  const unsafeInline =
    lowerMime.includes('html') ||
    lowerMime.includes('svg') ||
    lowerMime.includes('javascript');
  const safeMime = unsafeInline || !deliverable.mimeType ? 'application/octet-stream' : deliverable.mimeType;
  const safeName = (deliverable.fileName || deliverable.title || 'file-hasil')
    .replace(/[\\/\0\r\n"<>|:*?]+/g, '_')
    .slice(0, 160);
  const blob = new Blob([bytes], { type: safeMime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Clothing Rentals Management (Admin Only) ----------
export async function fetchAllRentalsAdmin(): Promise<ClothingRental[]> {
  const path = 'rentals';
  try {
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        rentalCode: String(data.rentalCode || ''),
        customerName: String(data.customerName || ''),
        customerPhone: String(data.customerPhone || ''),
        productId: data.productId ? String(data.productId) : '',
        productName: String(data.productName || ''),
        size: String(data.size || 'All Size'),
        quantity: Number(data.quantity || 1),
        startDate: String(data.startDate || ''),
        endDate: String(data.endDate || ''),
        rentalPrice: Number(data.rentalPrice || 0),
        depositAmount: Number(data.depositAmount || 0),
        depositStatus: (data.depositStatus as DepositStatus) || 'held',
        status: (data.status as RentalStatus) || 'booked',
        notes: data.notes ? String(data.notes) : '',
        actualReturnDate: data.actualReturnDate ? String(data.actualReturnDate) : '',
        lateDays: typeof data.lateDays === 'number' ? Math.max(0, Math.round(data.lateDays)) : undefined,
        lateFeeAmount:
          typeof data.lateFeeAmount === 'number'
            ? Math.max(0, Math.round(data.lateFeeAmount))
            : undefined,
        lateFeeRateApplied:
          typeof data.lateFeeRateApplied === 'number'
            ? Math.max(0, Math.round(data.lateFeeRateApplied))
            : undefined,
        lateFeePaid: Boolean(data.lateFeePaid),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRentalAdmin(
  input: Omit<ClothingRental, 'id' | 'rentalCode' | 'createdAt' | 'updatedAt'>,
  existing?: Pick<ClothingRental, 'id' | 'rentalCode'>
): Promise<string> {
  const id = existing?.id || makeDocId('rnt');
  const rentalCode = existing?.rentalCode || generateRentalCode();
  const path = `rentals/${id}`;
  try {
    const payload = {
      rentalCode,
      customerName: input.customerName.trim().slice(0, 120),
      customerPhone: input.customerPhone.trim().slice(0, 30),
      productId: (input.productId || '').trim().slice(0, 128),
      productName: input.productName.trim().slice(0, 120),
      size: input.size.trim().slice(0, 30) || 'All Size',
      quantity: Math.min(500, Math.max(1, Math.round(Number(input.quantity) || 1))),
      startDate: input.startDate.trim(),
      endDate: input.endDate.trim(),
      rentalPrice: Math.max(0, Math.round(Number(input.rentalPrice) || 0)),
      depositAmount: Math.max(0, Math.round(Number(input.depositAmount) || 0)),
      depositStatus: input.depositStatus,
      status: input.status,
      notes: (input.notes || '').trim().slice(0, 500),
      actualReturnDate: (input.actualReturnDate || '').trim(),
      lateDays: Math.min(3650, Math.max(0, Math.round(Number(input.lateDays) || 0))),
      lateFeeAmount: Math.min(
        1_000_000_000,
        Math.max(0, Math.round(Number(input.lateFeeAmount) || 0))
      ),
      lateFeeRateApplied: Math.min(
        100_000_000,
        Math.max(0, Math.round(Number(input.lateFeeRateApplied) || 0))
      ),
      lateFeePaid: Boolean(input.lateFeePaid),
      updatedAt: serverTimestamp(),
    };
    if (existing) {
      await updateDoc(doc(db, 'rentals', id), payload);
      await logActivity(
        'UPDATE_RENTAL',
        `Data sewa ${rentalCode} (${payload.productName}) diperbarui.`,
        'rental',
        id
      );
    } else {
      await setDoc(doc(db, 'rentals', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      await logActivity(
        'CREATE_RENTAL',
        `Booking sewa baru ${rentalCode} (${payload.productName}) dicatat.`,
        'rental',
        id
      );
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateRentalQuickStatusAdmin(
  rental: ClothingRental,
  patch: {
    status?: RentalStatus;
    depositStatus?: DepositStatus;
    actualReturnDate?: string;
    lateDays?: number;
    lateFeeAmount?: number;
    lateFeeRateApplied?: number;
    lateFeePaid?: boolean;
  }
): Promise<void> {
  const path = `rentals/${rental.id}`;
  try {
    await updateDoc(doc(db, 'rentals', rental.id), {
      rentalCode: rental.rentalCode,
      customerName: rental.customerName.trim().slice(0, 120),
      customerPhone: rental.customerPhone.trim().slice(0, 30),
      productId: (rental.productId || '').trim().slice(0, 128),
      productName: rental.productName.trim().slice(0, 120),
      size: rental.size.trim().slice(0, 30) || 'All Size',
      quantity: Math.min(500, Math.max(1, Math.round(rental.quantity || 1))),
      startDate: rental.startDate,
      endDate: rental.endDate,
      rentalPrice: Math.max(0, Math.round(rental.rentalPrice || 0)),
      depositAmount: Math.max(0, Math.round(rental.depositAmount || 0)),
      status: patch.status ?? rental.status,
      depositStatus: patch.depositStatus ?? rental.depositStatus,
      notes: (rental.notes || '').trim().slice(0, 500),
      actualReturnDate: (patch.actualReturnDate ?? rental.actualReturnDate ?? '').trim(),
      lateDays: Math.min(
        3650,
        Math.max(0, Math.round(patch.lateDays ?? rental.lateDays ?? 0))
      ),
      lateFeeAmount: Math.min(
        1_000_000_000,
        Math.max(0, Math.round(patch.lateFeeAmount ?? rental.lateFeeAmount ?? 0))
      ),
      lateFeeRateApplied: Math.min(
        100_000_000,
        Math.max(0, Math.round(patch.lateFeeRateApplied ?? rental.lateFeeRateApplied ?? 0))
      ),
      lateFeePaid: patch.lateFeePaid ?? Boolean(rental.lateFeePaid),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      'UPDATE_RENTAL_STATUS',
      `Status sewa ${rental.rentalCode} diperbarui.`,
      'rental',
      rental.id
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRentalAdmin(rental: ClothingRental): Promise<void> {
  const path = `rentals/${rental.id}`;
  try {
    await deleteDoc(doc(db, 'rentals', rental.id));
    await logActivity('DELETE_RENTAL', `Data sewa ${rental.rentalCode} dihapus.`, 'rental', rental.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function toLocalIsoDate(date?: Date | null): string {
  const d = date && !Number.isNaN(date.getTime()) ? date : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function addLocalDays(baseDate: Date, days: number): Date {
  const d = new Date(baseDate.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Automatically records any storefront checkout order containing clothing rental
 * items into the admin-only `/rentals` collection so Sewa Baju bookings and
 * transaction history stay in sync without exposing `/rentals` to public writes.
 */
export async function syncOrderRentalsAdmin(
  orders: Order[],
  existingRentals: ClothingRental[],
  products: Product[]
): Promise<ClothingRental[]> {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const existingKeys = new Set<string>();
  for (const r of existingRentals) {
    const matchedCode = r.notes?.match(/\b(BZ-[A-Z0-9]{6})\b/)?.[1];
    if (matchedCode) {
      existingKeys.add(`${matchedCode}::${r.productId || r.productName.toLowerCase()}`);
    }
  }

  const created: ClothingRental[] = [];
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    for (const item of order.items) {
      const prod = productMap.get(item.productId);
      const isRental =
        item.type === 'physical' &&
        (prod
          ? `${prod.name} ${prod.categoryId || ''} ${prod.categoryName || ''}`.toLowerCase()
          : item.name.toLowerCase()
        ).match(/sewa|baju|kostum|kebaya|gaun|tuxedo|\bjas\b/);
      if (!isRental) continue;

      const dedupeKey = `${order.orderCode}::${item.productId || item.name.toLowerCase()}`;
      if (existingKeys.has(dedupeKey)) continue;
      existingKeys.add(dedupeKey);

      const start = order.createdAt && !Number.isNaN(order.createdAt.getTime())
        ? order.createdAt
        : new Date();
      const startDate = toLocalIsoDate(start);
      const endDate = toLocalIsoDate(addLocalDays(start, 3));
      const rentalId = makeDocId('rnt');
      const rentalCode = generateRentalCode();
      const mappedStatus: RentalStatus =
        order.status === 'completed'
          ? 'returned'
          : order.status === 'processing'
          ? 'picked_up'
          : 'booked';
      const mappedDeposit: DepositStatus = mappedStatus === 'returned' ? 'returned' : 'held';
      const noteParts = [`Ref Pesanan: ${order.orderCode}`];
      if (order.notes?.trim()) noteParts.push(order.notes.trim());
      const combinedNotes = noteParts.join(' · ').slice(0, 500);
      const totalRentalPrice = Math.max(0, Math.round(item.price * item.quantity));

      try {
        await setDoc(doc(db, 'rentals', rentalId), {
          rentalCode,
          customerName: order.customerName.trim().slice(0, 120) || 'Pelanggan',
          customerPhone: order.customerPhone.trim().slice(0, 30),
          productId: (item.productId || '').trim().slice(0, 128),
          productName: item.name.trim().slice(0, 120) || 'Produk Sewa',
          size: 'All Size',
          quantity: Math.min(500, Math.max(1, Math.round(item.quantity || 1))),
          startDate,
          endDate,
          rentalPrice: totalRentalPrice,
          depositAmount: 0,
          depositStatus: mappedDeposit,
          status: mappedStatus,
          notes: combinedNotes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        created.push({
          id: rentalId,
          rentalCode,
          customerName: order.customerName.trim().slice(0, 120) || 'Pelanggan',
          customerPhone: order.customerPhone.trim().slice(0, 30),
          productId: item.productId || '',
          productName: item.name.trim().slice(0, 120) || 'Produk Sewa',
          size: 'All Size',
          quantity: Math.min(500, Math.max(1, Math.round(item.quantity || 1))),
          startDate,
          endDate,
          rentalPrice: totalRentalPrice,
          depositAmount: 0,
          depositStatus: mappedDeposit,
          status: mappedStatus,
          notes: combinedNotes,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await logActivity(
          'AUTO_SYNC_RENTAL',
          `Transaksi sewa ${order.orderCode} (${item.name}) dicatat otomatis ke Sewa Baju (${rentalCode}).`,
          'rental',
          rentalId
        );
      } catch {
        // Keep admin dashboard loading even if a single legacy order fails validation
        if (import.meta.env.DEV) {
          console.warn('Auto rental sync skipped for an order item.');
        }
      }
    }
  }

  return created.length > 0 ? [...created, ...existingRentals] : existingRentals;
}

// ---------- Verified Post-Order Product Reviews ----------
export function maskReviewerName(rawName?: string): string {
  const clean = (rawName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Pembeli Terverifikasi';
  const parts = clean.split(' ');
  const first = parts[0].slice(0, 24);
  if (parts.length === 1) return first;
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return lastInitial ? `${first} ${lastInitial}.`.slice(0, 60) : first;
}

export async function fetchOrderReviews(rawOrderCode: string): Promise<ProductReview[]> {
  const orderCode = rawOrderCode.trim().toUpperCase();
  if (!/^BZ-[A-Z0-9]{6}$/.test(orderCode)) return [];
  const path = `orders/${orderCode}/reviews`;
  try {
    const snap = await getDocs(query(collection(db, 'orders', orderCode, 'reviews'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        orderCode: String(data.orderCode || orderCode),
        productId: String(data.productId || d.id),
        productName: String(data.productName || 'Produk'),
        reviewerName: String(data.reviewerName || 'Pembeli Terverifikasi'),
        rating: Number(data.rating || 5),
        comment: data.comment ? String(data.comment) : '',
        synced: Boolean(data.synced),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitOrderProductReview(input: {
  orderCode: string;
  productId: string;
  productName: string;
  customerName: string;
  rating: number;
  comment?: string;
}): Promise<ProductReview> {
  const orderCode = input.orderCode.trim().toUpperCase();
  const productId = input.productId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!/^BZ-[A-Z0-9]{6}$/.test(orderCode) || !productId) {
    throw new Error('Data pesanan atau produk tidak valid.');
  }
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 0)));
  const cleanComment = (input.comment || '').trim().slice(0, 400);
  const reviewerName = maskReviewerName(input.customerName);
  const productName = (input.productName || 'Produk').trim().slice(0, 120) || 'Produk';
  const path = `orders/${orderCode}/reviews/${productId}`;
  try {
    await setDoc(doc(db, 'orders', orderCode, 'reviews', productId), {
      orderCode,
      productId,
      productName,
      reviewerName,
      rating: cleanRating,
      ...(cleanComment ? { comment: cleanComment } : {}),
      synced: false,
      createdAt: serverTimestamp(),
    });
    return {
      id: productId,
      orderCode,
      productId,
      productName,
      reviewerName,
      rating: cleanRating,
      comment: cleanComment,
      synced: false,
      createdAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchPublicProductReviews(productId: string): Promise<PublicProductReview[]> {
  const cleanId = productId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!cleanId) return [];
  const path = `products/${cleanId}/reviews`;
  try {
    // Explicit range filter matches Firestore rule (`rating >= 1 && rating <= 5`)
    const q = query(
      collection(db, 'products', cleanId, 'reviews'),
      where('rating', '>=', 1),
      where('rating', '<=', 5),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          productId: String(data.productId || cleanId),
          reviewerName: String(data.reviewerName || 'Pembeli Terverifikasi'),
          rating: Number(data.rating || 5),
          comment: data.comment ? String(data.comment) : '',
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Syncs verified buyer reviews submitted under completed orders into public
 * sanitized product review subcollections (without orderCode or PII) and
 * updates each product's average rating & reviewCount.
 */
export async function syncOrderReviewsAdmin(
  orders: Order[],
  products: Product[]
): Promise<{ syncedCount: number }> {
  const completedOrders = orders.filter((o) => o.status === 'completed');
  if (completedOrders.length === 0) return { syncedCount: 0 };

  const productMap = new Map(products.map((p) => [p.id, p]));
  const touchedProductIds = new Set<string>();
  let syncedCount = 0;

  for (const order of completedOrders.slice(0, 50)) {
    try {
      const reviewsSnap = await getDocs(
        query(collection(db, 'orders', order.orderCode, 'reviews'), limit(30))
      );
      for (const rDoc of reviewsSnap.docs) {
        const data = rDoc.data();
        if (data.synced === true) continue;
        const productId = String(data.productId || rDoc.id);
        if (!productMap.has(productId)) continue;
        const rating = Math.min(5, Math.max(1, Math.round(Number(data.rating) || 0)));
        if (rating < 1) continue;
        const reviewerName = String(data.reviewerName || 'Pembeli Terverifikasi').slice(0, 60);
        const comment = data.comment ? String(data.comment).trim().slice(0, 400) : '';
        const publicReviewId = makeDocId('rev');

        const batch = writeBatch(db);
        batch.set(doc(db, 'products', productId, 'reviews', publicReviewId), {
          productId,
          reviewerName,
          rating,
          ...(comment ? { comment } : {}),
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'orders', order.orderCode, 'reviews', rDoc.id), {
          synced: true,
        });
        await batch.commit();
        touchedProductIds.add(productId);
        syncedCount += 1;
      }
    } catch {
      if (import.meta.env.DEV) {
        console.warn('Review sync skipped for order:', order.orderCode);
      }
    }
  }

  for (const productId of touchedProductIds) {
    try {
      const publicReviews = await fetchPublicProductReviews(productId);
      if (publicReviews.length === 0) continue;
      const sum = publicReviews.reduce((acc, item) => acc + item.rating, 0);
      const avg = Math.round((sum / publicReviews.length) * 10) / 10;
      await updateDoc(doc(db, 'products', productId), {
        rating: avg,
        reviewCount: publicReviews.length,
        updatedAt: serverTimestamp(),
      });
    } catch {
      if (import.meta.env.DEV) {
        console.warn('Product rating update skipped:', productId);
      }
    }
  }

  return { syncedCount };
}

// ---------- Hero Banner Carousel (up to 5 separate docs under storeSettings/default/banners) ----------
export const MAX_HERO_BANNERS = 5;

export async function fetchHeroBanners(): Promise<HeroBannerSlide[]> {
  const path = 'storeSettings/default/banners';
  try {
    const q = query(
      collection(db, 'storeSettings', 'default', 'banners'),
      orderBy('sortOrder', 'asc'),
      limit(MAX_HERO_BANNERS)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawUrl = String(data.imageUrl || '').trim();
      const normalizedUrl =
        rawUrl === OLD_HERO_BANNER_PATH ? DEFAULT_STORE_SETTINGS.bannerUrl : rawUrl;
      return {
        id: d.id,
        imageUrl: normalizedUrl,
        altText: data.altText ? String(data.altText) : '',
        sortOrder: Number(data.sortOrder ?? 0),
        active: data.active !== false,
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveHeroBanners(
  slides: Array<{ id?: string; imageUrl: string; altText?: string; active?: boolean }>
): Promise<HeroBannerSlide[]> {
  const path = 'storeSettings/default/banners';
  const cleaned = slides
    .map((s) => ({
      imageUrl: (s.imageUrl || '').trim().slice(0, 450_000),
      altText: (s.altText || '').trim().slice(0, 120),
      active: s.active !== false,
    }))
    .filter((s) => Boolean(s.imageUrl))
    .slice(0, MAX_HERO_BANNERS);

  try {
    // Write each slide as its own document (keeps every doc well below Firestore's 1 MB limit)
    const saved: HeroBannerSlide[] = [];
    for (let i = 0; i < MAX_HERO_BANNERS; i++) {
      const docId = `banner-${i + 1}`;
      const docRef = doc(db, 'storeSettings', 'default', 'banners', docId);
      const slide = cleaned[i];
      if (slide) {
        const payload: Record<string, unknown> = {
          imageUrl: slide.imageUrl,
          sortOrder: i,
          active: slide.active,
          updatedAt: serverTimestamp(),
        };
        if (slide.altText) payload.altText = slide.altText;
        await setDoc(docRef, payload);
        saved.push({
          id: docId,
          imageUrl: slide.imageUrl,
          altText: slide.altText,
          sortOrder: i,
          active: slide.active,
          updatedAt: new Date(),
        });
      } else {
        await deleteDoc(docRef);
      }
    }
    await logActivity(
      'UPDATE_HERO_BANNERS',
      `Carousel banner beranda diperbarui (${saved.length} slide).`,
      'storeSettings',
      'banners'
    );
    return saved;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}




