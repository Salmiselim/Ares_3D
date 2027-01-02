import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';
import { DEFAULT_UNIVERSES, Universe } from './universes';

/** Row shape of the `universes` table (see supabase/setup.sql). */
interface UniverseRow {
  id: string;
  name: string;
  name_fr: string | null;
  name_ar: string | null;
  image: string | null;
  banner: string | null;
  sort_order: number | null;
  is_visible: boolean | null;
}

const fromRow = (r: UniverseRow): Universe => ({
  id: r.id,
  name: r.name,
  nameFr: r.name_fr ?? '',
  nameAr: r.name_ar ?? '',
  image: r.image ?? '',
  banner: r.banner ?? '',
  sortOrder: r.sort_order ?? 0,
  isVisible: r.is_visible ?? true,
});

const toRow = (u: Universe): UniverseRow => ({
  id: u.id,
  name: u.name.trim(),
  name_fr: u.nameFr.trim(),
  name_ar: u.nameAr.trim(),
  image: u.image,
  banner: u.banner,
  sort_order: u.sortOrder,
  is_visible: u.isVisible,
});

/** The database has no universes table yet: supabase/setup.sql has not been run again since it was added. */
export class UniversesNotSetUpError extends Error {
  constructor() {
    super('The universes table is missing: run supabase/setup.sql again in Supabase.');
  }
}

const isMissingTable = (error: { code?: string; message?: string }): boolean =>
  error.code === 'PGRST205' || error.code === '42P01' ||
  (/universes/.test(error.message ?? '') && /find|exist/.test(error.message ?? ''));

/** Loads and saves the universes ("Shop by universe") in Supabase. */
@Injectable({ providedIn: 'root' })
export class UniverseService {
  private readonly supabase = inject(SupabaseService);
  readonly configured = this.supabase.configured;

  /** Universes for the shop (visible only), or every universe for the admin. */
  async list(includeHidden = false): Promise<Universe[]> {
    if (!this.configured) return DEFAULT_UNIVERSES.map((u) => ({ ...u }));
    const sb = await this.supabase.client();
    let query = sb.from('universes').select('*');
    if (!includeHidden) query = query.eq('is_visible', true);
    const { data, error } = await query
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw isMissingTable(error) ? new UniversesNotSetUpError() : error;
    return (data as UniverseRow[]).map(fromRow);
  }

  /** Adds the universe (`isNew`) or saves the changes to it. */
  async save(universe: Universe, isNew: boolean): Promise<Universe> {
    const sb = await this.supabase.client();
    const row = toRow(universe);
    const { data, error } = isNew
      ? await sb.from('universes').insert(row).select().single()
      : await sb.from('universes').update(row).eq('id', universe.id).select().single();
    if (error) throw isMissingTable(error) ? new UniversesNotSetUpError() : error;
    return fromRow(data as UniverseRow);
  }

  /** Shows or hides a universe, or moves it in the list. */
  async setField(id: string, field: 'isVisible' | 'sortOrder', value: boolean | number): Promise<void> {
    const sb = await this.supabase.client();
    const column = field === 'isVisible' ? 'is_visible' : 'sort_order';
    const { error } = await sb.from('universes').update({ [column]: value }).eq('id', id);
    if (error) throw error;
  }

  /** Deletes the universe. Its products stay in the shop, without a universe (the database does that). */
  async remove(id: string): Promise<void> {
    const sb = await this.supabase.client();
    const { error } = await sb.from('universes').delete().eq('id', id);
    if (error) throw error;
  }
}
