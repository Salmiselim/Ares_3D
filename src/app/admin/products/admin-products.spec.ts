import { TestBed } from '@angular/core/testing';

import { AdminProducts } from './admin-products';
import { ProductService } from '../../product.service';
import { OrderService } from '../../order.service';
import { Product, STARTER_PRODUCTS } from '../../products';
import { DEFAULT_UNIVERSES } from '../../universes';
import { UniverseService } from '../../universe.service';

/** Stand-in for Supabase: the starter products exist. */
class FakeProductService {
  configured = true;
  rows: Product[] = STARTER_PRODUCTS.map((p) => ({ ...p }));
  saved: Product[] = [];
  fieldUpdates: [string, string, unknown][] = [];

  list = async () => this.rows.map((p) => ({ ...p }));
  setField = async (id: string, field: string, value: unknown) => {
    this.fieldUpdates.push([id, field, value]);
  };
  save = async (p: Product) => {
    this.saved.push(p);
    return { ...p, id: p.id || 'new-id' };
  };
  remove = async () => {};
  deleteImages = async () => {};
  uploadImage = async () => 'https://example.test/photo.webp';
}

describe('AdminProducts', () => {
  let fake: FakeProductService;

  async function render() {
    const fixture = TestBed.createComponent(AdminProducts);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r)); // let the products and order counts load
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    fake = new FakeProductService();
    await TestBed.configureTestingModule({
      imports: [AdminProducts],
      providers: [
        { provide: ProductService, useValue: fake },
        { provide: OrderService, useValue: { countsByProduct: async () => ({ keychain: 7 }) } },
        {
          provide: UniverseService,
          useValue: {
            list: async () => [
              ...DEFAULT_UNIVERSES,
              { id: 'harry-potter', name: 'Harry Potter', nameFr: '', nameAr: '', image: '', banner: '', sortOrder: 50, isVisible: false },
            ],
          },
        },
      ],
    }).compileComponents();
  });

  it('lists every product with its number of orders', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const rows = el.querySelectorAll('.product-list .row');
    expect(rows.length).toBe(STARTER_PRODUCTS.length);
    expect(rows[0].textContent).toContain('7 orders');
  });

  it('has no manual best-seller switch (it is automatic)', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Show in the Best sellers section');
    const switches = el.querySelectorAll('.product-list .row')[0].querySelectorAll('.switch');
    expect(switches.length).toBe(2); // Visible + In stock
  });

  it('marks a product as sold out from the list', async () => {
    const admin = (await render()).componentInstance;
    const phoneStand = admin.products().find((p) => p.id === 'phone-stand')!;
    await admin.toggle(phoneStand, 'inStock');
    expect(fake.fieldUpdates).toContainEqual(['phone-stand', 'inStock', false]);
    expect(admin.stats().soldOut).toBe(1);
  });

  it('saves a new product with prices and colours parsed', async () => {
    const admin = (await render()).componentInstance;
    admin.newProduct();
    const d = admin.draft()!;
    d.name = 'Dragon Lamp';
    d.price = 80;
    d.oldPrice = 100;
    d.colorsText = 'Red, Black , ';
    await admin.save();
    expect(fake.saved[0]).toMatchObject({ name: 'Dragon Lamp', price: 80, oldPrice: 100, colors: ['Red', 'Black'] });
    expect(admin.products().some((p) => p.name === 'Dragon Lamp')).toBe(true);
    expect(admin.draft()).toBeNull();
  });

  it('requires a name before saving', async () => {
    const admin = (await render()).componentInstance;
    admin.newProduct();
    await admin.save();
    expect(admin.formError()).toContain('name');
    expect(fake.saved.length).toBe(0);
  });
  it('offers every universe in the editor, hidden ones marked', async () => {
    const fixture = await render();
    fixture.componentInstance.newProduct();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const options = [...el.querySelectorAll('select[name="universe"] option')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['None', 'Anime', 'Marvel', 'Disney', 'Samurai', 'Harry Potter (hidden)']);
  });
});
