import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';

export type OrderStatus = 'new' | 'confirmed' | 'printing' | 'shipped' | 'delivered' | 'cancelled';

/** The order steps, in order, with the labels shown in the admin. */
export const ORDER_STATUSES: { value: OrderStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'printing', label: 'Printing' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
  productId: string | null;
  productName: string;
  color: string;
  quantity: number;
  unitPrice: number;
  total: number;
  status: OrderStatus;
  adminNote: string;
}

/** What the shop sends; price and product name are filled in by the database. */
export interface NewOrder {
  id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
  productId: string;
  color: string;
  quantity: number;
}

/** Short reference customers and the admin can quote, e.g. "A1B2C3D4". */
export const orderRef = (id: string): string => id.replace(/-/g, '').slice(0, 8).toUpperCase();

/** An error the database raised on purpose (sold out, wrong colour…), safe to show the customer. */
export class OrderRejectedError extends Error {}

interface OrderRow {
  id: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  notes: string;
  product_id: string | null;
  product_name: string;
  color: string;
  quantity: number;
  unit_price: number | string;
  total: number | string;
  status: OrderStatus;
  admin_note: string;
}

const fromRow = (r: OrderRow): Order => ({
  id: r.id,
  createdAt: r.created_at,
  customerName: r.customer_name,
  customerPhone: r.customer_phone,
  customerAddress: r.customer_address,
  notes: r.notes,
  productId: r.product_id,
  productName: r.product_name,
  color: r.color,
  quantity: r.quantity,
  unitPrice: Number(r.unit_price),
  total: Number(r.total),
  status: r.status,
  adminNote: r.admin_note,
});

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly supabase = inject(SupabaseService);
  readonly configured = this.supabase.configured;

  /** Saves a customer's order. Visitors can add orders but never read them back. */
  async place(order: NewOrder): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('orders').insert({
      id: order.id,
      customer_name: order.customerName.trim().slice(0, 100),
      customer_phone: order.customerPhone.trim().slice(0, 40),
      customer_address: order.customerAddress.trim().slice(0, 500),
      notes: order.notes.trim().slice(0, 1000),
      product_id: order.productId,
      color: order.color,
      quantity: order.quantity,
    });
    if (error) {
      // P0001 = a message raised by our own checks in supabase/setup.sql.
      if (error.code === 'P0001') throw new OrderRejectedError(error.message);
      throw error;
    }
  }

  // ---------- Admin only ----------

  async list(limit = 1000): Promise<Order[]> {
    const sb = await this.supabase.client();
    const { data, error } = await sb
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as OrderRow[]).map(fromRow);
  }

  async setStatus(id: string, status: OrderStatus): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('orders').update({ status }).eq('id', id);
    if (error) throw error;
  }

  async setAdminNote(id: string, adminNote: string): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('orders').update({ admin_note: adminNote }).eq('id', id);
    if (error) throw error;
  }

  async remove(id: string): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('orders').delete().eq('id', id);
    if (error) throw error;
  }

  /** Number of orders per product (cancelled ones don't count), for the products list. */
  async countsByProduct(): Promise<Record<string, number>> {
    const sb = await this.supabase.client();
    const { data, error } = await sb.from('orders').select('product_id, status').neq('status', 'cancelled');
    if (error) throw error;
    const counts: Record<string, number> = {};
    for (const r of data as { product_id: string | null }[]) {
      if (r.product_id) counts[r.product_id] = (counts[r.product_id] ?? 0) + 1;
    }
    return counts;
  }
}
