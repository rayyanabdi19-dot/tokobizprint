import { relations } from 'drizzle-orm';
import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  customerKey: text('customer_key').notNull().unique(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  address: text('address').notNull().default(''),
  orderCount: integer('order_count').notNull().default(0),
  totalSpent: integer('total_spent').notNull().default(0),
  lastOrderCode: text('last_order_code').notNull().default(''),
  lastOrderAt: timestamp('last_order_at'),
  syncedByUserId: integer('synced_by_user_id')
    .references(() => users.id)
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderRecords = pgTable('order_records', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  customerId: integer('customer_id')
    .references(() => customers.id)
    .notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerAddress: text('customer_address').notNull().default(''),
  channel: text('channel').notNull(),
  status: text('status').notNull(),
  paymentStatus: text('payment_status').notNull(),
  totalAmount: integer('total_amount').notNull(),
  itemCount: integer('item_count').notNull(),
  notes: text('notes').notNull().default(''),
  itemsJson: jsonb('items_json').notNull(),
  orderedAt: timestamp('ordered_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  customers: many(customers),
}));

export const customersRelations = relations(customers, ({ one, many }) => ({
  syncedBy: one(users, {
    fields: [customers.syncedByUserId],
    references: [users.id],
  }),
  orders: many(orderRecords),
}));

export const orderRecordsRelations = relations(orderRecords, ({ one }) => ({
  customer: one(customers, {
    fields: [orderRecords.customerId],
    references: [customers.id],
  }),
}));
