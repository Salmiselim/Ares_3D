import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { Session, SupabaseClient } from '@supabase/supabase-js';

import { SUPABASE_CONFIG, isSupabaseConfigured } from './supabase.config';

/**
 * The one Supabase connection, shared by products, orders and the admin
 * login. Supabase is only used in the browser (never while pre-rendering),
 * and its library is loaded on demand so the shop stays fast.
 */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private readonly platformId = inject(PLATFORM_ID);
  private clientPromise?: Promise<SupabaseClient>;

  readonly configured = isSupabaseConfigured();
  readonly adminEmail = SUPABASE_CONFIG.adminEmail;

  client(): Promise<SupabaseClient> {
    if (!isPlatformBrowser(this.platformId)) {
      return Promise.reject(new Error('Supabase is only available in the browser.'));
    }
    this.clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey),
    );
    return this.clientPromise;
  }

  // ---------- Admin login ----------

  async getSession(): Promise<Session | null> {
    const sb = await this.client();
    const { data } = await sb.auth.getSession();
    return data.session;
  }

  async onAuthChange(callback: (session: Session | null) => void): Promise<() => void> {
    const sb = await this.client();
    const { data } = sb.auth.onAuthStateChange((_event, session) => callback(session));
    return () => data.subscription.unsubscribe();
  }

  async signIn(email: string, password: string): Promise<void> {
    const sb = await this.client();
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    const sb = await this.client();
    await sb.auth.signOut();
  }

  isAdmin(session: Session | null): boolean {
    return !!session?.user.email && session.user.email.toLowerCase() === this.adminEmail.toLowerCase();
  }
}
