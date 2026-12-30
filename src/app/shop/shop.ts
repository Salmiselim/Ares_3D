import { Component, DestroyRef, signal, computed, PLATFORM_ID, inject, afterNextRender } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CATEGORIES, CURRENCY, Category, Product, UNIVERSES, Universe, isOnSale } from '../products';
import { I18n, LANGS, LANG_LABELS, TKey } from '../i18n';
import { ThemeService } from '../theme';
import { ProductService } from '../product.service';
import { OrderRejectedError, OrderService, orderRef } from '../order.service';
import { EMAIL_CONFIG, isEmailConfigured } from '../email.config';
import { CustomRequestForm } from './custom-request-form/custom-request-form';
import { FramedImage } from '../image-frame';
import { PartnersBanner } from './partners-banner/partners-banner';

type SendState = 'idle' | 'sending' | 'success' | 'error';
type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomRequestForm, FramedImage, PartnersBanner],
  templateUrl: './shop.html',
  styleUrl: './shop.css',
})
export class Shop {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly productService = inject(ProductService);
  private readonly orderService = inject(OrderService);
  private readonly destroyRef = inject(DestroyRef);
  readonly i18n = inject(I18n);
  readonly theme = inject(ThemeService);
  readonly t = this.i18n.t.bind(this.i18n);
  readonly langs = LANGS;
  readonly langLabels = LANG_LABELS;

  /** "DT", or "د.ت" in Arabic (the order e-mail always says DT). */
  get currency(): string {
    return this.t('card.currency');
  }
  readonly isOnSale = isOnSale;
  readonly instagramUrl = 'https://www.instagram.com/ares.3d.studio/';
  readonly contactEmail = EMAIL_CONFIG.toEmail;
  readonly year = new Date().getFullYear();

  // ---------- Catalog ----------
  readonly products = signal<Product[]>([]);
  readonly loadState = signal<LoadState>('loading');
  readonly activeCategory = signal<Category | ''>('');
  readonly categories = CATEGORIES;

  readonly bestSellers = computed(() => this.products().filter((p) => p.isBestSeller));
  readonly categoryCounts = computed(() => countBy(this.products(), (p) => p.category));
  readonly filteredProducts = computed(() => {
    const cat = this.activeCategory();
    return cat ? this.products().filter((p) => p.category === cat) : this.products();
  });

  // ---------- Universes (Anime, Marvel…) and their sub-categories ----------
  readonly activeUniverse = signal<Universe | ''>('');
  readonly universeCategory = signal<Category | ''>('');

  readonly universeTiles = computed(() =>
    UNIVERSES.map((id) => {
      const items = this.products().filter((p) => p.universe === id);
      return { id, count: items.length, cover: universeImage(id) };
    }),
  );
  /** Products of the open universe. */
  private readonly universeProducts = computed(() =>
    this.products().filter((p) => p.universe === this.activeUniverse()),
  );
  /** Sub-categories that have products in the open universe, with counts. */
  readonly universeCategories = computed(() => {
    const counts = countBy(this.universeProducts(), (p) => p.category);
    return [...CATEGORIES, ''].filter((c) => counts[c]).map((c) => ({ id: c as Category | '', count: counts[c] }));
  });
  /** The open universe's products, grouped by sub-category (or just one group when a chip is picked). */
  readonly universeGroups = computed(() => {
    const pick = this.universeCategory();
    return this.universeCategories()
      .filter((c) => !pick || c.id === pick)
      .map((c) => ({ id: c.id, products: this.universeProducts().filter((p) => p.category === c.id) }));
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
    }
    afterNextRender(() => {
      this.i18n.restore();
      if (this.productService.configured) this.loadProducts();

      // An opened universe is part of the address (e.g. /#anime), so the phone's
      // Back button closes it, and a link like /#marvel opens it directly.
      const fromAddress = () => {
        const u = universeFromHash(location.hash);
        if (u === this.activeUniverse()) return;
        this.activeUniverse.set(u);
        this.universeCategory.set('');
        // Back to the plain address → show the universes again; a menu link (#products…) scrolls on its own.
        if (u || !location.hash) this.scrollTo('universes');
      };
      const initial = universeFromHash(location.hash);
      if (initial) {
        this.activeUniverse.set(initial);
        this.scrollTo('universes');
      }
      window.addEventListener('popstate', fromAddress);
      this.destroyRef.onDestroy(() => window.removeEventListener('popstate', fromAddress));
    });
  }

  catLabel(c: Category | ''): string {
    return this.t(c ? (`cat.${c}` as TKey) : 'cat.other');
  }

  readonly universeImage = universeImage;
  readonly universeBanner = universeBanner;

  uniLabel(u: Universe | ''): string {
    return this.t(u ? (`uni.${u}` as TKey) : 'uni.other');
  }

  countLabel(n: number): string {
    return n === 1 ? this.t('uni.item') : this.i18n.count('uni.items', n);
  }

  openUniverse(u: Universe): void {
    if (isPlatformBrowser(this.platformId) && location.hash !== '#' + u) {
      history.pushState({ universe: u }, '', '#' + u);
    }
    this.activeUniverse.set(u);
    this.universeCategory.set('');
    this.scrollTo('universes');
  }

  closeUniverse(): void {
    if (isPlatformBrowser(this.platformId) && universeFromHash(location.hash)) {
      if (history.state?.universe) {
        history.back(); // returns to the page before, like the phone's Back button
      } else {
        history.replaceState(null, '', location.pathname + location.search); // opened from a shared link
      }
    }
    this.activeUniverse.set('');
    this.scrollTo('universes');
  }

  setUniverseCategory(c: Category | ''): void {
    this.universeCategory.set(this.universeCategory() === c ? '' : c);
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

  setCategory(cat: Category): void {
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
    this.scrollTo('products');
  }

  private scrollTo(id: string): void {
    if (!isPlatformBrowser(this.platformId)) return;
    setTimeout(() => document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
  }

  async submitOrder(): Promise<void> {
    const product = this.selectedProduct();
    if (!product || !product.inStock) return;

    if (!this.customerName().trim() || !this.customerPhone().trim() || !this.customerAddress().trim()) {
      this.errorMessage.set(this.t('order.errFields'));
      return;
    }

    if (product.colors.length && !this.color()) {
      this.errorMessage.set(this.t('order.errColour'));
      return;
    }

    const canSave = this.orderService.configured;
    if (!canSave && !isEmailConfigured()) {
      this.errorMessage.set(this.t('order.errNotConfigured'));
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
          this.errorMessage.set(this.i18n.dbMessage(err.message));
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
      this.errorMessage.set(this.t('order.errFailed'));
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

/** "#anime" → 'anime'; anything else → ''. */
const universeFromHash = (hash: string): Universe | '' => {
  const id = hash.replace(/^#/, '');
  return (UNIVERSES as readonly string[]).includes(id) ? (id as Universe) : '';
};

/** The universe's photo, in public/universes/ (e.g. anime.jpg). */
export const universeImage = (u: Universe): string => `universes/${u}.jpg`;

/** Banner shown when a universe is opened; universes not listed reuse their tile photo. */
const UNIVERSE_BANNERS: Partial<Record<Universe, string>> = {
  anime: 'universes/anime-banner.jpg',
  marvel: 'universes/marvel-banner.jpg',
  disney: 'universes/disney-banner.jpg',
  samurai: 'universes/samurai-banner.jpg',
};
export const universeBanner = (u: Universe): string => UNIVERSE_BANNERS[u] ?? universeImage(u);

/** Counts items per key. */
function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  return counts;
}
