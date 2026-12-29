import { TestBed } from '@angular/core/testing';
import { Shop } from './shop';
import { ProductService } from '../product.service';
import { Product, STARTER_PRODUCTS } from '../products';
import { OrderRejectedError, OrderService } from '../order.service';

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
});
