import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CURRENCY } from '../../products';
import { ORDER_STATUSES, Order, OrderService, OrderStatus, orderRef } from '../../order.service';

type StatusFilter = 'active' | 'all' | OrderStatus;

const ACTIVE: OrderStatus[] = ['new', 'confirmed', 'printing', 'shipped'];

/** What the "next step" button moves an order to. */
const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  new: 'confirmed',
  confirmed: 'printing',
  printing: 'shipped',
  shipped: 'delivered',
};

const REFRESH_EVERY_MS = 60_000;

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-orders.html',
  styleUrls: ['../admin-shared.css', './admin-orders.css'],
})
export class AdminOrders implements OnInit {
  private readonly service = inject(OrderService);
  private readonly destroyRef = inject(DestroyRef);

  readonly currency = CURRENCY;
  readonly statuses = ORDER_STATUSES;
  readonly orderRef = orderRef;

  readonly orders = signal<Order[]>([]);
  readonly loading = signal(false);
  readonly listError = signal('');
  readonly filter = signal<StatusFilter>('active');
  readonly search = signal('');
  readonly lastUpdated = signal<Date | null>(null);

  readonly confirmDelete = signal<Order | null>(null);
  readonly deleting = signal(false);
  readonly toast = signal('');
  private toastTimer?: ReturnType<typeof setTimeout>;

  readonly counts = computed(() => {
    const c: Record<string, number> = { all: 0, active: 0 };
    for (const s of ORDER_STATUSES) c[s.value] = 0;
    for (const o of this.orders()) {
      c['all']++;
      c[o.status]++;
      if (ACTIVE.includes(o.status)) c['active']++;
    }
    return c;
  });

  readonly stats = computed(() => {
    const now = new Date();
    const monthOrders = this.orders().filter((o) => {
      const d = new Date(o.createdAt);
      return o.status !== 'cancelled' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const c = this.counts();
    return {
      new: c['new'],
      inProgress: c['confirmed'] + c['printing'] + c['shipped'],
      delivered: c['delivered'],
      monthOrders: monthOrders.length,
      monthRevenue: monthOrders.reduce((sum, o) => sum + o.total, 0),
    };
  });

  readonly visibleOrders = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.orders().filter((o) => {
      if (f === 'active' && !ACTIVE.includes(o.status)) return false;
      if (f !== 'active' && f !== 'all' && o.status !== f) return false;
      if (!q) return true;
      return `${orderRef(o.id)} ${o.customerName} ${o.customerPhone} ${o.productName} ${o.customerAddress}`
        .toLowerCase()
        .includes(q.replace(/^#/, ''));
    });
  });

  ngOnInit(): void {
    this.load();
    // Check for new orders every minute while this tab is open.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.load(true);
    }, REFRESH_EVERY_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  async load(quiet = false): Promise<void> {
    if (!quiet) this.loading.set(true);
    this.listError.set('');
    const before = new Set(this.orders().map((o) => o.id));
    try {
      const list = await this.service.list();
      const fresh = before.size ? list.filter((o) => !before.has(o.id)).length : 0;
      this.orders.set(list);
      this.lastUpdated.set(new Date());
      if (fresh) this.showToast(fresh === 1 ? '1 new order!' : `${fresh} new orders!`);
    } catch (err: any) {
      if (!quiet) this.listError.set(err?.message || 'Could not load orders.');
    } finally {
      this.loading.set(false);
    }
  }

  statusLabel(s: OrderStatus): string {
    return ORDER_STATUSES.find((x) => x.value === s)?.label ?? s;
  }

  nextStatus(o: Order): OrderStatus | undefined {
    return NEXT[o.status];
  }

  async setStatus(o: Order, status: OrderStatus): Promise<void> {
    if (o.status === status) return;
    const previous = o.status;
    this.patchLocal(o.id, { status });
    try {
      await this.service.setStatus(o.id, status);
      this.showToast(`#${orderRef(o.id)} → ${this.statusLabel(status)}`);
    } catch (err: any) {
      this.patchLocal(o.id, { status: previous });
      this.showToast(`Could not update: ${err?.message || 'unknown error'}`);
    }
  }

  async saveNote(o: Order, note: string): Promise<void> {
    const adminNote = note.trim();
    if (adminNote === o.adminNote) return;
    const previous = o.adminNote;
    this.patchLocal(o.id, { adminNote });
    try {
      await this.service.setAdminNote(o.id, adminNote);
      this.showToast('Note saved');
    } catch (err: any) {
      this.patchLocal(o.id, { adminNote: previous });
      this.showToast(`Could not save the note: ${err?.message || 'unknown error'}`);
    }
  }

  async doDelete(): Promise<void> {
    const o = this.confirmDelete();
    if (!o) return;
    this.deleting.set(true);
    try {
      await this.service.remove(o.id);
      this.orders.update((list) => list.filter((x) => x.id !== o.id));
      this.confirmDelete.set(null);
      this.showToast(`Order #${orderRef(o.id)} deleted`);
    } catch (err: any) {
      this.showToast(`Could not delete: ${err?.message || 'unknown error'}`);
    } finally {
      this.deleting.set(false);
    }
  }

  /** Phone number as digits for WhatsApp; Tunisian numbers without a country code get +216. */
  whatsappNumber(phone: string): string {
    const digits = phone.replace(/\D/g, '').replace(/^00/, '');
    return digits.length === 8 ? `216${digits}` : digits;
  }

  timeAgo(iso: string): string {
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins} min ago`;
    const hours = Math.round(mins / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.round(hours / 24);
    return days === 1 ? 'yesterday' : `${days} days ago`;
  }

  private patchLocal(id: string, patch: Partial<Order>): void {
    this.orders.update((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  private showToast(message: string): void {
    this.toast.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 3200);
  }
}
