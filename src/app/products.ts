/* ============================================
   ARES 3D Studio — Product catalog
   --------------------------------------------
   Edit this list to manage what shows up on the website.
   - To ADD a product: copy a block and change the fields.
   - To REMOVE a product: delete its block.
   - To CHANGE a price/name/image: edit the field in-place.

   Image: drop the picture into the `public/` folder and reference it
          by filename (e.g. 'keychain.jpg'). If you leave the image
          field empty, a placeholder icon is shown automatically.
   ============================================ */

export interface Product {
  id: string;
  name: string;
  price: number;       // numeric only — currency symbol added by the site
  description: string;
  image?: string;      // filename in /public, or full URL. Optional.
  badge?: string;      // optional ribbon like "New", "Best seller"
}

export const CURRENCY = 'DT';   // Tunisian Dinar
export const PRODUCTS: Product[] = [
  {
    id: 'keychain',
    name: 'Custom Keychain',
    price: 15,
    description: 'Personalised 3D-printed keychain. Pick your name, logo or favourite character.',
    badge: 'Best seller',
  },
  {
    id: 'phone-stand',
    name: 'Phone Stand',
    price: 35,
    description: 'Sleek desktop stand with adjustable angle. Fits all phone sizes.',
  },
  {
    id: 'miniature',
    name: 'Tabletop Miniature',
    price: 45,
    description: 'High-detail miniature for D&D, Warhammer or display. Unpainted or painted.',
    badge: 'Made to order',
  },
  {
    id: 'custom-figurine',
    name: 'Custom Figurine',
    price: 120,
    description: 'Send us a reference — we model and print a one-of-a-kind figurine of you, your pet or your character.',
  },
];
