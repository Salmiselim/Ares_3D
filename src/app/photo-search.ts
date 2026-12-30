import { Injectable } from '@angular/core';
import type { GraphModel } from '@tensorflow/tfjs-converter';
import type { Tensor } from '@tensorflow/tfjs-core';

import { Product } from './products';
import { imageFrame, imageSrc } from './image-frame';
import { Square, focusSquare, middleSquare, packVector, similarities, unit, unpackVector } from './photo-vectors';

/* ============================================
   Search by photo
   --------------------------------------------
   A visitor picks a photo; the shop shows the products that look most
   like it. Everything happens in the visitor's browser: the photo is
   never uploaded anywhere.

   The looking is done by MobileNet v2, a small image-recognition model
   published by Google (Apache 2.0 licence) and run with TensorFlow.js.
   It is downloaded from Google's model storage the first time someone
   searches with a photo (about 14 MB, then kept by the browser), so it
   costs nothing to visitors who never use it.
   ============================================ */

const MODEL_URL = 'https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json';
/** The model's next-to-last layer: 1,280 numbers that describe the picture. */
const FEATURES = 'module_apply_default/MobilenetV2/Logits/AvgPool';
const SIZE = 224; // the model looks at 224 × 224 pixels
/** Descriptions of product photos, kept between visits. Bump the version when the maths changes. */
const STORE_KEY = 'ares-photo-vectors-v1';
const PHOTOS_PER_PRODUCT = 3;
const PARALLEL_DOWNLOADS = 4;

export type PhotoStep = 'model' | 'compare';

/** The photo could not be opened (not an image, or a format this browser cannot read). */
export class BadPhotoError extends Error {}

interface Engine {
  /** The picture's description: one look at the given square, one at the whole picture. */
  describe(image: CanvasImageSource, width: number, height: number, focus: Square): Promise<Float32Array>;
}

@Injectable({ providedIn: 'root' })
export class PhotoSearch {
  private engine: Promise<Engine> | null = null;
  /** Product photo URL → its description. */
  private readonly known = new Map<string, Float32Array>();
  private restored = false;

  /**
   * How much each product (that has photos) looks like `photo`, from -1 to 1, by product id.
   * `progress` reports the two steps: getting the model ready, then going through the
   * product photos (each fraction from 0 to 1).
   */
  async compare(
    photo: Blob,
    products: Product[],
    progress: (step: PhotoStep, fraction: number) => void = () => {},
  ): Promise<Map<string, number>> {
    progress('model', 0);
    const engine = await this.loadEngine((f) => progress('model', f));

    const picture = await createImageBitmap(photo).catch(() => {
      throw new BadPhotoError('Unreadable photo');
    });
    let query: Float32Array;
    try {
      query = await engine.describe(picture, picture.width, picture.height, middleSquare(picture.width, picture.height));
    } finally {
      picture.close();
    }

    this.restore();
    const withPhotos = products.filter((p) => p.images.length);
    const urls = [...new Set(withPhotos.flatMap((p) => p.images.slice(0, PHOTOS_PER_PRODUCT)))];
    const todo = urls.filter((u) => !this.known.has(u));
    let done = 0;
    progress('compare', todo.length ? 0 : 1);
    await inParallel(todo, PARALLEL_DOWNLOADS, async (url) => {
      await this.describeProductPhoto(engine, url);
      progress('compare', ++done / todo.length);
    });
    if (todo.length) this.save(urls);

    const vectors = new Map<string, Float32Array[]>();
    for (const p of withPhotos) {
      const list = p.images.slice(0, PHOTOS_PER_PRODUCT).flatMap((u) => this.known.get(u) ?? []);
      if (list.length) vectors.set(p.id, list);
    }
    return similarities(query, vectors);
  }

  private loadEngine(onProgress: (fraction: number) => void): Promise<Engine> {
    // A failed download is tried again next time.
    this.engine ??= createEngine(onProgress).catch((err) => {
      this.engine = null;
      throw err;
    });
    return this.engine;
  }

  private async describeProductPhoto(engine: Engine, url: string): Promise<void> {
    try {
      const image = await loadImage(imageSrc(url));
      const { naturalWidth: w, naturalHeight: h } = image;
      this.known.set(url, await engine.describe(image, w, h, focusSquare(w, h, imageFrame(url))));
    } catch (err) {
      console.warn('Photo search skipped a product photo it could not open:', url, err);
    }
  }

  /** Loads the descriptions kept from an earlier visit. */
  private restore(): void {
    if (this.restored) return;
    this.restored = true;
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? '{}') as Record<string, string>;
      for (const [url, packed] of Object.entries(saved)) {
        const v = unpackVector(packed);
        if (v) this.known.set(url, v);
      }
    } catch {}
  }

  /** Keeps the descriptions of the current product photos for the next visit. */
  private save(urls: string[]): void {
    const out: Record<string, string> = {};
    for (const url of urls) {
      const v = this.known.get(url);
      if (v) out[url] = packVector(v);
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(out));
    } catch {} // storage full or blocked: it will simply be worked out again
  }
}

async function createEngine(onProgress: (fraction: number) => void): Promise<Engine> {
  const [tf, converter] = await Promise.all([
    import('@tensorflow/tfjs-core'),
    import('@tensorflow/tfjs-converter'),
    import('@tensorflow/tfjs-backend-cpu'),
    import('@tensorflow/tfjs-backend-webgl'),
  ]);
  // The graphics chip does the maths when it can (fast); otherwise the processor.
  const onGpu = await tf.setBackend('webgl').catch(() => false);
  if (!onGpu) await tf.setBackend('cpu');
  const model: GraphModel = await converter.loadGraphModel(MODEL_URL, { onProgress });

  // A first run on a blank picture prepares the graphics chip; the real ones then come out right.
  const warmUp = tf.tidy(() => model.execute(tf.zeros([1, SIZE, SIZE, 3]), FEATURES) as Tensor);
  await warmUp.data();
  warmUp.dispose();

  // Pictures are scaled down on this canvas, then read back as plain pixels.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';

  return {
    async describe(image, width, height, focus) {
      const views: [number, number, number, number][] = [
        [focus.x, focus.y, focus.size, focus.size],
        [0, 0, width, height],
      ];
      const pixels = views.map(([x, y, w, h]) => {
        ctx.fillStyle = '#fff'; // see-through parts of a PNG count as a white background
        ctx.fillRect(0, 0, SIZE, SIZE);
        ctx.drawImage(image, x, y, w, h, 0, 0, SIZE, SIZE);
        // The pixels are copied out right away (handing the canvas itself over can give a blank
        // picture the first time on some graphics chips).
        return tf.browser.fromPixels(ctx.getImageData(0, 0, SIZE, SIZE));
      });
      const features = tf.tidy(() => {
        const batch = tf.div(tf.cast(tf.stack(pixels), 'float32'), 255); // the model expects 0–1
        const out = tf.reshape(model.execute(batch, FEATURES) as Tensor, [views.length, -1]);
        // Both looks count the same: each is set to length 1 before they are averaged.
        return tf.mean(tf.div(out, tf.norm(out, 'euclidean', 1, true)), 0);
      });
      pixels.forEach((p) => p.dispose());
      const data = await features.data();
      features.dispose();
      return unit(data as Float32Array);
    },
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous'; // lets the page read its pixels (the photo server allows it)
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load the photo'));
    image.src = src;
  });
}

/** Runs `task` on every item, at most `limit` at a time. */
async function inParallel<T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await task(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
