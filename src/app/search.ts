/* ============================================
   Shop search: matches what a visitor types against the products
   --------------------------------------------
   Forgiving on purpose:
   - no accents or capitals needed ("epee" finds "épée"), and Arabic
     letter variants count as the same letter (أ إ آ → ا, ة → ه);
   - a typo or two is fine ("katanna", "deadpol", "spidrman");
   - category and universe names work in English, French and Arabic,
     whatever the page's language ("masque", "قناع" and "mask" all find
     the masks).
   ============================================ */

import { Category, Product } from './products';
import { TKey, allTranslations } from './i18n';
import { DEFAULT_UNIVERSES, Universe } from './universes';

/** Other words people use for each category, on top of its name in the three languages. */
const CATEGORY_WORDS: Record<Category, string> = {
  figurines: 'figurine figure statue statuette miniature toy chibi مجسم تمثال تماثيل',
  katanas: 'katana sword blade sabre épée سيف سيوف',
  keychains: 'keychain key chain keyring porte-clé porte-clef porteclé ميدالية مفاتيح',
  masks: 'mask helmet visor masque casque قناع خوذة',
  props: 'prop replica cosplay accessory accessoire réplique décoration decor اكسسوار',
};

/** Other words for the first universes, on top of their names in the three languages. */
const UNIVERSE_WORDS: Record<string, string> = {
  anime: 'anime manga japan japon مانغا',
  marvel: 'marvel superhero super-héros avengers',
  disney: 'disney pixar',
  samurai: 'samurai samouraï japan japon',
};

/** Little words that say nothing about the product ("a mask for my brother"). */
const STOP_WORDS = new Set(
  normalize(
    'a an the of and or for with in on to my me i want need looking search find please ' +
      'le la les l un une des de du d et ou pour avec en au aux mon ma mes je veux cherche ' +
      'في من على عن مع او اريد ابحث',
  ).split(' '),
);

/** How much a match counts in each part of the product: the name matters most. */
const WEIGHT = { name: 3, labels: 2, extra: 1.5, text: 1 } as const;

/**
 * Text as the search compares it: lower case, no accents, Arabic short vowels and
 * letter variants removed, Arabic-Indic digits as 0–9, punctuation as spaces.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD') // é → e + accent, أ → ا + hamza: the marks are removed just below
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/\u0671/g, '\u0627') // ٱ → ا
    .replace(/\u0629/g, '\u0647') // ة → ه
    .replace(/\u0649/g, '\u064a') // ى → ي
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** One part of a product (its name, its labels…), ready to be searched. */
interface Field {
  text: string;      // normalized, words separated by single spaces
  compact: string;   // the same without spaces: "spider man" → "spiderman"
  words: string[];   // its words, plus each pair of neighbours joined ("spiderman")
  weight: number;
}

/** A product with its searchable text prepared once. */
export interface SearchEntry {
  product: Product;
  fields: Field[];
}

export interface SearchHit {
  product: Product;
  score: number;
}

export interface SearchResult {
  hits: SearchHit[];
  /** False when no product has every word, and these are the ones with the most. */
  exact: boolean;
}

function field(raw: string, weight: number): Field {
  const text = normalize(raw);
  const list = text ? text.split(' ') : [];
  const words = new Set(list);
  for (let i = 0; i + 1 < list.length; i++) words.add(list[i] + list[i + 1]);
  return { text, compact: list.join(''), words: [...words], weight };
}

/** The labels a product is known by, in every language (its category and universe). */
function labels(p: Product, universes: Map<string, Universe>): string {
  const parts: string[] = [];
  if (p.category) parts.push(...allTranslations(`cat.${p.category}` as TKey), CATEGORY_WORDS[p.category]);
  const u = universes.get(p.universe);
  if (u) parts.push(u.name, u.nameFr, u.nameAr, UNIVERSE_WORDS[u.id] ?? '');
  return parts.join(' ');
}

/** Prepares the products for searching (once each time the list of products or universes changes). */
export function buildSearchIndex(products: Product[], universes: readonly Universe[] = DEFAULT_UNIVERSES): SearchEntry[] {
  const byId = new Map(universes.map((u) => [u.id, u]));
  return products.map((p) => ({
    product: p,
    fields: [
      field(p.name, WEIGHT.name),
      field(labels(p, byId), WEIGHT.labels),
      field([p.badge, p.material, ...p.colors].join(' '), WEIGHT.extra),
      field(`${p.description} ${p.details}`, WEIGHT.text),
    ].filter((f) => f.text),
  }));
}

/** The words of a query, without the little ones (unless that is all there is). */
export function queryWords(query: string): string[] {
  const words = [...new Set(normalize(query).split(' ').filter(Boolean))];
  const meaningful = words.filter((w) => !STOP_WORDS.has(w));
  return meaningful.length ? meaningful : words;
}

/** Forms of a typed word worth trying: "masks" → "mask", "الكاتانا" → "كاتانا". */
function forms(word: string): string[] {
  const out = [word];
  if (/^[a-z]{4,}s$/.test(word)) out.push(word.slice(0, -1)); // English and French plurals
  if (/^(وال|بال|لل|ال)/.test(word) && word.length >= 5) out.push(word.replace(/^(وال|بال|لل|ال)/, ''));
  return out;
}

/** How many typing mistakes a word of this length may have. */
const allowedTypos = (length: number): number => (length >= 7 ? 2 : length >= 4 ? 1 : 0);

/**
 * Number of single-letter edits (add, remove, change, swap two neighbours) between two
 * words, stopping early once it is over `max`.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before = new Array<number>(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      cur.push(d);
      rowMin = Math.min(rowMin, d);
    }
    if (rowMin > max) return max + 1;
    before = prev;
    prev = cur;
  }
  return prev[b.length];
}

/**
 * How well one typed word matches a field: 1 = a word starts with it, 0.7 = it is inside a
 * word (4 letters or more), less for a near miss (only when `typos` is on), 0 = not at all.
 */
function matchWord(word: string, f: Field, typos: boolean): number {
  let best = 0;
  for (const form of forms(word)) {
    if (f.words.some((w) => w.startsWith(form))) return 1;
    // Inside a word ("chain" in "keychain"): only from 4 letters, or "car" would find "Scarlet".
    if (form.length >= 4 && (f.text.includes(form) || f.compact.includes(form))) best = Math.max(best, 0.7);
  }
  if (best || !typos) return best;

  // Typos: compare with whole words and with word beginnings of the same length.
  const max = allowedTypos(word.length);
  if (!max) return 0;
  let fewest = max + 1;
  for (const form of forms(word)) {
    for (const w of f.words) {
      fewest = Math.min(fewest, editDistance(form, w, max), editDistance(form, w.slice(0, form.length), max));
      if (fewest === 1) return 0.5;
    }
  }
  return fewest <= max ? 0.35 : 0; // two mistakes (only allowed in long words)
}

/**
 * Products matching a query, best first. Every word has to be found; when no product
 * has them all, the ones with the most are returned (`exact: false`). Null when the
 * query has no words, meaning "show everything".
 */
export function searchProducts(index: SearchEntry[], query: string): SearchResult | null {
  const words = queryWords(query);
  if (!words.length) return null;

  const best = (entry: SearchEntry, word: string, typos: boolean): number =>
    Math.max(0, ...entry.fields.map((f) => f.weight * matchWord(word, f, typos)));
  // Each word's score in each product. Near misses only count for a word that no product
  // contains as typed: "luffy" should not also bring up everything "fluffy".
  const perWord = words.map((word) => {
    const scores = index.map((entry) => best(entry, word, false));
    return scores.some((s) => s > 0) ? scores : index.map((entry) => best(entry, word, true));
  });

  const scored = index.map((entry, order) => {
    let score = 0;
    let found = 0;
    for (const scores of perWord) {
      if (scores[order] > 0) found++;
      score += scores[order];
    }
    return { product: entry.product, score, found, order };
  });

  const most = Math.max(0, ...scored.map((s) => s.found));
  if (!most) return { hits: [], exact: true };
  const hits = scored
    .filter((s) => s.found === most)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ product, score }) => ({ product, score }));
  return { hits, exact: most === words.length };
}
