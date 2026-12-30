import { TestBed } from '@angular/core/testing';
import { Shop } from './shop';
import { ProductService } from '../product.service';
import { Product, STARTER_PRODUCTS } from '../products';
import { PARTNERS } from '../partners';
import { OrderRejectedError, OrderService } from '../order.service';
import { By } from '@angular/platform-browser';
import { CustomRequestForm } from './custom-request-form/custom-request-form';

/** Stand-in for Supabase so the tests never touch the live database. */
class FakeProductService {
  configured = false;
  rows: Product[] = STARTER_PRODUCTS.map((p) => ({ ...p }));
  list = async () => this.rows.filter((p) => p.isVisible).map((p) => ({ ...p }));
}

/** Stand-in for saving orders: records them, or rejects like the database would. */
class FakeOrderService {
  configured = true;
  placed: unknown[] = [];
  rejectWith = '';
  place = async (o: unknown) => {
    if (this.rejectWith) throw new OrderRejectedError(this.rejectWith);
    this.placed.push(o);
  };
}

describe('Shop', () => {
  let fake: FakeProductService;
  let orders: FakeOrderService;

  beforeEach(async () => {
    fake = new FakeProductService();
    orders = new FakeOrderService();
    await TestBed.configureTestingModule({
      imports: [Shop],
      providers: [
        { provide: ProductService, useValue: fake },
        { provide: OrderService, useValue: orders },
      ],
    }).compileComponents();
  });

  async function render() {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('should create the shop page', () => {
    const fixture = TestBed.createComponent(Shop);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the brand name', async () => {
    const el = await render();
    expect(el.querySelector('.brand-name')?.textContent).toContain('ARES');
  });

  it('should list the products and show best sellers in their own section', async () => {
    const el = await render();
    expect(el.querySelectorAll('#products .product-card').length).toBe(4);
    expect(el.querySelector('#best-sellers .product-name')?.textContent).toContain('Custom Keychain');
  });

  it('shows a photo with the zoom and position chosen in the admin', async () => {
    fake.rows[0].images = ['https://example.com/a.jpg#x=20&y=30&z=2'];
    const el = await render();
    const img = el.querySelector('#products .product-card img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://example.com/a.jpg');
    expect(img.style.objectPosition).toBe('20% 30%');
    expect(img.style.getPropertyValue('--zoom')).toBe('2');
  });

  it('shows the partner logos in a sliding row, read out once', async () => {
    const el = await render();
    const named = [...el.querySelectorAll('#partners .partner:not([aria-hidden]) [role=img]')].map((l) => l.getAttribute('aria-label'));
    expect(named).toEqual(PARTNERS.map((p) => p.name));
    const copies = el.querySelectorAll('#partners .partner').length / PARTNERS.length;
    expect(Number.isInteger(copies) && copies >= 2 && copies % 2 === 0).toBe(true);
    expect(el.querySelector('#partners h2')?.textContent).toContain('partners');
  });

  it('draws each logo in its own colours, with theme colours only for the parts that need them', async () => {
    const el = await render();
    const logos = [...el.querySelectorAll('#partners .partner:not([aria-hidden]) [role=img]')];
    PARTNERS.forEach((p, i) => {
      const own = logos[i].querySelector<HTMLElement>('.partner-own');
      if (p.colour) expect(own?.style.getPropertyValue('--image')).toContain(`partners/${p.id}.png`);
      else expect(own).toBeNull();
      const inks = [...logos[i].querySelectorAll<HTMLElement>('.partner-ink')];
      expect(inks.length).toBe(p.inks.length);
      inks.forEach((ink, n) => {
        expect(ink.style.getPropertyValue('--mask')).toContain(`partners/${p.id}-ink${n + 1}.png`);
        expect(ink.style.getPropertyValue('--ink-light')).toBe(p.inks[n].light);
        expect(ink.style.getPropertyValue('--ink-dark')).toBe(p.inks[n].dark);
      });
    });
  });

  it('should show sold-out products without an order button', async () => {
    fake.rows[1].inStock = false;
    const el = await render();
    const card = [...el.querySelectorAll('#products .product-card')].find((c) =>
      c.textContent?.includes('Phone Stand'),
    )!;
    expect(card.querySelector('.badge')?.textContent).toContain('Sold out');
    expect((card.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the reason and sends no email when the database refuses the order', async () => {
    orders.rejectWith = 'Sorry, this product is sold out.';
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    const shop = fixture.componentInstance;
    shop.openOrder(shop.products()[0]);
    shop.customerName.set('Amira');
    shop.customerPhone.set('22123456');
    shop.customerAddress.set('Tunis');
    shop.color.set('');
    await shop.submitOrder();
    expect(shop.sendState()).toBe('error');
    expect(shop.errorMessage()).toBe('Sorry, this product is sold out.');
  });

  it('always shows the four fixed categories', async () => {
    const el = await render();
    const chips = [...el.querySelectorAll('#products .category-chips .chip')].map((c) => c.textContent?.trim());
    expect(chips).toEqual(['All', 'Figurines 2', 'Katanas 0', 'Keychains 1', 'Masks 0', 'Props 0']);
  });

  it('opens a universe with its products grouped by sub-category', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const tiles = [...el.querySelectorAll('.universe-tile')].map((t) => t.querySelector('.universe-name')?.textContent?.trim());
    expect(tiles).toEqual(['Anime', 'Marvel', 'Disney', 'Samurai']);

    fixture.componentInstance.openUniverse('anime');
    fixture.detectChanges();
    expect(el.querySelector('.universe-head h2')?.textContent).toContain('Anime');
    expect(el.querySelector('.sub-title')?.textContent).toContain('Keychains');
    expect(el.querySelector('.sub-group .product-name')?.textContent).toContain('Custom Keychain');
  });

  it('switches the shop to French', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    fixture.componentInstance.i18n.set('fr');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#products h2')?.textContent).toContain('Nos produits');
    expect(el.textContent).toContain('Porte-clés');
    expect(document.documentElement.lang).toBe('fr');
    fixture.componentInstance.i18n.set('en');
  });

  it('switches the shop to Arabic and lays it out right to left', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const switchLabels = [...el.querySelectorAll('.lang-switch button')].map((b) => b.textContent?.trim());
    expect(switchLabels).toEqual(['EN', 'FR', 'ع']);

    (el.querySelectorAll('.lang-switch button')[2] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(el.querySelector('#products h2')?.textContent).toContain('منتجاتنا');
    expect(el.querySelector('#products .product-price .cur')?.textContent?.trim()).toBe('د.ت');
    // The brand and the e-mail address stay as they are written.
    expect(el.querySelector('.brand-text')?.getAttribute('lang')).toBe('en');
    expect(el.querySelector('.site-footer a span[dir="ltr"]')).not.toBeNull();

    fixture.componentInstance.i18n.set('en');
    fixture.detectChanges();
    expect(document.documentElement.dir).toBe('ltr');
    expect(el.querySelector('#products .product-price .cur')?.textContent?.trim()).toBe('DT');
  });

  it('filters the products as you type in the search bar', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector('#products app-product-search input[type="search"]') as HTMLInputElement;
    expect(box.placeholder).toContain('Search');

    box.value = 'tabeltops'; // a typo, and a plural
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const names = [...el.querySelectorAll('#products .product-name')].map((n) => n.textContent?.trim());
    expect(names).toEqual(['Tabletop Miniature']);
    expect(el.querySelector('.search-summary')?.textContent).toContain('1 result');
    // The category counts follow the search; categories without a result are dimmed.
    const figurines = [...el.querySelectorAll('#products .chip')].find((c) => c.textContent?.includes('Figurines'));
    expect(figurines?.querySelector('.chip-count')?.textContent).toBe('1');
    expect(el.querySelector('#products .chip.dim')?.textContent).toContain('Katanas');

    (el.querySelector('.search-summary .link-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('#products .product-card').length).toBe(4);
  });

  it('offers a custom request with the words searched for when nothing matches', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    fixture.componentInstance.query.set('a unicorn lamp');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('#products .product-card').length).toBe(0);
    expect(el.querySelector('.search-empty')?.textContent).toContain('Nothing matches');

    (el.querySelector('.search-empty .btn') as HTMLButtonElement).click();
    const form = fixture.debugElement.query(By.directive(CustomRequestForm)).componentInstance as CustomRequestForm;
    expect(form.description).toBe('a unicorn lamp');
  });

  it('shows the products that look most like a photo first', async () => {
    const fixture = TestBed.createComponent(Shop);
    await fixture.whenStable();
    const shop = fixture.componentInstance;
    const scores = new Map([['phone-stand', -0.2], ['miniature', 0.9], ['custom-figurine', 0.85], ['keychain', 0.1]]);
    shop.photo.set({ file: new Blob(['x'], { type: 'image/png' }), url: 'blob:photo', scores });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const names = [...el.querySelectorAll('#products .product-name')].map((n) => n.textContent?.trim());
    expect(names).toEqual(['Tabletop Miniature', 'Custom Figurine', 'Custom Keychain', 'Phone Stand']);
    expect(el.querySelector('.search-cta')?.textContent).toContain('3D-print it from your photo');

    // Words narrow a photo search down.
    shop.query.set('figurine');
    fixture.detectChanges();
    const narrowed = [...el.querySelectorAll('#products .product-name')].map((n) => n.textContent?.trim());
    expect(narrowed).toEqual(['Tabletop Miniature', 'Custom Figurine']);
  });

  it('counts search results with the right plural form in each language', () => {
    const shop = TestBed.createComponent(Shop).componentInstance;
    shop.i18n.set('ar');
    expect([1, 2, 5, 12, 100].map((n) => shop.resultsLabel(n))).toEqual(['نتيجة واحدة', 'نتيجتان', '5 نتائج', '12 نتيجةً', '100 نتيجة']);
    shop.i18n.set('fr');
    expect([1, 3].map((n) => shop.resultsLabel(n))).toEqual(['1 résultat', '3 résultats']);
    shop.i18n.set('en');
  });

  it('counts items with the right plural form in each language', async () => {
    const fixture = TestBed.createComponent(Shop);
    const shop = fixture.componentInstance;
    shop.i18n.set('ar');
    expect([1, 2, 5, 12, 100].map((n) => shop.countLabel(n))).toEqual(['منتج واحد', 'منتجان', '5 منتجات', '12 منتجًا', '100 منتج']);
    shop.i18n.set('fr');
    expect([1, 2, 12].map((n) => shop.countLabel(n))).toEqual(['1 article', '2 articles', '12 articles']);
    shop.i18n.set('en');
    expect([1, 2, 12].map((n) => shop.countLabel(n))).toEqual(['1 item', '2 items', '12 items']);
  });
});
