/* ============================================
   ARES 3D Studio — Product model
   --------------------------------------------
   Products are managed from the admin page (/admin) and stored in
   Supabase. The STARTER_PRODUCTS below are only shown while Supabase
   is not set up yet (see supabase.config.ts).
   ============================================ */

/** The fixed product types. Labels are translated in i18n.ts (cat.<id>). */
export const CATEGORIES = ['figurines', 'katanas', 'keychains', 'masks', 'props'] as const;
export type Category = (typeof CATEGORIES)[number];

/** The universes shown in "Shop by universe". Labels are in i18n.ts (uni.<id>). */
export const UNIVERSES = ['anime', 'marvel', 'disney', 'samurai'] as const;
export type Universe = (typeof UNIVERSES)[number];

export interface Product {
  id: string;
  name: string;
  price: number;              // numeric only — currency added by the site
  oldPrice: number | null;    // shown crossed out when higher than price
  description: string;        // short text on the card
  details: string;            // longer text in the order window
  category: Category | '';    // one of CATEGORIES ('' = none yet)
  universe: Universe | '';    // one of UNIVERSES ('' = none)
  badge: string;              // optional ribbon like "New"
  images: string[];           // photo URLs; the first one is the cover
  colors: string[];           // colours the customer can choose from
  material: string;
  dimensions: string;
  leadTime: string;           // e.g. "3–5 days"
  isBestSeller: boolean;
  isVisible: boolean;
  inStock: boolean;
  sortOrder: number;
}

export const CURRENCY = 'DT';   // Tunisian Dinar

export const emptyProduct = (): Product => ({
  id: '',
  name: '',
  price: 0,
  oldPrice: null,
  description: '',
  details: '',
  category: '',
  universe: '',
  badge: '',
  images: [],
  colors: [],
  material: '',
  dimensions: '',
  leadTime: '',
  isBestSeller: false,
  isVisible: true,
  inStock: true,
  sortOrder: 0,
});

const starter = (p: Partial<Product> & Pick<Product, 'id' | 'name' | 'price' | 'description'>): Product => ({
  ...emptyProduct(),
  ...p,
});

export const STARTER_PRODUCTS: Product[] = [
  starter({
    id: 'keychain',
    name: 'Custom Keychain',
    price: 15,
    category: 'keychains',
    universe: 'anime',
    description: 'Personalised 3D-printed keychain. Pick your name, logo or favourite character.',
    isBestSeller: true,
    leadTime: '3–5 days',
    sortOrder: 10,
  }),
  starter({
    id: 'phone-stand',
    name: 'Phone Stand',
    price: 35,
    description: 'Sleek desktop stand with adjustable angle. Fits all phone sizes.',
    leadTime: '3–5 days',
    sortOrder: 20,
  }),
  starter({
    id: 'miniature',
    name: 'Tabletop Miniature',
    price: 45,
    category: 'figurines',
    description: 'High-detail miniature for D&D, Warhammer or display. Unpainted or painted.',
    badge: 'Made to order',
    leadTime: '5–7 days',
    sortOrder: 30,
  }),
  starter({
    id: 'custom-figurine',
    name: 'Custom Figurine',
    price: 120,
    category: 'figurines',
    description: 'Send us a reference — we model and print a one-of-a-kind figurine of you, your pet or your character.',
    leadTime: '7–10 days',
    sortOrder: 40,
  }),
];

/** True when the product has a real discount to show. */
export const isOnSale = (p: Product): boolean => p.oldPrice != null && p.oldPrice > p.price;
