import { TestBed } from '@angular/core/testing';

import { AdminRequests } from './admin-requests';
import { CustomRequest, CustomRequestService, RequestStatus } from '../../custom-request.service';

const request = (id: string, status: RequestStatus, name = 'Amira'): CustomRequest => ({
  id,
  createdAt: new Date().toISOString(),
  customerName: name,
  customerPhone: '22 123 456',
  description: 'A figurine of my cat',
  size: '10 cm',
  quantity: 1,
  budget: '80 DT',
  images: ['https://example.test/cat.jpg'],
  status,
  adminNote: '',
});

class FakeRequestService {
  configured = true;
  rows = [
    request('aaaaaaaa-0000-0000-0000-000000000001', 'new'),
    request('bbbbbbbb-0000-0000-0000-000000000002', 'quoted', 'Youssef'),
    request('cccccccc-0000-0000-0000-000000000003', 'done'),
  ];
  statusUpdates: [string, RequestStatus][] = [];
  removed: string[] = [];
  list = async () => this.rows.map((r) => ({ ...r }));
  setStatus = async (id: string, s: RequestStatus) => {
    this.statusUpdates.push([id, s]);
  };
  setAdminNote = async () => {};
  remove = async (r: CustomRequest) => {
    this.removed.push(r.id);
  };
}

describe('AdminRequests', () => {
  let fake: FakeRequestService;

  async function render() {
    const fixture = TestBed.createComponent(AdminRequests);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(async () => {
    fake = new FakeRequestService();
    await TestBed.configureTestingModule({
      imports: [AdminRequests],
      providers: [{ provide: CustomRequestService, useValue: fake }],
    }).compileComponents();
  });

  it('shows open requests with their reference photos', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const cards = el.querySelectorAll('.order-list .order');
    expect(cards.length).toBe(2); // new + quoted
    expect(cards[0].textContent).toContain('A figurine of my cat');
    expect(cards[0].querySelector('.ref-photos img')).not.toBeNull();
  });

  it('moves a request to the next step', async () => {
    const admin = (await render()).componentInstance;
    const first = admin.visibleRequests()[0];
    await admin.setStatus(first, admin.nextStatus(first)!);
    expect(fake.statusUpdates).toEqual([['aaaaaaaa-0000-0000-0000-000000000001', 'quoted']]);
  });

  it('deletes a request after confirming', async () => {
    const admin = (await render()).componentInstance;
    admin.confirmDelete.set(admin.requests()[1]);
    await admin.doDelete();
    expect(fake.removed).toEqual(['bbbbbbbb-0000-0000-0000-000000000002']);
    expect(admin.requests().length).toBe(2);
  });
});
