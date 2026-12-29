import { TestBed } from '@angular/core/testing';

import { CustomRequestForm } from './custom-request-form';
import { CustomRequestService, NewCustomRequest } from '../../custom-request.service';
import { EMAIL_CONFIG } from '../../email.config';

/** Stand-in for Supabase: records requests instead of saving them. */
class FakeRequestService {
  configured = true;
  sent: NewCustomRequest[] = [];
  fail = false;
  uploadPhoto = async (file: File) => `https://example.test/${file.name}`;
  send = async (r: NewCustomRequest) => {
    if (this.fail) throw new Error('offline');
    this.sent.push(r);
  };
}

describe('CustomRequestForm', () => {
  let fake: FakeRequestService;
  const realKey = EMAIL_CONFIG.publicKey;

  // Turn EmailJS off so the tests never send a real email.
  beforeEach(() => (EMAIL_CONFIG.publicKey = 'YOUR_TEST_KEY'));
  afterEach(() => (EMAIL_CONFIG.publicKey = realKey));

  async function render() {
    const fixture = TestBed.createComponent(CustomRequestForm);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  function fill(form: CustomRequestForm) {
    form.description = 'A 10 cm figurine of my cat';
    form.name = 'Amira';
    form.phone = '22123456';
    form.size = '10 cm';
    form.quantity = 2;
  }

  beforeEach(async () => {
    fake = new FakeRequestService();
    await TestBed.configureTestingModule({
      imports: [CustomRequestForm],
      providers: [{ provide: CustomRequestService, useValue: fake }],
    }).compileComponents();
  });

  it('shows the form with the photo picker', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.textContent).toContain('Have a custom idea?');
    expect(el.querySelector('input[type=file]')).not.toBeNull();
  });

  it('asks for contact details and an idea before sending', async () => {
    const form = (await render()).componentInstance;
    await form.submit();
    expect(form.error()).toContain('name and phone');
    form.name = 'Amira';
    form.phone = '22123456';
    await form.submit();
    expect(form.error()).toContain('what you would like');
    expect(fake.sent.length).toBe(0);
  });

  it('saves the request with its photos and shows the request number', async () => {
    const form = (await render()).componentInstance;
    fill(form);
    await form.onPhotosPicked({ target: { files: [new File(['x'], 'cat.jpg', { type: 'image/jpeg' })], value: '' } } as any);
    await form.submit();
    expect(fake.sent[0]).toMatchObject({
      customerName: 'Amira',
      description: 'A 10 cm figurine of my cat',
      quantity: 2,
      images: ['https://example.test/cat.jpg'],
    });
    expect(form.state()).toBe('success');
    expect(form.ref()).toBe(fake.sent[0].id.slice(0, 8).toUpperCase());
  });

  it('keeps at most 3 reference photos', async () => {
    const form = (await render()).componentInstance;
    const files = ['a', 'b', 'c', 'd'].map((n) => new File(['x'], `${n}.jpg`, { type: 'image/jpeg' }));
    await form.onPhotosPicked({ target: { files, value: '' } } as any);
    expect(form.photos().length).toBe(3);
    expect(form.canAddPhoto()).toBe(false);
  });
});
