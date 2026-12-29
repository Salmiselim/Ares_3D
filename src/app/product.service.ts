import { Injectable, inject } from '@angular/core';

import { CATEGORIES, Category, Product, STARTER_PRODUCTS, UNIVERSES, Universe } from './products';
import { SUPABASE_CONFIG } from './supabase.config';
import { SupabaseService } from './supabase.service';
import { shrinkImage, imageExtension } from './image';
import { imageSrc } from './image-frame';

/** Row shape of the `products` table (see supabase/setup.sql). */
interface ProductRow {
  id: string;
  name: string;
  price: number | string;
  old_price: number | string | null;
  description: string;
  details: string;
  category: string;
  universe: string | null;
  badge: string;
  images: string[] | null;
  colors: string[] | null;
  material: string;
  dimensions: string;
  lead_time: string;
  is_best_seller: boolean;
  is_visible: boolean;
  in_stock: boolean;
  sort_order: number;
}

const fromRow = (r: ProductRow): Product => ({
  id: r.id,
  name: r.name,
  price: Number(r.price),
  oldPrice: r.old_price == null ? null : Number(r.old_price),
  description: r.description ?? '',
  details: r.details ?? '',
  category: (CATEGORIES as readonly string[]).includes(r.category) ? (r.category as Category) : '',
  universe: (UNIVERSES as readonly string[]).includes(r.universe ?? '') ? (r.universe as Universe) : '',
  badge: r.badge ?? '',
  images: r.images ?? [],
  colors: r.colors ?? [],
  material: r.material ?? '',
  dimensions: r.dimensions ?? '',
  leadTime: r.lead_time ?? '',
  isBestSeller: r.is_best_seller,
  isVisible: r.is_visible,
  inStock: r.in_stock,
  sortOrder: r.sort_order,
});

const toRow = (p: Product): Omit<ProductRow, 'id' | 'is_best_seller'> => ({
  name: p.name.trim(),
  price: p.price,
  old_price: p.oldPrice,
  description: p.description.trim(),
  details: p.details.trim(),
  category: p.category,
  universe: p.universe,
  badge: p.badge.trim(),
  images: p.images,
  colors: p.colors,
  material: p.material.trim(),
  dimensions: p.dimensions.trim(),
  lead_time: p.leadTime.trim(),
  is_visible: p.isVisible,
  in_stock: p.inStock,
  sort_order: p.sortOrder,
});

const FIELD_TO_COLUMN = {
  isVisible: 'is_visible',
  inStock: 'in_stock',
  sortOrder: 'sort_order',
} as const;
export type QuickField = keyof typeof FIELD_TO_COLUMN;

/**
 * Loads and saves products in Supabase and uploads their photos.
 * Best sellers are not saved from here: the database picks them
 * automatically from the number of orders (see supabase/setup.sql).
 */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly supabase = inject(SupabaseService);
  readonly configured = this.supabase.configured;

  private client() {
    return this.supabase.client();
  }

  // ---------- Products ----------

  /** Products for the shop (visible only), or every product for the admin. */
  async list(includeHidden = false): Promise<Product[]> {
    if (!this.configured) {
      return STARTER_PRODUCTS.filter((p) => includeHidden || p.isVisible);
    }
    const sb = await this.client();
    let query = sb.from('products').select('*');
    if (!includeHidden) query = query.eq('is_visible', true);
    const { data, error } = await query
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data as ProductRow[]).map(fromRow);
  }

  /** Creates the product when it has no id yet, otherwise updates it. */
  async save(product: Product): Promise<Product> {
    const sb = await this.client();
    const row = toRow(product);
    const { data, error } = product.id
      ? await sb.from('products').update(row).eq('id', product.id).select().single()
      : await sb.from('products').insert(row).select().single();
    if (error) throw error;
    return fromRow(data as ProductRow);
  }

  /** Updates a single on/off or ordering field, e.g. best seller. */
  async setField(id: string, field: QuickField, value: boolean | number): Promise<void> {
    const sb = await this.client();
    const { error } = await sb
      .from('products')
      .update({ [FIELD_TO_COLUMN[field]]: value })
      .eq('id', id);
    if (error) throw error;
  }

  async remove(product: Product): Promise<void> {
    const sb = await this.client();
    const { error } = await sb.from('products').delete().eq('id', product.id);
    if (error) throw error;
    await this.deleteImages(product.images);
  }

  // ---------- Photos ----------

  /** Shrinks the photo, uploads it and returns its public URL. */
  async uploadImage(file: File): Promise<string> {
    const sb = await this.client();
    const blob = await shrinkImage(file);
    const path = `${crypto.randomUUID()}.${imageExtension(blob)}`;
    const bucket = sb.storage.from(SUPABASE_CONFIG.imageBucket);
    const { error } = await bucket.upload(path, blob, {
      contentType: blob.type,
      cacheControl: '31536000',
    });
    if (error) throw error;
    return bucket.getPublicUrl(path).data.publicUrl;
  }

  /** Deletes photos that were uploaded to our bucket (other URLs are left alone). */
  async deleteImages(urls: string[]): Promise<void> {
    const marker = `/storage/v1/object/public/${SUPABASE_CONFIG.imageBucket}/`;
    const paths = urls
      .map(imageSrc) // drop the framing (#x=…) part
      .filter((u) => u.includes(marker))
      .map((u) => decodeURIComponent(u.split(marker)[1]));
    if (!paths.length) return;
    const sb = await this.client();
    // Best effort: a leftover photo is harmless, so errors are only logged.
    const { error } = await sb.storage.from(SUPABASE_CONFIG.imageBucket).remove(paths);
    if (error) console.warn('Could not delete old photos:', error.message);
  }
}
