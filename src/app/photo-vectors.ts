/* ============================================
   Search by photo: the maths
   --------------------------------------------
   The image model (photo-search.ts) turns a picture into a list of
   numbers, a "vector", that describes how it looks. Pictures that look
   alike get vectors that point the same way. These helpers compare
   them, and pack them small enough to keep between visits. No
   TensorFlow here, so they are quick to test.
   ============================================ */

import { ImageFrame } from './image-frame';

/** A square part of a picture: its left and top edges and its side, in pixels. */
export interface Square {
  x: number;
  y: number;
  size: number;
}

/** The middle square of a picture: what a phone photo is usually centred on. */
export const middleSquare = (width: number, height: number): Square => {
  const size = Math.min(width, height);
  return { x: (width - size) / 2, y: (height - size) / 2, size };
};

/**
 * The square of a product photo its card focuses on, following the framing chosen in the
 * admin (focus point and zoom). A "whole photo" framing uses the middle square.
 */
export function focusSquare(width: number, height: number, frame: ImageFrame): Square {
  if (frame.fit === 'contain') return middleSquare(width, height);
  const size = Math.min(width, height) / frame.zoom;
  return { x: (width - size) * (frame.x / 100), y: (height - size) * (frame.y / 100), size };
}

/** The same direction, at length 1 (all zeros stay zeros). */
export function unit(v: ArrayLike<number>): Float32Array {
  let sum = 0;
  for (let i = 0; i < v.length; i++) sum += v[i] * v[i];
  const scale = sum > 0 ? 1 / Math.sqrt(sum) : 0;
  return Float32Array.from(v, (x) => x * scale);
}

/** For two length-1 vectors: 1 = same direction (look alike), 0 = unrelated. */
export function dot(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

export function average(vectors: ArrayLike<number>[]): Float32Array {
  const out = new Float32Array(vectors[0]?.length ?? 0);
  for (const v of vectors) for (let i = 0; i < out.length; i++) out[i] += v[i] / vectors.length;
  return out;
}

/**
 * How much each product looks like the visitor's photo, from -1 to 1, by product id; a
 * product with several photos counts its closest one. The vectors are first measured from
 * the catalogue's average, so what every product photo shares (the shop's lighting, the
 * printed look) does not count, only what sets one product apart from the others.
 */
export function similarities(query: Float32Array, products: Map<string, Float32Array[]>): Map<string, number> {
  const all = [...products.values()].flat();
  const centre = all.length >= 5 ? average(all) : null;
  const prepare = (v: Float32Array): Float32Array => (centre ? unit(v.map((x, i) => x - centre[i])) : unit(v));
  const q = prepare(query);
  const scores = new Map<string, number>();
  for (const [id, vectors] of products) scores.set(id, Math.max(...vectors.map((v) => dot(q, prepare(v)))));
  return scores;
}

/** How far below the best match a product may score and still be shown. */
export const MATCH_MARGIN = 0.18;
/** Under this a product does not look like the photo at all. */
export const MATCH_FLOOR = 0.12;

/**
 * The products to show for a photo, best first: everything close to the best match, and
 * never fewer than `min` (the closest we have) nor more than `max`.
 */
export function closestProducts(scores: Map<string, number>, min = 4, max = 12): string[] {
  const ranked = [...scores].sort((a, b) => b[1] - a[1]);
  const best = ranked[0]?.[1] ?? 0;
  return ranked
    .filter(([, score], i) => i < min || (score >= best - MATCH_MARGIN && score >= MATCH_FLOOR))
    .slice(0, max)
    .map(([id]) => id);
}

/** Packs a vector into short text (one byte per number) to keep it in localStorage. */
export function packVector(v: Float32Array): string {
  let min = Infinity;
  let max = -Infinity;
  for (const x of v) {
    min = Math.min(min, x);
    max = Math.max(max, x);
  }
  const bytes = new Uint8Array(8 + v.length);
  const head = new DataView(bytes.buffer);
  head.setFloat32(0, min);
  head.setFloat32(4, max);
  const span = max - min || 1;
  for (let i = 0; i < v.length; i++) bytes[8 + i] = Math.round(((v[i] - min) / span) * 255);
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text);
}

/** Reads a packed vector back (null when the text is not one). */
export function unpackVector(packed: string): Float32Array | null {
  try {
    const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
    if (bytes.length < 9) return null;
    const head = new DataView(bytes.buffer);
    const min = head.getFloat32(0);
    const span = head.getFloat32(4) - min || 1;
    return Float32Array.from(bytes.subarray(8), (b) => min + (b / 255) * span);
  } catch {
    return null;
  }
}
