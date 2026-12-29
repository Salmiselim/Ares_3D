import { TestBed } from '@angular/core/testing';

import { AdminOrders } from './admin-orders';
import { Order, OrderService, OrderStatus } from '../../order.service';

const order = (id: string, status: OrderStatus, total: number, name = 'Amira'): Order => ({
  id,
  createdAt: new Date().toISOString(),
  customerName: name,
  customerPhone: '22 123 456',
  customerAddress: 'Tunis',
  notes: '',
  productId: 'keychain',
  productName: 'Custom Keychain',
  color: 'Teal',
  quantity: 1,
  unitPrice: total,
  total,
  status,
  adminNote: '',
});

/** Stand-in for Supabase with a few orders in different states. */
class FakeOrderService {
  configured = true;
  rows: Order[] = [
    order('aaaaaaaa-0000-0000-0000-000000000001', 'new', 15),
    order('bbbbbbbb-0000-0000-0000-000000000002', 'printing', 35, 'Youssef'),
    order('cccccccc-0000-0000-0000-000000000003', 'delivered', 45),
    order('dddddddd-0000-0000-0000-000000000004', 'cancelled', 120),
  ];
  statusUpdates: [string, OrderStatus][] = [];
  list = async () => this.rows.map((o) => ({ ...o }));
  setStatus = async (id: string, status: OrderStatus) => {
    this.statusUpdates.push([id, status]);
  };
  setAdminNote = async () => {};
  remove = async () => {};
}

describe('AdminOrders', () => {
  let fake: FakeOrderService;

  async function render() {
    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    fake = new FakeOrderService();
    await TestBed.configureTestingModule({
      imports: [AdminOrders],
      providers: [{ provide: OrderService, useValue: fake }],
    }).compileComponents();
  });

  it('shows the orders still to do by default', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const cards = el.querySelectorAll('.order-list .order');
    expect(cards.length).toBe(2); // new + printing
    expect(cards[0].textContent).toContain('#AAAAAAAA');
  });

  it('counts this month without cancelled orders', async () => {
    const admin = (await render()).componentInstance;
    expect(admin.stats()).toMatchObject({ new: 1, inProgress: 1, delivered: 1, monthOrders: 3, monthRevenue: 95 });
  });

  it('moves an order to the next step', async () => {
    const fixture = await render();
    const admin = fixture.componentInstance;
    const first = admin.visibleOrders()[0];
    await admin.setStatus(first, admin.nextStatus(first)!);
    expect(fake.statusUpdates).toEqual([['aaaaaaaa-0000-0000-0000-000000000001', 'confirmed']]);
    expect(admin.orders()[0].status).toBe('confirmed');
  });

  it('finds orders by customer name or order number', async () => {
    const admin = (await render()).componentInstance;
    admin.filter.set('all');
    admin.search.set('youssef');
    expect(admin.visibleOrders().map((o) => o.customerName)).toEqual(['Youssef']);
    admin.search.set('#cccccccc');
    expect(admin.visibleOrders().length).toBe(1);
  });

  it('builds WhatsApp numbers for Tunisian phones', async () => {
    const admin = (await render()).componentInstance;
    expect(admin.whatsappNumber('22 123 456')).toBe('21622123456');
    expect(admin.whatsappNumber('+216 22 123 456')).toBe('21622123456');
  });
});
