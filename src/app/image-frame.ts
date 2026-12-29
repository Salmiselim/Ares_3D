import { Directive, computed, input } from '@angular/core';

/* ============================================
   Photo framing (zoom + position)
   --------------------------------------------
   The framing chosen in the admin is kept in the photo's URL, after
   a "#", e.g.  https://…/photo.jpg#x=40&y=25&z=1.6&fit=contain
   Browsers ignore that part when loading the file, so no database
   change is needed and older pages simply show the whole photo.
   ============================================ */

export interface ImageFrame {
  x: number;                  // focus point, 0–100 % from the left
  y: number;                  // focus point, 0–100 % from the top
  zoom: number;               // 1 = no zoom, up to MAX_ZOOM
  fit: 'cover' | 'contain';   // cover = fill the box, contain = show the whole photo
}

export const MAX_ZOOM = 3;
export const DEFAULT_FRAME: ImageFrame = { x: 50, y: 50, zoom: 1, fit: 'cover' };

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
const round = (n: number, step: number): number => Math.round(n / step) * step;

/** The photo's file URL, without the framing. */
export const imageSrc = (url: string): string => url.split('#')[0];

/** Reads the framing stored in a photo URL (defaults when there is none). */
export function imageFrame(url: string): ImageFrame {
  const hash = url.split('#')[1];
  if (!hash) return { ...DEFAULT_FRAME };
  const q = new URLSearchParams(hash);
  const num = (key: string, fallback: number): number => {
    const v = Number(q.get(key));
    return q.has(key) && Number.isFinite(v) ? v : fallback;
  };
  return {
    x: clamp(num('x', 50), 0, 100),
    y: clamp(num('y', 50), 0, 100),
    zoom: clamp(num('z', 1), 1, MAX_ZOOM),
    fit: q.get('fit') === 'contain' ? 'contain' : 'cover',
  };
}

/** The photo URL with this framing (the plain URL when nothing is changed). */
export function withFrame(url: string, frame: ImageFrame): string {
  const src = imageSrc(url);
  const x = round(clamp(frame.x, 0, 100), 0.5);
  const y = round(clamp(frame.y, 0, 100), 0.5);
  const z = round(clamp(frame.zoom, 1, MAX_ZOOM), 0.01);
  const parts: string[] = [];
  if (x !== 50) parts.push(`x=${x}`);
  if (y !== 50) parts.push(`y=${y}`);
  if (z !== 1) parts.push(`z=${z}`);
  if (frame.fit === 'contain') parts.push('fit=contain');
  return parts.length ? `${src}#${parts.join('&')}` : src;
}

/**
 * Shows a product photo with its framing:  <img [framed]="url" alt="" />
 * The zoom is a CSS variable (--zoom) so hover effects can build on it.
 */
@Directive({
  selector: 'img[framed]',
  standalone: true,
  host: {
    class: 'framed-img',
    '[src]': 'src()',
    '[style.object-fit]': 'frame().fit',
    '[style.object-position]': 'position()',
    '[style.transform-origin]': 'position()',
    '[style.--zoom]': 'frame().zoom',
  },
})
export class FramedImage {
  readonly framed = input.required<string>();
  protected readonly src = computed(() => imageSrc(this.framed()));
  protected readonly frame = computed(() => imageFrame(this.framed()));
  protected readonly position = computed(() => `${this.frame().x}% ${this.frame().y}%`);
}
