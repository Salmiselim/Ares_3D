import { Component, signal, computed, PLATFORM_ID, inject } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { PRODUCTS, CURRENCY, Product } from './products';
import { EMAIL_CONFIG, isEmailConfigured } from './email.config';

type SendState = 'idle' | 'sending' | 'success' | 'error';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private platformId = inject(PLATFORM_ID);

  readonly currency = CURRENCY;
  readonly products = PRODUCTS;
  readonly instagramUrl = 'https://www.instagram.com/ares.3d.studio/';
  readonly contactEmail = EMAIL_CONFIG.toEmail;
  readonly year = new Date().getFullYear();

  readonly selectedProduct = signal<Product | null>(null);
  readonly quantity = signal<number>(1);
  readonly customerName = signal<string>('');
  readonly customerPhone = signal<string>('');
  readonly customerAddress = signal<string>('');
  readonly notes = signal<string>('');
  readonly sendState = signal<SendState>('idle');
  readonly errorMessage = signal<string>('');

  readonly orderTotal = computed(() => {
    const p = this.selectedProduct();
    if (!p) return 0;
    return p.price * Math.max(1, this.quantity());
  });

  openOrder(product: Product): void {
    this.selectedProduct.set(product);
    this.quantity.set(1);
    this.sendState.set('idle');
    this.errorMessage.set('');
    if (isPlatformBrowser(this.platformId)) {
      document.body.style.overflow = 'hidden';
    }
  }

  closeOrder(): void {
    this.selectedProduct.set(null);
    if (isPlatformBrowser(this.platformId)) {
      document.body.style.overflow = '';
    }
  }

  changeQty(delta: number): void {
    this.quantity.set(Math.max(1, this.quantity() + delta));
  }

  scrollToProducts(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
  }

  async submitOrder(): Promise<void> {
    const product = this.selectedProduct();
    if (!product) return;

    if (!this.customerName().trim() || !this.customerPhone().trim() || !this.customerAddress().trim()) {
      this.errorMessage.set('Please fill in your name, phone and address.');
      return;
    }

    if (!isEmailConfigured()) {
      this.errorMessage.set('Order delivery is not configured yet. Please contact us directly on Instagram.');
      return;
    }

    if (!isPlatformBrowser(this.platformId)) return;

    this.sendState.set('sending');
    this.errorMessage.set('');

    const params = {
      customer_name: this.customerName(),
      customer_phone: this.customerPhone(),
      customer_address: this.customerAddress(),
      product_name: product.name,
      product_price: `${product.price} ${CURRENCY}`,
      quantity: String(this.quantity()),
      total: `${this.orderTotal()} ${CURRENCY}`,
      notes: this.notes() || '—',
      order_date: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
    };

    try {
      const emailjs = (await import('@emailjs/browser')).default;
      await emailjs.send(
        EMAIL_CONFIG.serviceId,
        EMAIL_CONFIG.templateId,
        params,
        { publicKey: EMAIL_CONFIG.publicKey },
      );
      this.sendState.set('success');
      this.resetForm();
    } catch (err: any) {
      console.error('Order send failed:', err);
      this.errorMessage.set('Sorry, the order could not be sent. Please try again, or DM us on Instagram.');
      this.sendState.set('error');
    }
  }

  private resetForm(): void {
    this.customerName.set('');
    this.customerPhone.set('');
    this.customerAddress.set('');
    this.notes.set('');
  }
}
