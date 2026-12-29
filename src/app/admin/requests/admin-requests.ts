import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  CustomRequest,
  CustomRequestService,
  REQUEST_STATUSES,
  RequestStatus,
} from '../../custom-request.service';
import { orderRef } from '../../order.service';

type StatusFilter = 'open' | 'all' | RequestStatus;

const OPEN: RequestStatus[] = ['new', 'quoted', 'accepted'];

/** What the "next step" button moves a request to. */
const NEXT: Partial<Record<RequestStatus, RequestStatus>> = {
  new: 'quoted',
  quoted: 'accepted',
  accepted: 'done',
};

const REFRESH_EVERY_MS = 60_000;

@Component({
  selector: 'app-admin-requests',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-requests.html',
  styleUrls: ['../admin-shared.css', '../orders/admin-orders.css', './admin-requests.css'],
})
export class AdminRequests implements OnInit {
  private readonly service = inject(CustomRequestService);
  private readonly destroyRef = inject(DestroyRef);

  readonly statuses = REQUEST_STATUSES;
  readonly ref = orderRef;

  readonly requests = signal<CustomRequest[]>([]);
  readonly loading = signal(false);
  readonly listError = signal('');
  readonly filter = signal<StatusFilter>('open');
  readonly search = signal('');
  readonly lastUpdated = signal<Date | null>(null);
  readonly photoOpen = signal<string | null>(null);

  readonly confirmDelete = signal<CustomRequest | null>(null);
  readonly deleting = signal(false);
  readonly toast = signal('');
  private toastTimer?: ReturnType<typeof setTimeout>;

  readonly counts = computed(() => {
    const c: Record<string, number> = { all: 0, open: 0 };
    for (const s of REQUEST_STATUSES) c[s.value] = 0;
    for (const r of this.requests()) {
      c['all']++;
      c[r.status]++;
      if (OPEN.includes(r.status)) c['open']++;
    }
    return c;
  });

  readonly visibleRequests = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase().replace(/^#/, '');
    return this.requests().filter((r) => {
      if (f === 'open' && !OPEN.includes(r.status)) return false;
      if (f !== 'open' && f !== 'all' && r.status !== f) return false;
      return !q || `${orderRef(r.id)} ${r.customerName} ${r.customerPhone} ${r.description}`.toLowerCase().includes(q);
    });
  });

  ngOnInit(): void {
    this.load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.load(true);
    }, REFRESH_EVERY_MS);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  async load(quiet = false): Promise<void> {
    if (!quiet) this.loading.set(true);
    this.listError.set('');
    const before = new Set(this.requests().map((r) => r.id));
    try {
      const list = await this.service.list();
      const fresh = before.size ? list.filter((r) => !before.has(r.id)).length : 0;
      this.requests.set(list);
      this.lastUpdated.set(new Date());
      if (fresh) this.showToast(fresh === 1 ? '1 new request!' : `${fresh} new requests!`);
    } catch (err: any) {
      if (!quiet) this.listError.set(err?.message || 'Could not load requests.');
    } finally {
      this.loading.set(false);
    }
  }

  statusLabel(s: RequestStatus): string {
    return REQUEST_STATUSES.find((x) => x.value === s)?.label ?? s;
  }

  nextStatus(r: CustomRequest): RequestStatus | undefined {
    return NEXT[r.status];
  }

  async setStatus(r: CustomRequest, status: RequestStatus): Promise<void> {
    if (r.status === status) return;
    const previous = r.status;
    this.patchLocal(r.id, { status });
    try {
      await this.service.setStatus(r.id, status);
      this.showToast(`#${orderRef(r.id)} → ${this.statusLabel(status)}`);
    } catch (err: any) {
      this.patchLocal(r.id, { status: previous });
      this.showToast(`Could not update: ${err?.message || 'unknown error'}`);
    }
  }

  async saveNote(r: CustomRequest, note: string): Promise<void> {
    const adminNote = note.trim();
    if (adminNote === r.adminNote) return;
    const previous = r.adminNote;
    this.patchLocal(r.id, { adminNote });
    try {
      await this.service.setAdminNote(r.id, adminNote);
      this.showToast('Note saved');
    } catch (err: any) {
      this.patchLocal(r.id, { adminNote: previous });
      this.showToast(`Could not save the note: ${err?.message || 'unknown error'}`);
    }
  }

  async doDelete(): Promise<void> {
    const r = this.confirmDelete();
    if (!r) return;
    this.deleting.set(true);
    try {
      await this.service.remove(r);
      this.requests.update((list) => list.filter((x) => x.id !== r.id));
      this.confirmDelete.set(null);
      this.showToast(`Request #${orderRef(r.id)} deleted`);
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

  private patchLocal(id: string, patch: Partial<CustomRequest>): void {
    this.requests.update((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  private showToast(message: string): void {
    this.toast.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 3200);
  }
}
