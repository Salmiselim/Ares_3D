import { Component, signal, computed, PLATFORM_ID, inject, afterNextRender } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CURRENCY, Product, isOnSale } from '../products';
import { ProductService } from '../product.service';
import { OrderRejectedError, OrderService, orderRef } from '../order.service';
import { EMAIL_CONFIG, isEmailConfigured } from '../email.config';
import { CustomRequestForm } from './custom-request-form/custom-request-form';

type SendState = 'idle' | 'sending' | 'success' | 'error';
type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomRequestForm],
  templateUrl: './shop.html',
  styleUrl: './shop.css',
})
export class Shop {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly productService = inject(ProductService);
  private readonly orderService = inject(OrderService);

  readonly currency = CURRENCY;
  readonly isOnSale = isOnSale;
  readonly instagramUrl = 'https://www.instagram.com/ares.3d.studio/';
  readonly contactEmail = EMAIL_CONFIG.toEmail;
  readonly year = new Date().getFullYear();

  // ---------- Catalog ----------
  readonly products = signal<Product[]>([]);
  readonly loadState = signal<LoadState>('loading');
  readonly activeCategory = signal<string>('');

  readonly bestSellers = computed(() => this.products().filter((p) => p.isBestSeller));
  readonly categories = computed(() =>
    [...new Set(this.products().map((p) => p.category).filter(Boolean))].sort(),
  );
  readonly filteredProducts = computed(() => {
    const cat = this.activeCategory();
    return cat ? this.products().filter((p) => p.category === cat) : this.products();
  });

  // ---------- Order window ----------
  readonly selectedProduct = signal<Product | null>(null);
  readonly activeImage = signal<number>(0);
  readonly quantity = signal<number>(1);
  readonly color = signal<string>('');
  readonly customerName = signal<string>('');
  readonly customerPhone = signal<string>('');
  readonly customerAddress = signal<string>('');
  readonly notes = signal<string>('');
  readonly sendState = signal<SendState>('idle');
  readonly errorMessage = signal<string>('');
  readonly orderRefShown = signal<string>('');

  readonly orderTotal = computed(() => {
    const p = this.selectedProduct();
    if (!p) return 0;
    return p.price * Math.max(1, this.quantity());
  });

  constructor() {
    if (!this.productService.configured) {
      // Not connected to Supabase yet: the starter products are pre-rendered as-is.
      this.loadProducts();
    } else {
      afterNextRender(() => this.loadProducts());
    }
  }

  async loadProducts(): Promise<void> {
    this.loadState.set('loading');
    try {
      this.products.set(await this.productService.list());
      this.loadState.set('ready');
    } catch (err) {
      console.error('Could not load products:', err);
      this.loadState.set('error');
    }
  }

  setCategory(cat: string): void {
    this.activeCategory.set(this.activeCategory() === cat ? '' : cat);
  }

  openOrder(product: Product): void {
    this.selectedProduct.set(product);
    this.activeImage.set(0);
    this.quantity.set(1);
    this.color.set(product.colors.length === 1 ? product.colors[0] : '');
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
    if (!product || !product.inStock) return;

    if (!this.customerName().trim() || !this.customerPhone().trim() || !this.customerAddress().trim()) {
      this.errorMessage.set('Please fill in your name, phone and address.');
      return;
    }

    if (product.colors.length && !this.color()) {
      this.errorMessage.set('Please choose a colour.');
      return;
    }

    const canSave = this.orderService.configured;
    if (!canSave && !isEmailConfigured()) {
      this.errorMessage.set('Order delivery is not configured yet. Please contact us directly on Instagram.');
      return;
    }

    if (!isPlatformBrowser(this.platformId)) return;

    this.sendState.set('sending');
    this.errorMessage.set('');

    const id = crypto.randomUUID();
    const ref = orderRef(id);

    // 1. Save the order in the database (shows up in the admin Orders tab).
    let saved = false;
    if (canSave) {
      try {
        await this.orderService.place({
          id,
          customerName: this.customerName(),
          customerPhone: this.customerPhone(),
          customerAddress: this.customerAddress(),
          notes: this.notes(),
          productId: product.id,
          color: this.color(),
          quantity: this.quantity(),
        });
        saved = true;
      } catch (err) {
        if (err instanceof OrderRejectedError) {
          // Sold out, hidden or wrong colour: tell the customer, don't email.
          this.errorMessage.set(err.message);
          this.sendState.set('error');
          return;
        }
        console.error('Order could not be saved, sending the email only:', err);
      }
    }

    // 2. Email the order, as before.
    let emailed = false;
    if (isEmailConfigured()) {
      const params = {
        customer_name: this.customerName(),
        customer_phone: this.customerPhone(),
        customer_address: this.customerAddress(),
        product_name: this.color() ? `${product.name} — ${this.color()}` : product.name,
        product_price: `${product.price} ${CURRENCY}`,
        quantity: String(this.quantity()),
        total: `${this.orderTotal()} ${CURRENCY}`,
        notes: `Order #${ref}${saved ? '' : ' (NOT saved in admin)'} — ${this.notes() || 'no notes'}`,
        order_date: new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
      };
      try {
        const emailjs = (await import('@emailjs/browser')).default;
        await emailjs.send(EMAIL_CONFIG.serviceId, EMAIL_CONFIG.templateId, params, {
          publicKey: EMAIL_CONFIG.publicKey,
        });
        emailed = true;
      } catch (err) {
        console.error('Order email failed:', err);
      }
    }

    if (saved || emailed) {
      this.orderRefShown.set(ref);
      this.sendState.set('success');
      this.resetForm();
    } else {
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
