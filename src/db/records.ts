import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { customers, orderRecords, users } from './schema.ts';
import { decryptPii, deriveCustomerLookupKey, encryptPii, isFieldEncryptionConfigured } from '../lib/piiCrypto.ts';

export interface SyncOrderItemInput {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  type: 'physical' | 'digital' | 'service';
}

export interface SyncOrderInput {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  channel: 'direct' | 'whatsapp';
  status: string;
  paymentStatus: string;
  totalAmount: number;
  itemCount: number;
  notes?: string;
  items: SyncOrderItemInput[];
  createdAt?: string | null;
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const [row] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName || null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Gagal memproses akun pada database.', { cause: error });
  }
}

export async function syncOrdersToSql(userId: number, inputOrders: SyncOrderInput[]) {
  try {
    const grouped = new Map<
      string,
      {
        customerKey: string;
        name: string;
        phone: string;
        address: string;
        orderCount: number;
        totalSpent: number;
        lastOrderCode: string;
        lastOrderAt: Date | null;
        orders: SyncOrderInput[];
      }
    >();

    for (const order of inputOrders) {
      const digits = order.customerPhone.replace(/[^\d]/g, '');
      const rawKey = (digits || order.customerName.trim().toLowerCase()).slice(0, 80);
      const customerKey = deriveCustomerLookupKey(rawKey);
      if (!customerKey) continue;
      const orderedAt = order.createdAt ? new Date(order.createdAt) : null;
      const safeDate = orderedAt && !Number.isNaN(orderedAt.getTime()) ? orderedAt : null;

      const existing = grouped.get(customerKey);
      if (!existing) {
        grouped.set(customerKey, {
          customerKey,
          name: order.customerName,
          phone: order.customerPhone,
          address: order.customerAddress || '',
          orderCount: 1,
          totalSpent: order.totalAmount,
          lastOrderCode: order.orderCode,
          lastOrderAt: safeDate,
          orders: [order],
        });
      } else {
        existing.orderCount += 1;
        existing.totalSpent += order.totalAmount;
        existing.orders.push(order);
        if (safeDate && (!existing.lastOrderAt || safeDate.getTime() > existing.lastOrderAt.getTime())) {
          existing.lastOrderAt = safeDate;
          existing.lastOrderCode = order.orderCode;
          existing.name = order.customerName;
          if (order.customerAddress) existing.address = order.customerAddress;
        }
      }
    }

    let syncedCustomers = 0;
    let syncedOrders = 0;

    for (const entry of grouped.values()) {
      const encryptedPhone = encryptPii(entry.phone);
      const encryptedAddress = encryptPii(entry.address);

      const [customerRow] = await db
        .insert(customers)
        .values({
          customerKey: entry.customerKey,
          name: entry.name,
          phone: encryptedPhone,
          address: encryptedAddress,
          orderCount: entry.orderCount,
          totalSpent: entry.totalSpent,
          lastOrderCode: entry.lastOrderCode,
          lastOrderAt: entry.lastOrderAt,
          syncedByUserId: userId,
        })
        .onConflictDoUpdate({
          target: customers.customerKey,
          set: {
            name: entry.name,
            phone: encryptedPhone,
            address: encryptedAddress,
            orderCount: entry.orderCount,
            totalSpent: entry.totalSpent,
            lastOrderCode: entry.lastOrderCode,
            lastOrderAt: entry.lastOrderAt,
            syncedByUserId: userId,
            updatedAt: new Date(),
          },
        })
        .returning();

      syncedCustomers += 1;

      for (const order of entry.orders) {
        const orderedAt = order.createdAt ? new Date(order.createdAt) : null;
        const safeDate = orderedAt && !Number.isNaN(orderedAt.getTime()) ? orderedAt : null;
        const encryptedOrderPhone = encryptPii(order.customerPhone);
        const encryptedOrderAddress = encryptPii(order.customerAddress || '');
        const encryptedNotes = encryptPii(order.notes || '');

        await db
          .insert(orderRecords)
          .values({
            orderCode: order.orderCode,
            customerId: customerRow.id,
            customerName: order.customerName,
            customerPhone: encryptedOrderPhone,
            customerAddress: encryptedOrderAddress,
            channel: order.channel,
            status: order.status,
            paymentStatus: order.paymentStatus,
            totalAmount: order.totalAmount,
            itemCount: order.itemCount,
            notes: encryptedNotes,
            itemsJson: order.items,
            orderedAt: safeDate,
          })
          .onConflictDoUpdate({
            target: orderRecords.orderCode,
            set: {
              customerId: customerRow.id,
              customerName: order.customerName,
              customerPhone: encryptedOrderPhone,
              customerAddress: encryptedOrderAddress,
              channel: order.channel,
              status: order.status,
              paymentStatus: order.paymentStatus,
              totalAmount: order.totalAmount,
              itemCount: order.itemCount,
              notes: encryptedNotes,
              itemsJson: order.items,
              orderedAt: safeDate,
              updatedAt: new Date(),
            },
          });

        syncedOrders += 1;
      }
    }

    return {
      syncedCustomers,
      syncedOrders,
      fieldEncryptionActive: isFieldEncryptionConfigured(),
    };
  } catch (error) {
    console.error('Database sync failed:', error);
    throw new Error('Gagal menyinkronkan data ke database SQL.', { cause: error });
  }
}

export async function listSqlCustomers(limitCount = 200) {
  try {
    const rows = await db
      .select({
        id: customers.id,
        customerKey: customers.customerKey,
        name: customers.name,
        phone: customers.phone,
        address: customers.address,
        orderCount: customers.orderCount,
        totalSpent: customers.totalSpent,
        lastOrderCode: customers.lastOrderCode,
        lastOrderAt: customers.lastOrderAt,
        updatedAt: customers.updatedAt,
      })
      .from(customers)
      .orderBy(desc(customers.lastOrderAt), desc(customers.id))
      .limit(Math.min(500, Math.max(1, limitCount)));

    return rows.map((row) => ({
      ...row,
      phone: decryptPii(row.phone),
      address: decryptPii(row.address),
    }));
  } catch (error) {
    console.error('Database customer list query failed:', error);
    throw new Error('Gagal mengambil daftar pelanggan dari database SQL.', { cause: error });
  }
}

export async function getSqlCustomerOrders(customerKeyOrRaw: string) {
  try {
    const lookupKey = customerKeyOrRaw.startsWith('ck_')
      ? customerKeyOrRaw
      : deriveCustomerLookupKey(customerKeyOrRaw);

    const rows = await db
      .select({
        orderCode: orderRecords.orderCode,
        customerName: orderRecords.customerName,
        customerPhone: orderRecords.customerPhone,
        customerAddress: orderRecords.customerAddress,
        channel: orderRecords.channel,
        status: orderRecords.status,
        paymentStatus: orderRecords.paymentStatus,
        totalAmount: orderRecords.totalAmount,
        itemCount: orderRecords.itemCount,
        notes: orderRecords.notes,
        itemsJson: orderRecords.itemsJson,
        orderedAt: orderRecords.orderedAt,
      })
      .from(orderRecords)
      .innerJoin(customers, eq(orderRecords.customerId, customers.id))
      .where(eq(customers.customerKey, lookupKey))
      .orderBy(desc(orderRecords.orderedAt), desc(orderRecords.id))
      .limit(200);

    return rows.map((row) => ({
      ...row,
      customerPhone: decryptPii(row.customerPhone),
      customerAddress: decryptPii(row.customerAddress),
      notes: decryptPii(row.notes),
    }));
  } catch (error) {
    console.error('Database customer orders query failed:', error);
    throw new Error('Gagal mengambil riwayat transaksi dari database SQL.', { cause: error });
  }
}
