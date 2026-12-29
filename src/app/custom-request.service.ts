import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';
import { imageExtension, shrinkImage } from './image';

export type RequestStatus = 'new' | 'quoted' | 'accepted' | 'done' | 'declined';

/** The request steps, in order, with the labels shown in the admin. */
export const REQUEST_STATUSES: { value: RequestStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'quoted', label: 'Quoted' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'done', label: 'Done' },
  { value: 'declined', label: 'Declined' },
];

export interface CustomRequest {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  description: string;
  size: string;
  quantity: number;
  budget: string;
  images: string[];
  status: RequestStatus;
  adminNote: string;
}

export type NewCustomRequest = Omit<CustomRequest, 'createdAt' | 'status' | 'adminNote'>;

export const MAX_REFERENCE_PHOTOS = 3;
const BUCKET = 'custom-references';

interface RequestRow {
  id: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  description: string;
  size: string;
  quantity: number;
  budget: string;
  images: string[] | null;
  status: RequestStatus;
  admin_note: string;
}

const fromRow = (r: RequestRow): CustomRequest => ({
  id: r.id,
  createdAt: r.created_at,
  customerName: r.customer_name,
  customerPhone: r.customer_phone,
  description: r.description,
  size: r.size,
  quantity: r.quantity,
  budget: r.budget,
  images: r.images ?? [],
  status: r.status,
  adminNote: r.admin_note,
});

@Injectable({ providedIn: 'root' })
export class CustomRequestService {
  private readonly supabase = inject(SupabaseService);
  readonly configured = this.supabase.configured;

  // ---------- Visitors ----------

  /** Uploads a reference photo (shrunk first) and returns its public URL. */
  async uploadPhoto(file: File): Promise<string> {
    const sb = await this.supabase.client();
    const blob = await shrinkImage(file);
    const path = `${crypto.randomUUID()}.${imageExtension(blob)}`;
    const bucket = sb.storage.from(BUCKET);
    const { error } = await bucket.upload(path, blob, { contentType: blob.type });
    if (error) throw error;
    return bucket.getPublicUrl(path).data.publicUrl;
  }

  /** Saves the request. Visitors can add requests but never read them back. */
  async send(req: NewCustomRequest): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('custom_requests').insert({
      id: req.id,
      customer_name: req.customerName.trim().slice(0, 100),
      customer_phone: req.customerPhone.trim().slice(0, 40),
      description: req.description.trim().slice(0, 2000),
      size: req.size.trim().slice(0, 100),
      quantity: req.quantity,
      budget: req.budget.trim().slice(0, 60),
      images: req.images.slice(0, MAX_REFERENCE_PHOTOS),
    });
    if (error) throw error;
  }

  // ---------- Admin only ----------

  async list(limit = 500): Promise<CustomRequest[]> {
    const sb = await this.supabase.client();
    const { data, error } = await sb
      .from('custom_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as RequestRow[]).map(fromRow);
  }

  async setStatus(id: string, status: RequestStatus): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('custom_requests').update({ status }).eq('id', id);
    if (error) throw error;
  }

  async setAdminNote(id: string, adminNote: string): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('custom_requests').update({ admin_note: adminNote }).eq('id', id);
    if (error) throw error;
  }

  /** Deletes the request and its reference photos. */
  async remove(req: CustomRequest): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('custom_requests').delete().eq('id', req.id);
    if (error) throw error;
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const paths = req.images.filter((u) => u.includes(marker)).map((u) => decodeURIComponent(u.split(marker)[1]));
    if (paths.length) {
      const { error: photoError } = await sb.storage.from(BUCKET).remove(paths);
      if (photoError) console.warn('Could not delete reference photos:', photoError.message);
    }
  }
}
