import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { Session } from '@supabase/supabase-js';

import { SupabaseService } from '../supabase.service';
import { ThemeService } from '../theme';
import { AdminOrders } from './orders/admin-orders';
import { AdminProducts } from './products/admin-products';
import { AdminRequests } from './requests/admin-requests';
import { AdminUniverses } from './universes/admin-universes';

type Tab = 'orders' | 'requests' | 'products' | 'universes';

/**
 * /admin — not linked anywhere on the shop and hidden from search engines.
 * Anyone who types the address only sees a sign-in form; the database
 * itself refuses every account except the admin's (supabase/setup.sql).
 */
@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, RouterLink, AdminOrders, AdminRequests, AdminProducts, AdminUniverses],
  templateUrl: './admin.html',
  styleUrls: ['./admin-shared.css'],
  styles: [':host { display: block; min-height: 100vh; background: var(--ares-admin-bg); }'],
  host: { lang: 'en', dir: 'ltr' }, // the admin is in English, even when the shop was left in Arabic
})
export class Admin {
  private readonly supabase = inject(SupabaseService);
  readonly theme = inject(ThemeService);

  readonly configured = this.supabase.configured;
  readonly adminEmail = this.supabase.adminEmail;

  readonly authReady = signal(false);
  readonly session = signal<Session | null>(null);
  readonly isAdmin = computed(() => this.supabase.isAdmin(this.session()));
  readonly tab = signal<Tab>('orders');

  loginEmail = '';
  loginPassword = '';
  readonly signingIn = signal(false);
  readonly loginError = signal('');

  constructor() {
    // Keep the admin page out of Google and other search engines.
    const meta = inject(Meta);
    meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });

    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => meta.removeTag("name='robots'"));

    afterNextRender(async () => {
      if (!this.configured) {
        this.authReady.set(true);
        return;
      }
      try {
        this.session.set(await this.supabase.getSession());
        const unsubscribe = await this.supabase.onAuthChange((s) => this.session.set(s));
        destroyRef.onDestroy(unsubscribe);
      } catch (err) {
        console.error('Admin login check failed:', err);
      }
      this.authReady.set(true);
    });
  }

  async signIn(): Promise<void> {
    if (!this.loginEmail.trim() || !this.loginPassword) {
      this.loginError.set('Enter your email and password.');
      return;
    }
    this.signingIn.set(true);
    this.loginError.set('');
    try {
      await this.supabase.signIn(this.loginEmail, this.loginPassword);
      this.loginPassword = '';
    } catch (err: any) {
      this.loginError.set(
        err?.message === 'Invalid login credentials'
          ? 'Wrong email or password.'
          : err?.message || 'Could not sign in.',
      );
    } finally {
      this.signingIn.set(false);
    }
  }

  async signOut(): Promise<void> {
    await this.supabase.signOut();
  }
}
