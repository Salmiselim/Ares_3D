import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CATEGORIES, CURRENCY, Product, UNIVERSES, emptyProduct, isOnSale } from '../../products';
import { ProductService } from '../../product.service';
import { OrderService } from '../../order.service';
import { DEFAULT_FRAME, FramedImage, ImageFrame, MAX_ZOOM, imageFrame, imageSrc, withFrame } from '../../image-frame';

type ListFilter = 'all' | 'best' | 'hidden' | 'soldout';

/** The product being edited, plus the colours as editable text. */
interface Draft extends Product {
  colorsText: string;
}

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [CommonModule, FormsModule, FramedImage],
  templateUrl: './admin-products.html',
  styleUrls: ['../admin-shared.css'],
})
export class AdminProducts implements OnInit {
  private readonly service = inject(ProductService);
  private readonly orders = inject(OrderService);

  readonly currency = CURRENCY;
  readonly isOnSale = isOnSale;

  // ---------- Product list ----------
  readonly products = signal<Product[]>([]);
  readonly orderCounts = signal<Record<string, number>>({});
  readonly loading = signal(false);
  readonly listError = signal('');
  readonly filter = signal<ListFilter>('all');
  readonly search = signal('');

  readonly stats = computed(() => {
    const all = this.products();
    return {
      total: all.length,
      visible: all.filter((p) => p.isVisible).length,
      best: all.filter((p) => p.isBestSeller).length,
      soldOut: all.filter((p) => !p.inStock).length,
    };
  });

  readonly visibleList = computed(() => {
    const q = this.search().trim().toLowerCase();
    const f = this.filter();
    return this.products().filter((p) => {
      if (f === 'best' && !p.isBestSeller) return false;
      if (f === 'hidden' && p.isVisible) return false;
      if (f === 'soldout' && p.inStock) return false;
      return !q || `${p.name} ${p.category} ${p.universe} ${p.description}`.toLowerCase().includes(q);
    });
  });

  readonly categories = CATEGORIES;
  readonly universes = UNIVERSES;

  /** "keychains" → "Keychains". */
  label(id: string): string {
    return id.charAt(0).toUpperCase() + id.slice(1);
  }

  // ---------- Editor ----------
  readonly draft = signal<Draft | null>(null);
  readonly saving = signal(false);
  readonly uploading = signal(0);
  readonly uploadSlots = computed(() => Array.from({ length: this.uploading() }));
  readonly formError = signal('');
  private removedImages: string[] = [];
  private uploadedImages: string[] = [];

  // ---------- Feedback ----------
  readonly confirmDelete = signal<Product | null>(null);
  readonly deleting = signal(false);
  readonly toast = signal('');
  private toastTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.loadProducts();
  }

  // ---------- List ----------

  async loadProducts(): Promise<void> {
    this.loading.set(true);
    this.listError.set('');
    try {
      const [products, counts] = await Promise.all([
        this.service.list(true),
        this.orders.countsByProduct().catch(() => ({})),
      ]);
      this.products.set(products);
      this.orderCounts.set(counts);
    } catch (err: any) {
      this.listError.set(err?.message || 'Could not load products.');
    } finally {
      this.loading.set(false);
    }
  }

  /** Flips visible / in stock straight from the list. */
  async toggle(p: Product, field: 'isVisible' | 'inStock'): Promise<void> {
    const value = !p[field];
    this.patchLocal(p.id, { [field]: value });
    try {
      await this.service.setField(p.id, field, value);
      const labels = {
        isVisible: value ? 'now shown on the shop' : 'hidden from the shop',
        inStock: value ? 'marked as in stock' : 'marked as sold out',
      };
      this.showToast(`${p.name}: ${labels[field]}`);
    } catch (err: any) {
      this.patchLocal(p.id, { [field]: !value });
      this.showToast(`Could not save: ${err?.message || 'unknown error'}`);
    }
  }

  /** Moves a product up or down in the shop order. */
  async move(p: Product, delta: -1 | 1): Promise<void> {
    const list = [...this.products()];
    const from = list.findIndex((x) => x.id === p.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= list.length) return;
    [list[from], list[to]] = [list[to], list[from]];

    const before = this.products();
    const changed: Product[] = [];
    const renumbered = list.map((x, i) => {
      const sortOrder = (i + 1) * 10;
      if (x.sortOrder === sortOrder) return x;
      const updated = { ...x, sortOrder };
      changed.push(updated);
      return updated;
    });
    this.products.set(renumbered);
    try {
      await Promise.all(changed.map((x) => this.service.setField(x.id, 'sortOrder', x.sortOrder)));
    } catch (err: any) {
      this.products.set(before);
      this.showToast(`Could not reorder: ${err?.message || 'unknown error'}`);
    }
  }

  private patchLocal(id: string, patch: Partial<Product>): void {
    this.products.update((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  // ---------- Editor ----------

  newProduct(): void {
    const last = this.products().reduce((m, p) => Math.max(m, p.sortOrder), 0);
    this.openEditor({ ...emptyProduct(), sortOrder: last + 10 });
  }

  edit(p: Product): void {
    this.openEditor(p);
  }

  private openEditor(p: Product): void {
    this.removedImages = [];
    this.uploadedImages = [];
    this.formError.set('');
    this.draft.set({ ...p, images: [...p.images], colors: [...p.colors], colorsText: p.colors.join(', ') });
  }

  async closeEditor(): Promise<void> {
    // Photos uploaded for a product that was never saved are cleaned up.
    const orphans = this.uploadedImages;
    this.uploadedImages = [];
    this.removedImages = [];
    this.draft.set(null);
    if (orphans.length) await this.service.deleteImages(orphans);
  }

  async onFilesPicked(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    await this.uploadFiles(files);
  }

  async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'));
    await this.uploadFiles(files);
  }

  private async uploadFiles(files: File[]): Promise<void> {
    if (!files.length) return;
    this.formError.set('');
    this.uploading.update((n) => n + files.length);
    await Promise.all(
      files.map(async (file) => {
        try {
          const url = await this.service.uploadImage(file);
          this.uploadedImages.push(url);
          this.draft.update((d) => (d ? { ...d, images: [...d.images, url] } : d));
        } catch (err: any) {
          this.formError.set(`Could not upload ${file.name}: ${err?.message || 'unknown error'}`);
        } finally {
          this.uploading.update((n) => n - 1);
        }
      }),
    );
  }

  removeImage(url: string): void {
    const src = imageSrc(url);
    this.draft.update((d) => (d ? { ...d, images: d.images.filter((u) => u !== url) } : d));
    if (this.uploadedImages.includes(src)) {
      this.uploadedImages = this.uploadedImages.filter((u) => u !== src);
      this.service.deleteImages([src]);
    } else {
      this.removedImages.push(src);
    }
  }

  // ---------- Photo framing (zoom + position) ----------

  readonly maxZoom = MAX_ZOOM;
  /** The photo being framed: its place in the draft and the framing being tried. */
  readonly framing = signal<{ index: number; url: string; frame: ImageFrame } | null>(null);
  readonly framingPreview = computed(() => {
    const f = this.framing();
    return f ? withFrame(f.url, f.frame) : '';
  });
  private dragStart: { x: number; y: number; frame: ImageFrame } | null = null;

  openFraming(index: number): void {
    const url = this.draft()?.images[index];
    if (url) this.framing.set({ index, url, frame: imageFrame(url) });
  }

  setFrame(change: Partial<ImageFrame>): void {
    this.framing.update((f) => (f ? { ...f, frame: { ...f.frame, ...change } } : f));
  }

  resetFrame(): void {
    this.setFrame({ ...DEFAULT_FRAME });
  }

  applyFraming(): void {
    const f = this.framing();
    if (!f) return;
    const url = withFrame(f.url, f.frame);
    this.draft.update((d) => {
      if (!d) return d;
      const images = [...d.images];
      images[f.index] = url;
      return { ...d, images };
    });
    this.framing.set(null);
  }

  onFramePointerDown(event: PointerEvent): void {
    const f = this.framing();
    if (!f) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.dragStart = { x: event.clientX, y: event.clientY, frame: { ...f.frame } };
    event.preventDefault();
  }

  /** Dragging moves the photo under the finger/mouse. */
  onFramePointerMove(event: PointerEvent): void {
    const start = this.dragStart;
    if (!start) return;
    const box = event.currentTarget as HTMLElement;
    const img = box.querySelector('img');
    if (!img?.naturalWidth) return;
    const { width: w, height: h } = box.getBoundingClientRect();
    const ratio = img.naturalWidth / img.naturalHeight;
    const z = start.frame.zoom;
    // Size the photo is drawn at before zooming (cover fills, contain fits).
    const scale = start.frame.fit === 'cover' ? Math.max(w / ratio, h) : Math.min(w / ratio, h);
    const overflowX = scale * ratio - w;
    const overflowY = scale - h;
    // How many pixels the photo moves on screen per 1 % of focus point.
    const perX = (z * overflowX + (z - 1) * w) / 100;
    const perY = (z * overflowY + (z - 1) * h) / 100;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const clamp = (n: number) => Math.min(100, Math.max(0, n));
    this.setFrame({
      x: Math.abs(perX) > 0.01 ? clamp(start.frame.x - dx / perX) : start.frame.x,
      y: Math.abs(perY) > 0.01 ? clamp(start.frame.y - dy / perY) : start.frame.y,
    });
  }

  onFramePointerUp(): void {
    this.dragStart = null;
  }

  /** Mouse wheel / trackpad zooms in and out. */
  onFrameWheel(event: WheelEvent): void {
    const f = this.framing();
    if (!f) return;
    event.preventDefault();
    const zoom = Math.min(MAX_ZOOM, Math.max(1, f.frame.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08)));
    this.setFrame({ zoom });
  }

  /** Shifts a photo left/right; moving it to position 0 makes it the cover. */
  moveImage(index: number, delta: number): void {
    this.draft.update((d) => {
      if (!d) return d;
      const images = [...d.images];
      const to = index + delta;
      if (to < 0 || to >= images.length) return d;
      const [img] = images.splice(index, 1);
      images.splice(to, 0, img);
      return { ...d, images };
    });
  }

  async save(): Promise<void> {
    const d = this.draft();
    if (!d) return;

    const price = Number(d.price);
    const oldPrice = d.oldPrice == null || (d.oldPrice as unknown) === '' ? null : Number(d.oldPrice);
    if (!d.name.trim()) return this.formError.set('Give the product a name.');
    if (!Number.isFinite(price) || price < 0) return this.formError.set('Enter a valid price.');
    if (oldPrice != null && (!Number.isFinite(oldPrice) || oldPrice < 0)) {
      return this.formError.set('The "before" price must be a number, or left empty.');
    }
    if (this.uploading()) return this.formError.set('Wait for the photos to finish uploading.');

    const { colorsText, ...product } = d;
    const toSave: Product = {
      ...product,
      price,
      oldPrice,
      colors: colorsText.split(',').map((c) => c.trim()).filter(Boolean),
    };

    this.saving.set(true);
    this.formError.set('');
    try {
      const saved = await this.service.save(toSave);
      const isNew = !d.id;
      this.products.update((list) =>
        isNew ? [...list, saved] : list.map((x) => (x.id === saved.id ? saved : x)),
      );
      const removed = this.removedImages;
      this.uploadedImages = [];
      this.removedImages = [];
      this.draft.set(null);
      this.showToast(isNew ? `${saved.name} added to the shop` : `${saved.name} saved`);
      if (removed.length) await this.service.deleteImages(removed);
    } catch (err: any) {
      this.formError.set(`Could not save: ${err?.message || 'unknown error'}`);
    } finally {
      this.saving.set(false);
    }
  }

  // ---------- Delete ----------

  async doDelete(): Promise<void> {
    const p = this.confirmDelete();
    if (!p) return;
    this.deleting.set(true);
    try {
      await this.service.remove(p);
      this.products.update((list) => list.filter((x) => x.id !== p.id));
      this.confirmDelete.set(null);
      this.showToast(`${p.name} deleted`);
    } catch (err: any) {
      this.showToast(`Could not delete: ${err?.message || 'unknown error'}`);
    } finally {
      this.deleting.set(false);
    }
  }

  private showToast(message: string): void {
    this.toast.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 3200);
  }
}
