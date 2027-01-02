import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { FramedImage, imageSrc } from '../../image-frame';
import { ProductService } from '../../product.service';
import { Universe, emptyUniverse, makeUniverseId } from '../../universes';
import { UniverseService, UniversesNotSetUpError } from '../../universe.service';
import { PhotoFramer } from '../photo-framer/photo-framer';

/** The two pictures of a universe. */
export type Picture = 'image' | 'banner';

/** How each picture is shown on the shop, for the "Adjust" window. */
const PICTURE_SHAPES: Record<Picture, { aspect: string; previewAspect: string; previewLabel: string; note: string }> = {
  image: {
    aspect: '4 / 5',
    previewAspect: '1 / 1',
    previewLabel: 'On phones (square)',
    note: 'This is the card in “Shop by universe” on a computer.',
  },
  banner: {
    aspect: '16 / 5',
    previewAspect: '3 / 2',
    previewLabel: 'On phones',
    note: 'This is the top of the universe page on a computer.',
  },
};

/**
 * Admin — Universes: the worlds in "Shop by universe" on the home page.
 * Each has a card picture, an optional wide banner, and its name in English,
 * French and Arabic. Products are put in a universe from the Products tab.
 */
@Component({
  selector: 'app-admin-universes',
  standalone: true,
  imports: [FormsModule, FramedImage, PhotoFramer],
  templateUrl: './admin-universes.html',
  styleUrls: ['../admin-shared.css', './admin-universes.css'],
})
export class AdminUniverses implements OnInit {
  private readonly service = inject(UniverseService);
  private readonly productService = inject(ProductService);

  // ---------- List ----------
  readonly universes = signal<Universe[]>([]);
  readonly productCounts = signal<Record<string, number>>({});
  readonly loading = signal(false);
  readonly listError = signal('');
  /** The database has no universes table yet: supabase/setup.sql must be run again. */
  readonly notSetUp = signal(false);

  // ---------- Editor ----------
  readonly draft = signal<Universe | null>(null);
  readonly isNew = signal(false);
  readonly saving = signal(false);
  readonly uploading = signal<Picture | null>(null);
  readonly formError = signal('');
  /** Pictures uploaded while editing: deleted again if the changes are not saved. */
  private uploaded: string[] = [];
  /** Pictures replaced or removed: deleted once the changes are saved. */
  private replaced: string[] = [];

  // ---------- Picture framing (photo-framer) ----------
  readonly framing = signal<{ picture: Picture; url: string } | null>(null);
  readonly shapes = PICTURE_SHAPES;

  // ---------- Feedback ----------
  readonly confirmDelete = signal<Universe | null>(null);
  readonly deleting = signal(false);
  readonly toast = signal('');
  private toastTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.listError.set('');
    this.notSetUp.set(false);
    try {
      const [universes, products] = await Promise.all([
        this.service.list(true),
        this.productService.list(true).catch(() => []),
      ]);
      this.universes.set(universes);
      const counts: Record<string, number> = {};
      for (const p of products) if (p.universe) counts[p.universe] = (counts[p.universe] ?? 0) + 1;
      this.productCounts.set(counts);
    } catch (err: any) {
      if (err instanceof UniversesNotSetUpError) this.notSetUp.set(true);
      else this.listError.set(err?.message || 'Could not load the universes.');
    } finally {
      this.loading.set(false);
    }
  }

  countLabel(id: string): string {
    const n = this.productCounts()[id] ?? 0;
    return `${n} product${n === 1 ? '' : 's'}`;
  }

  /** Shows or hides a universe on the shop, straight from the list. */
  async toggleVisible(u: Universe): Promise<void> {
    const value = !u.isVisible;
    this.patchLocal(u.id, { isVisible: value });
    try {
      await this.service.setField(u.id, 'isVisible', value);
      this.showToast(`${u.name}: ${value ? 'now shown on the shop' : 'hidden from the shop'}`);
    } catch (err: any) {
      this.patchLocal(u.id, { isVisible: !value });
      this.showToast(`Could not save: ${err?.message || 'unknown error'}`);
    }
  }

  /** Moves a universe left or right in "Shop by universe". */
  async move(u: Universe, delta: -1 | 1): Promise<void> {
    const list = [...this.universes()];
    const from = list.findIndex((x) => x.id === u.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= list.length) return;
    [list[from], list[to]] = [list[to], list[from]];

    const before = this.universes();
    const changed: Universe[] = [];
    const renumbered = list.map((x, i) => {
      const sortOrder = (i + 1) * 10;
      if (x.sortOrder === sortOrder) return x;
      const updated = { ...x, sortOrder };
      changed.push(updated);
      return updated;
    });
    this.universes.set(renumbered);
    try {
      await Promise.all(changed.map((x) => this.service.setField(x.id, 'sortOrder', x.sortOrder)));
    } catch (err: any) {
      this.universes.set(before);
      this.showToast(`Could not reorder: ${err?.message || 'unknown error'}`);
    }
  }

  private patchLocal(id: string, patch: Partial<Universe>): void {
    this.universes.update((list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  // ---------- Editor ----------

  newUniverse(): void {
    const last = this.universes().reduce((m, u) => Math.max(m, u.sortOrder), 0);
    this.openEditor({ ...emptyUniverse(), sortOrder: last + 10 }, true);
  }

  edit(u: Universe): void {
    this.openEditor({ ...u }, false);
  }

  private openEditor(u: Universe, isNew: boolean): void {
    this.uploaded = [];
    this.replaced = [];
    this.formError.set('');
    this.isNew.set(isNew);
    this.draft.set(u);
  }

  async closeEditor(): Promise<void> {
    const orphans = this.uploaded;
    this.uploaded = [];
    this.replaced = [];
    this.framing.set(null);
    this.draft.set(null);
    if (orphans.length) await this.productService.deleteImages(orphans);
  }

  /** The universe's link: made from the name for a new one, kept as it is afterwards. */
  linkFor(d: Universe): string {
    return this.isNew() ? makeUniverseId(d.name, this.universes().map((u) => u.id)) : d.id;
  }

  async onPicturePicked(picture: Picture, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.uploadPicture(picture, file);
  }

  async onPictureDrop(picture: Picture, event: DragEvent): Promise<void> {
    event.preventDefault();
    const file = Array.from(event.dataTransfer?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (file) await this.uploadPicture(picture, file);
  }

  private async uploadPicture(picture: Picture, file: File): Promise<void> {
    this.formError.set('');
    this.uploading.set(picture);
    try {
      const url = await this.productService.uploadImage(file);
      this.uploaded.push(url);
      this.setPicture(picture, url);
    } catch (err: any) {
      this.formError.set(`Could not upload ${file.name}: ${err?.message || 'unknown error'}`);
    } finally {
      this.uploading.set(null);
    }
  }

  removePicture(picture: Picture): void {
    this.setPicture(picture, '');
  }

  /** Puts a new picture (or none) in place. The old one is deleted once saved, or now if it was only just uploaded. */
  private setPicture(picture: Picture, url: string): void {
    const d = this.draft();
    if (!d) return;
    const old = imageSrc(d[picture]);
    if (old && old !== imageSrc(url)) {
      if (this.uploaded.includes(old)) {
        this.uploaded = this.uploaded.filter((u) => u !== old);
        this.productService.deleteImages([old]);
      } else {
        this.replaced.push(old);
      }
    }
    this.draft.set({ ...d, [picture]: url });
  }

  openFraming(picture: Picture): void {
    const url = this.draft()?.[picture];
    if (url) this.framing.set({ picture, url });
  }

  applyFraming(url: string): void {
    const f = this.framing();
    const d = this.draft();
    if (f && d) this.draft.set({ ...d, [f.picture]: url });
    this.framing.set(null);
  }

  async save(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    if (!d.name.trim()) return this.formError.set('Give the universe a name.');
    if (!d.image) return this.formError.set('Choose a picture for its card.');
    if (this.uploading()) return this.formError.set('Wait for the picture to finish uploading.');

    const isNew = this.isNew();
    const toSave: Universe = {
      ...d,
      id: this.linkFor(d),
      name: d.name.trim(),
      nameFr: d.nameFr.trim(),
      nameAr: d.nameAr.trim(),
    };
    this.saving.set(true);
    this.formError.set('');
    try {
      const saved = await this.service.save(toSave, isNew);
      this.universes.update((list) => (isNew ? [...list, saved] : list.map((u) => (u.id === saved.id ? saved : u))));
      const replaced = this.replaced;
      this.uploaded = [];
      this.replaced = [];
      this.draft.set(null);
      this.showToast(isNew ? `${saved.name} added to “Shop by universe”` : `${saved.name} saved`);
      if (replaced.length) await this.productService.deleteImages(replaced);
    } catch (err: any) {
      this.formError.set(`Could not save: ${err?.message || 'unknown error'}`);
    } finally {
      this.saving.set(false);
    }
  }

  // ---------- Delete ----------

  async doDelete(): Promise<void> {
    const u = this.confirmDelete();
    if (!u) return;
    this.deleting.set(true);
    try {
      await this.service.remove(u.id);
      this.universes.update((list) => list.filter((x) => x.id !== u.id));
      this.productCounts.update((counts) => {
        const next = { ...counts };
        delete next[u.id];
        return next;
      });
      this.confirmDelete.set(null);
      this.showToast(`${u.name} deleted`);
      await this.productService.deleteImages([u.image, u.banner].filter(Boolean));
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
