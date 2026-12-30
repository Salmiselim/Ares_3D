import { Component, DestroyRef, ElementRef, inject, input, model, signal, viewChild } from '@angular/core';

import { I18n } from '../../i18n';
import { Product } from '../../products';
import { BadPhotoError, PhotoSearch } from '../../photo-search';

/** A search by photo: the picture, and how much each product looks like it. */
export interface PhotoQuery {
  file: Blob;
  /** A link to show the picture in the page (made with URL.createObjectURL). */
  url: string;
  /** Product id → likeness, from -1 to 1; null while still comparing. */
  scores: Map<string, number> | null;
}

type PhotoStatus = 'idle' | 'model' | 'compare' | 'ready' | 'failed' | 'bad';

/**
 * The search bar above the products: type to filter them as you go, or pick, drop or
 * paste a photo to see the products that look like it. The shop does the filtering;
 * this bar holds what is searched for (`query`, `photo`).
 */
@Component({
  selector: 'app-product-search',
  standalone: true,
  templateUrl: './product-search.html',
  styleUrl: './product-search.css',
  host: { '(document:keydown)': 'onShortcut($event)' },
})
export class ProductSearch {
  private readonly photos = inject(PhotoSearch);
  private readonly i18n = inject(I18n);
  readonly t = this.i18n.t.bind(this.i18n);

  /** The products to compare a photo with. */
  readonly products = input.required<Product[]>();
  readonly query = model('');
  readonly photo = model<PhotoQuery | null>(null);

  readonly status = signal<PhotoStatus>('idle');
  readonly percent = signal(0);
  readonly dragging = signal(false);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  /** Bumped by every new photo, so a slower earlier search cannot overwrite it. */
  private run = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.dropPhoto());
  }

  async searchWith(file: Blob): Promise<void> {
    this.dropPhoto();
    if (file.type && !file.type.startsWith('image/')) {
      this.status.set('bad');
      return;
    }
    const run = ++this.run;
    const photo: PhotoQuery = { file, url: URL.createObjectURL(file), scores: null };
    this.photo.set(photo);
    this.status.set('model');
    this.percent.set(0);
    try {
      const scores = await this.photos.compare(file, this.products(), (step, fraction) => {
        if (run !== this.run) return;
        this.status.set(step);
        this.percent.set(Math.round(fraction * 100));
      });
      if (run !== this.run) return;
      this.photo.set({ ...photo, scores });
      this.status.set('ready');
    } catch (err) {
      if (run !== this.run) return;
      console.error('Photo search failed:', err);
      if (err instanceof BadPhotoError) {
        this.dropPhoto();
        this.status.set('bad');
      } else {
        this.status.set('failed');
      }
    }
  }

  retry(): void {
    const photo = this.photo();
    if (photo) void this.searchWith(photo.file);
  }

  /** Removes the photo, keeping the words. */
  clearPhoto(): void {
    this.dropPhoto();
    this.status.set('idle');
  }

  /** Empties the whole search. */
  clear(): void {
    this.query.set('');
    this.clearPhoto();
    this.box().nativeElement.focus();
  }

  onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // picking the same photo again still counts
    if (file) void this.searchWith(file);
  }

  /** A photo pasted into the box (Ctrl+V) searches with it. */
  onPaste(event: ClipboardEvent): void {
    const file = imageIn(event.clipboardData?.files);
    if (!file) return;
    event.preventDefault();
    void this.searchWith(file);
  }

  onDragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    this.dragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    const into = event.relatedTarget as Node | null;
    if (!into || !(event.currentTarget as Node).contains(into)) this.dragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = imageIn(event.dataTransfer?.files);
    if (file) void this.searchWith(file);
    else this.status.set('bad');
  }

  /** On a phone, Enter (Search) hides the keyboard so the results can be seen. */
  done(): void {
    if (matchMedia('(hover: none)').matches) this.box().nativeElement.blur();
  }

  /** "/" anywhere on the page jumps to the search box, as on many sites. */
  onShortcut(event: KeyboardEvent): void {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable]') || document.querySelector('[aria-modal="true"]')) return;
    event.preventDefault();
    this.box().nativeElement.focus();
  }

  private dropPhoto(): void {
    this.run++;
    const photo = this.photo();
    if (photo) URL.revokeObjectURL(photo.url);
    this.photo.set(null);
  }
}

const imageIn = (files: FileList | undefined): File | undefined =>
  Array.from(files ?? []).find((f) => f.type.startsWith('image/'));
