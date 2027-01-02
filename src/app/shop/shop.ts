import { Component, DestroyRef, signal, computed, effect, linkedSignal, PLATFORM_ID, inject, afterNextRender, viewChild } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CATEGORIES, CURRENCY, Category, Product, isOnSale } from '../products';
import { DEFAULT_UNIVERSES, Universe, universeBanner, universeName } from '../universes';
import { UniverseService } from '../universe.service';
import { I18n, LANGS, LANG_LABELS, TKey } from '../i18n';
import { ThemeService } from '../theme';
import { ProductService } from '../product.service';
import { OrderRejectedError, OrderService, orderRef } from '../order.service';
import { EMAIL_CONFIG, isEmailConfigured } from '../email.config';
import { CustomRequestForm } from './custom-request-form/custom-request-form';
import { FramedImage } from '../image-frame';
import { PartnersBanner } from './partners-banner/partners-banner';
import { PhotoQuery, ProductSearch } from './product-search/product-search';
import { buildSearchIndex, searchProducts } from '../search';
import { closestProducts } from '../photo-vectors';

/** How many products "Our products" shows at first, and how many more each "See more" adds (fills rows of 2, 3 or 4). */
export const PRODUCTS_PER_PAGE = 12;

type SendState = 'idle' | 'sending' | 'success' | 'error';
type LoadState = 'loading' | 'ready' | 'error';

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomRequestForm, FramedImage, PartnersBanner, ProductSearch],
  templateUrl: './shop.html',
  styleUrl: './shop.css',
})
export class Shop {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly productService = inject(ProductService);
  private readonly universeService = inject(UniverseService);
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

  // ---------- Search (the bar above the products) ----------
  readonly query = signal('');
  readonly photo = signal<PhotoQuery | null>(null);
  private readonly searchIndex = computed(() => buildSearchIndex(this.products(), this.universes()));
  private readonly textSearch = computed(() => searchProducts(this.searchIndex(), this.query()));
  /** True while words or a photo are searched for. */
  readonly searching = computed(() => !!this.textSearch() || !!this.photo());
  /** False when no product has every word typed and the closest ones are shown instead. */
  readonly exactMatch = computed(() => this.textSearch()?.exact ?? true);
  /** The products matching the search (all of them when there is none), best match first. */
  readonly searched = computed(() => {
    const text = this.textSearch();
    const list = text ? text.hits.map((h) => h.product) : this.products();
    const scores = this.photo()?.scores;
    if (!scores) return list;
    // A photo: the products that look most like it, among those matching the words.
    const byId = new Map(list.map((p) => [p.id, p]));
    const candidates = new Map([...scores].filter(([id]) => byId.has(id)));
    return closestProducts(candidates).map((id) => byId.get(id)!);
  });
  private readonly searchBar = viewChild(ProductSearch);
  private readonly customForm = viewChild(CustomRequestForm);
  /** Set once the address has been read, so the search is not written into it before. */
  private addressRead = false;

  readonly categoryCounts = computed(() => countBy(this.searched(), (p) => p.category));
  readonly filteredProducts = computed(() => {
    const cat = this.activeCategory();
    return cat ? this.searched().filter((p) => p.category === cat) : this.searched();
  });

  /** How many of them are shown: a first batch, then more with "See more" (back to one batch when the filters change). */
  readonly shownCount = linkedSignal(() => {
    this.activeCategory();
    this.query();
    this.photo();
    return PRODUCTS_PER_PAGE;
  });
  readonly shownProducts = computed(() => this.filteredProducts().slice(0, this.shownCount()));
  readonly moreCount = computed(() => Math.max(0, this.filteredProducts().length - this.shownCount()));

  // ---------- Universes (Anime, Marvel…) and their sub-categories ----------
  /** The universes, as the admin set them up (the first four until the list has loaded). */
  readonly universes = signal<Universe[]>(DEFAULT_UNIVERSES.map((u) => ({ ...u })));
  /** Id of the open universe ('' = the universe cards are shown). */
  readonly activeUniverse = signal('');
  readonly activeInfo = computed(() => this.universes().find((u) => u.id === this.activeUniverse()) ?? null);
  readonly universeCategory = signal<Category | ''>('');

  readonly universeTiles = computed(() =>
    this.universes().map((u) => ({ u, count: this.products().filter((p) => p.universe === u.id).length })),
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
        const u = this.universeFromHash(location.hash);
        if (u === this.activeUniverse()) return;
        this.activeUniverse.set(u);
        this.universeCategory.set('');
        // Back to the plain address → show the universes again; a menu link (#products…) scrolls on its own.
        if (u || !location.hash) this.scrollTo('universes');
      };
      this.openUniverseFromAddress();
      window.addEventListener('popstate', fromAddress);
      this.destroyRef.onDestroy(() => window.removeEventListener('popstate', fromAddress));

      // A link like /?q=spiderman opens the shop with that search (handy on Instagram).
      const q = new URLSearchParams(location.search).get('q')?.trim();
      if (q) {
        this.query.set(q.slice(0, 80));
        this.scrollTo('products');
      }
      this.addressRead = true;
    });

    // The words searched for are kept in the address, so a search can be shared or reloaded.
    effect((onCleanup) => {
      const q = this.query().trim();
      if (!isPlatformBrowser(this.platformId) || !this.addressRead) return;
      const timer = setTimeout(() => {
        const url = new URL(location.href);
        if (q) url.searchParams.set('q', q);
        else url.searchParams.delete('q');
        if (url.href !== location.href) history.replaceState(history.state, '', url);
      }, 500);
      onCleanup(() => clearTimeout(timer));
    });
  }

  resultsLabel(n: number): string {
    return n === 1 ? this.t('search.result') : this.i18n.count('search.results', n);
  }

  /** "Nothing matches …", with the words kept in their own reading order in Arabic. */
  noMatchText(): string {
    return this.t('search.none', { q: '\u2068' + this.query().trim() + '\u2069' });
  }

  clearSearch(): void {
    this.searchBar()?.clear();
  }

  /** Opens the custom request form with the words searched for, and the photo if asked. */
  askCustom(withPhoto: boolean): void {
    this.customForm()?.prefill({ text: this.query(), photo: withPhoto ? this.photo()?.file : undefined });
    this.scrollTo('custom');
  }

  catLabel(c: Category | ''): string {
    return this.t(c ? (`cat.${c}` as TKey) : 'cat.other');
  }

  readonly universeBanner = universeBanner;

  /** A universe's name in the shop's language. */
  uniName(u: Universe): string {
    return universeName(u, this.i18n.lang());
  }

  /** The name of the universe with this id ('' when there is none, or it is hidden). */
  uniLabel(id: string): string {
    const u = id ? this.universes().find((x) => x.id === id) : undefined;
    return u ? this.uniName(u) : '';
  }

  countLabel(n: number): string {
    return n === 1 ? this.t('uni.item') : this.i18n.count('uni.items', n);
  }

  openUniverse(u: string): void {
    if (isPlatformBrowser(this.platformId) && location.hash !== '#' + u) {
      history.pushState({ universe: u }, '', '#' + u);
    }
    this.activeUniverse.set(u);
    this.universeCategory.set('');
    this.scrollTo('universes');
  }

  closeUniverse(): void {
    if (isPlatformBrowser(this.platformId) && this.universeFromHash(location.hash)) {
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
    // The universes load alongside; if they can't, the first four stay.
    const universes = this.universeService.list().catch((err) => {
      console.warn('Could not load the universes, showing the first four:', err?.message ?? err);
      return null;
    });
    try {
      this.products.set(await this.productService.list());
      this.loadState.set('ready');
    } catch (err) {
      console.error('Could not load products:', err);
      this.loadState.set('error');
    }
    const list = await universes;
    if (list) {
      this.universes.set(list);
      // A link to a universe that was not in the first four (e.g. /#harry-potter) opens now.
      if (isPlatformBrowser(this.platformId) && !this.activeUniverse()) this.openUniverseFromAddress();
    }
  }

  /** "#anime" → 'anime' when there is such a universe; anything else (like #products) → ''. */
  private universeFromHash(hash: string): string {
    let id = hash.replace(/^#/, '');
    try {
      id = decodeURIComponent(id);
    } catch {}
    return this.universes().some((u) => u.id === id) ? id : '';
  }

  /** Opens the universe named in the address, if any. */
  private openUniverseFromAddress(): void {
    const initial = this.universeFromHash(location.hash);
    if (!initial) return;
    this.activeUniverse.set(initial);
    this.universeCategory.set('');
    this.scrollTo('universes');
  }

  /** Shows the next products; keyboard and screen-reader users carry on from the first new one. */
  showMore(): void {
    const from = this.shownCount();
    this.shownCount.set(from + PRODUCTS_PER_PAGE);
    if (!isPlatformBrowser(this.platformId)) return;
    setTimeout(() => {
      const card = document.querySelectorAll('#products .product-grid .product-card')[from];
      card?.querySelector<HTMLButtonElement>('.product-foot .btn:not([disabled])')?.focus({ preventScroll: true });
    });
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

/** Counts items per key. */
function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  return counts;
}
