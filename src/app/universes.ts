import { Lang } from './i18n';

/* ============================================
   ARES 3D Studio — Universes (Anime, Marvel…)
   --------------------------------------------
   The worlds in "Shop by universe". The admin adds and edits them in
   the Universes tab; they are stored in Supabase (table `universes`).
   The four below are the first ones: the shop shows them until the
   database list has loaded, or if that table is not set up yet.
   ============================================ */

export interface Universe {
  id: string;         // short name used in links (/#marvel) and on products
  name: string;       // English name, also used when a translation is left empty
  nameFr: string;
  nameAr: string;
  image: string;      // picture on the "Shop by universe" card (framing after #, see image-frame.ts)
  banner: string;     // wide picture at the top of the universe page ('' = the card picture)
  sortOrder: number;
  isVisible: boolean;
}

export const DEFAULT_UNIVERSES: readonly Universe[] = [
  { id: 'anime', name: 'Anime', nameFr: 'Anime', nameAr: 'أنمي', image: 'universes/anime.jpg', banner: 'universes/anime-banner.jpg#y=55', sortOrder: 10, isVisible: true },
  { id: 'marvel', name: 'Marvel', nameFr: 'Marvel', nameAr: 'مارفل', image: 'universes/marvel.jpg', banner: 'universes/marvel-banner.jpg#y=30', sortOrder: 20, isVisible: true },
  { id: 'disney', name: 'Disney', nameFr: 'Disney', nameAr: 'ديزني', image: 'universes/disney.jpg', banner: 'universes/disney-banner.jpg#y=40', sortOrder: 30, isVisible: true },
  { id: 'samurai', name: 'Samurai', nameFr: 'Samouraï', nameAr: 'ساموراي', image: 'universes/samurai.jpg', banner: 'universes/samurai-banner.jpg#y=45', sortOrder: 40, isVisible: true },
];

export const emptyUniverse = (): Universe => ({
  id: '',
  name: '',
  nameFr: '',
  nameAr: '',
  image: '',
  banner: '',
  sortOrder: 0,
  isVisible: true,
});

/** The universe's name in the shop's language (its main name when that translation is empty). */
export function universeName(u: Universe, lang: Lang): string {
  const translated = lang === 'fr' ? u.nameFr : lang === 'ar' ? u.nameAr : '';
  return translated.trim() || u.name;
}

/** The picture at the top of the universe page. */
export const universeBanner = (u: Universe): string => u.banner || u.image;

/** Parts of the shop page that are reached with a # link, so no universe may be called that. */
const PAGE_PARTS = ['top', 'universes', 'best-sellers', 'products', 'about', 'partners', 'partners-title', 'custom', 'contact'];

/**
 * The id of a new universe, made from its name: "Harry Potter" → "harry-potter".
 * It becomes the universe's link (/#harry-potter), so it is never one already taken
 * or the name of a part of the page.
 */
export function makeUniverseId(name: string, taken: Iterable<string>): string {
  const base =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // é → e
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32)
      .replace(/-+$/, '') || 'universe'; // a name in Arabic letters only
  const used = new Set([...taken, ...PAGE_PARTS]);
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}
