import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Admin } from './admin';
import { SupabaseService } from '../supabase.service';
import { ProductService } from '../product.service';
import { OrderService } from '../order.service';

/** Stand-ins for Supabase so the tests never touch the live database. */
class FakeSupabase {
  configured = true;
  adminEmail = 'aresstudio26@gmail.com';
  email: string | null = 'aresstudio26@gmail.com';
  getSession = async () => (this.email ? ({ user: { email: this.email } } as any) : null);
  onAuthChange = async () => () => {};
  signIn = async () => {};
  signOut = async () => {};
  isAdmin = (s: any) => s?.user?.email === this.adminEmail;
}
const fakeProducts = { configured: true, list: async () => [] };
const fakeOrders = { configured: true, list: async () => [], countsByProduct: async () => ({}) };

describe('Admin', () => {
  let supabase: FakeSupabase;

  async function render() {
    const fixture = TestBed.createComponent(Admin);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    supabase = new FakeSupabase();
    await TestBed.configureTestingModule({
      imports: [Admin],
      providers: [
        provideRouter([]),
        { provide: SupabaseService, useValue: supabase },
        { provide: ProductService, useValue: fakeProducts },
        { provide: OrderService, useValue: fakeOrders },
      ],
    }).compileComponents();
  });

  it('opens on the Orders tab for the admin', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.querySelector('.admin-tabs')).not.toBeNull();
    expect(el.querySelector('app-admin-orders')).not.toBeNull();
  });

  it('stays in English, left to right, even if the shop was left in Arabic', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.getAttribute('lang')).toBe('en');
    expect(el.getAttribute('dir')).toBe('ltr');
  });

  it('shows the sign-in form when nobody is signed in', async () => {
    supabase.email = null;
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Admin sign in');
    expect(el.querySelector('.admin-tabs')).toBeNull();
  });

  it('refuses other accounts', async () => {
    supabase.email = 'someone@else.com';
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Not allowed');
    expect(el.querySelector('app-admin-orders')).toBeNull();
  });
});
