import { Product, emptyProduct } from './products';
import { buildSearchIndex, editDistance, normalize, queryWords, searchProducts } from './search';
import { DEFAULT_UNIVERSES, Universe } from './universes';

const product = (p: Partial<Product>): Product => ({ ...emptyProduct(), ...p });

const CATALOGUE = [
  product({ id: 'spidey', name: 'Spider-Man Mask (Classic)', category: 'masks', universe: 'marvel', description: 'Wearable mask with the web pattern.' }),
  product({ id: 'deadpool', name: 'Deadpool Mask', category: 'masks', universe: 'marvel', description: 'Full-face mask, painted red and black.' }),
  product({ id: 'luffy', name: 'Luffy Gear 5 Figurine', category: 'figurines', universe: 'anime', description: 'Hand-painted figurine.' }),
  product({ id: 'katana', name: 'Demon Slayer Katana', category: 'katanas', universe: 'anime', description: 'Tanjiro’s black blade, full size.' }),
  product({ id: 'sanji', name: 'Sanji', category: 'keychains', universe: 'anime', description: 'Keychain of the cook.' }),
  product({ id: 'porsche', name: 'Porsche 911 GT3 Model', category: 'props', colors: ['Yellow', 'Red'], description: 'Scale model car.' }),
];
const index = buildSearchIndex(CATALOGUE);
const ids = (query: string) => searchProducts(index, query)?.hits.map((h) => h.product.id);

describe('shop search', () => {
  it('ignores capitals, accents and punctuation, and unifies Arabic letter forms', () => {
    expect(normalize('ÉPÉE — Porte-Clés!')).toBe('epee porte cles');
    expect(normalize('أقنعة')).toBe(normalize('اقنعه'));
    expect(normalize('مجسّمات')).toBe('مجسمات');
    expect(normalize('٣ قطع')).toBe('3 قطع');
  });

  it('shows everything for an empty query', () => {
    expect(searchProducts(index, '   ')).toBeNull();
  });

  it('finds products by name, best match first', () => {
    expect(ids('deadpool')).toEqual(['deadpool']);
    expect(ids('mask')?.slice(0, 2).sort()).toEqual(['deadpool', 'spidey']);
  });

  it('finds words written together or apart', () => {
    expect(ids('spiderman')).toEqual(['spidey']);
    expect(ids('spider man')).toEqual(['spidey']);
    expect(ids('pool')).toEqual(['deadpool']);
  });

  it('does not find short words inside longer ones', () => {
    expect(ids('car')).toEqual(['porsche']); // the word car, not the c-a-r inside another word
    expect(ids('ear')).toEqual([]); // not inside wearable
  });

  it('finds categories and universes in English, French and Arabic', () => {
    for (const q of ['masks', 'masque', 'masques', 'قناع', 'أقنعة']) expect(ids(q)?.sort()).toEqual(['deadpool', 'spidey']);
    for (const q of ['porte-clé', 'porte clés', 'keychain', 'ميداليات']) expect(ids(q)).toEqual(['sanji']);
    for (const q of ['sword', 'épée', 'سيف', 'الكاتانا']) expect(ids(q)).toEqual(['katana']);
    expect(ids('figurines anime')).toEqual(['luffy']);
  });

  it('forgives typos, but only when nothing matches as typed', () => {
    expect(ids('deadpol')).toEqual(['deadpool']);
    expect(ids('katanna')).toEqual(['katana']);
    expect(ids('spidrman')).toEqual(['spidey']);
    expect(editDistance('luffy', 'fluffy', 1)).toBe(1);
    expect(ids('luffy')).toEqual(['luffy']);
  });

  it('skips little words and needs every other word', () => {
    expect(queryWords('a mask for my brother')).toEqual(['mask', 'brother']);
    expect(queryWords('un masque de spiderman')).toEqual(['masque', 'spiderman']);
    expect(ids('red mask')).toEqual(['deadpool']);
  });

  it('falls back to the closest products when none has every word', () => {
    const result = searchProducts(index, 'spiderman unicorn');
    expect(result?.exact).toBe(false);
    expect(result?.hits.map((h) => h.product.id)).toEqual(['spidey']);
    expect(searchProducts(index, 'unicorn')).toEqual({ hits: [], exact: true });
  });

  it('finds products by the name of a universe added in the admin, in its languages', () => {
    const hp: Universe = { id: 'harry-potter', name: 'Harry Potter', nameFr: '', nameAr: 'هاري بوتر', image: '', banner: '', sortOrder: 50, isVisible: true };
    const list = [product({ id: 'wand', name: 'Elder Wand', category: 'props', universe: 'harry-potter' }), ...CATALOGUE];
    const idx = buildSearchIndex(list, [...DEFAULT_UNIVERSES, hp]);
    expect(searchProducts(idx, 'harry potter')?.hits.map((h) => h.product.id)).toEqual(['wand']);
    expect(searchProducts(idx, 'هاري')?.hits.map((h) => h.product.id)).toEqual(['wand']);
    // A universe that is gone (or hidden) is not searched.
    expect(searchProducts(buildSearchIndex(list), 'harry potter')?.hits.map((h) => h.product.id)).not.toContain('wand');
  });

  it('searches colours, numbers and descriptions too', () => {
    expect(ids('yellow')).toEqual(['porsche']);
    expect(ids('911')).toEqual(['porsche']);
    expect(ids('cook')).toEqual(['sanji']);
  });
});
