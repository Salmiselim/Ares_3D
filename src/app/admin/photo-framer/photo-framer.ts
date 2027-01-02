import { Component, computed, input, linkedSignal, output } from '@angular/core';

import { DEFAULT_FRAME, FramedImage, ImageFrame, MAX_ZOOM, imageFrame, withFrame } from '../../image-frame';

/**
 * The "Adjust photo" window of the admin: drag the photo (or use the arrow keys) to
 * choose which part shows, zoom with the slider, the mouse wheel or + and −.
 * It shows the photo in the shape it has on the shop. Anything put inside
 * <app-photo-framer> is shown at the bottom (e.g. a reminder to save).
 */
@Component({
  selector: 'app-photo-framer',
  standalone: true,
  imports: [FramedImage],
  templateUrl: './photo-framer.html',
  styleUrls: ['../admin-shared.css'],
})
export class PhotoFramer {
  /** The photo, with the framing it has now (after the #). */
  readonly url = input.required<string>();
  /** Shape of the big view, as a CSS aspect ratio: the shape on the shop. */
  readonly aspect = input('4 / 3');
  /** Shape of the small view, and what it shows. */
  readonly previewAspect = input('1 / 1');
  readonly previewLabel = input('Square (phones and thumbnails)');
  readonly heading = input('Adjust photo');
  readonly note = input('This is how it looks on the shop card.');

  /** The photo URL with the chosen framing. */
  readonly applied = output<string>();
  readonly closed = output<void>();

  readonly maxZoom = MAX_ZOOM;
  readonly frame = linkedSignal(() => imageFrame(this.url()));
  readonly preview = computed(() => withFrame(this.url(), this.frame()));
  /** The big view keeps its shape but never grows taller than about half the screen. */
  readonly boxWidth = computed(() => `min(100%, calc(52vh * ${ratioOf(this.aspect())}))`);
  /** The small view is 64 px high. */
  readonly previewWidth = computed(() => `${Math.round(64 * ratioOf(this.previewAspect()))}px`);
  private dragStart: { x: number; y: number; frame: ImageFrame } | null = null;

  setFrame(change: Partial<ImageFrame>): void {
    this.frame.update((f) => ({ ...f, ...change }));
  }

  reset(): void {
    this.frame.set({ ...DEFAULT_FRAME });
  }

  apply(): void {
    this.applied.emit(this.preview());
  }

  onPointerDown(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.dragStart = { x: event.clientX, y: event.clientY, frame: { ...this.frame() } };
    event.preventDefault();
  }

  /** Dragging moves the photo under the finger/mouse. */
  onPointerMove(event: PointerEvent): void {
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
    this.setFrame({
      x: Math.abs(perX) > 0.01 ? clamp(start.frame.x - dx / perX) : start.frame.x,
      y: Math.abs(perY) > 0.01 ? clamp(start.frame.y - dy / perY) : start.frame.y,
    });
  }

  onPointerUp(): void {
    this.dragStart = null;
  }

  /** Mouse wheel / trackpad zooms in and out. */
  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? 1.08 : 1 / 1.08);
  }

  /** Arrow keys move the photo the way it is dragged (Shift: bigger steps); + and − zoom. */
  onKey(event: KeyboardEvent): void {
    const step = event.shiftKey ? 10 : 2;
    const { x, y } = this.frame();
    const moves: Record<string, Partial<ImageFrame>> = {
      ArrowLeft: { x: clamp(x + step) },
      ArrowRight: { x: clamp(x - step) },
      ArrowUp: { y: clamp(y + step) },
      ArrowDown: { y: clamp(y - step) },
    };
    if (moves[event.key]) this.setFrame(moves[event.key]);
    else if (event.key === '+' || event.key === '=') this.zoomBy(1.1);
    else if (event.key === '-') this.zoomBy(1 / 1.1);
    else return;
    event.preventDefault();
  }

  private zoomBy(factor: number): void {
    this.setFrame({ zoom: Math.min(MAX_ZOOM, Math.max(1, this.frame().zoom * factor)) });
  }
}

const clamp = (n: number): number => Math.min(100, Math.max(0, n));

/** "4 / 3" → 1.33 (1 if it can't be read). */
function ratioOf(aspect: string): number {
  const [w, h = 1] = aspect.split('/').map(Number);
  return w > 0 && h > 0 ? w / h : 1;
}
