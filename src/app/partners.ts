/* ============================================
   ARES 3D Studio — Partners (sliding banner on the home page)
   --------------------------------------------
   Every logo keeps its own colours. Its files are in public/partners/:
     <id>.png        → the parts shown in the logo's own colours
     <id>-ink1.png   → the parts that change colour with the theme, so they
     <id>-ink2.png     never disappear into the page (colours in `inks`)
   For example white lettering made for a black background turns dark on
   the light page, and dark lettering turns light on the dark page. The new
   colour is the logo's own other colour (often its background) when it has one.
   To add a partner: make its files with tools/partner-logos/ and add a line
   below; the tool prints `aspect`, `fill` and `inks`.
   ============================================ */

/** A part of a logo painted in one colour on the light page and another on the dark page. */
export interface PartnerInk {
  light: string;
  dark: string;
}

export interface Partner {
  id: string;          // file name in public/partners/
  name: string;        // read by screen readers and shown on hover
  aspect: number;      // width ÷ height of the logo files
  fill: number;        // how much of the logo's box is painted (0–1)
  colour: boolean;     // has <id>.png, in the logo's own colours
  inks: PartnerInk[];  // <id>-ink1.png, <id>-ink2.png …
}

// In the order they slide past (similar colours kept apart, the billiards ones spread out).
export const PARTNERS: Partner[] = [
  { id: 'pathe', name: 'Pathé', aspect: 1.49, fill: 0.598, colour: true, inks: [] },
  { id: 'identity', name: 'Identity', aspect: 2.022, fill: 0.268, colour: false, inks: [{ light: '#07070a', dark: '#f4f4f4' }] },
  { id: 'ninetour', name: 'African Nine Ball Tour', aspect: 0.972, fill: 0.186, colour: true, inks: [{ light: '#090818', dark: '#f0efee' }] },
  {
    id: 'spacekids', name: 'Space Kids La Marsa', aspect: 3.633, fill: 0.408, colour: true,
    inks: [{ light: '#142f5b', dark: '#fbf9fb' }, { light: '#464d5c', dark: '#c8ccd6' }],
  },
  { id: 'kaminari', name: 'Kaminari', aspect: 1, fill: 0.222, colour: true, inks: [] },
  { id: 'melody', name: 'Melody Gym', aspect: 1.109, fill: 0.713, colour: true, inks: [] },
  { id: 'velora', name: 'Velora', aspect: 1.342, fill: 0.104, colour: true, inks: [{ light: '#571763', dark: '#e8daf5' }] },
  { id: 'breakhub', name: "Le Break'hub", aspect: 2.223, fill: 0.291, colour: false, inks: [{ light: '#1d1e19', dark: '#fdfdfd' }] },
  { id: 'yuki', name: 'Yuki', aspect: 1.601, fill: 0.394, colour: true, inks: [] },
  { id: 'leo', name: 'Leo Club Ares', aspect: 0.965, fill: 0.32, colour: false, inks: [{ light: '#24485d', dark: '#7fa9c2' }] },
  { id: 'browntown', name: 'Brown Town', aspect: 0.724, fill: 0.733, colour: true, inks: [] },
  { id: 'nour', name: 'Le bon coin Nour', aspect: 2.239, fill: 0.169, colour: true, inks: [{ light: '#131136', dark: '#fde7cf' }] },
  { id: 'king', name: 'King Billiards Supply', aspect: 1.601, fill: 0.388, colour: true, inks: [{ light: '#010000', dark: '#fcfcfa' }] },
  { id: 'ladybug', name: 'Partner', aspect: 0.888, fill: 0.593, colour: true, inks: [] }, // the ladybug: name to come
  { id: 'bestphones', name: 'Best Phones', aspect: 0.971, fill: 0.231, colour: true, inks: [] },
  { id: 'emark', name: 'Partner', aspect: 1, fill: 0.287, colour: false, inks: [{ light: '#460304', dark: '#f3eee9' }] }, // the round "e": name to come
  { id: 'bloom', name: 'Bloom', aspect: 0.835, fill: 0.083, colour: true, inks: [{ light: '#090f07', dark: '#d8e3b9' }] },
  { id: 'cueverse', name: 'Cueverse', aspect: 1.924, fill: 0.218, colour: true, inks: [{ light: '#22314f', dark: '#d6d8e7' }] },
  { id: 'mrbi5i', name: 'Mr.Bi5i', aspect: 0.776, fill: 0.653, colour: true, inks: [{ light: '#241f1c', dark: '#f9f7f6' }] },
];

const BASE_AREA = 6400;  // px² of a logo with an average fill
const REF_FILL = 0.25;
export const MAX_H = 68;
export const MAX_W = 150;

/**
 * Display size in px (keep in step with displaySize in tools/partner-logos/process.js,
 * which exports each logo at 2.5× this size). Logos get the same visual weight whatever
 * their shape: about the same area, a little smaller when the logo is a solid block and
 * a little larger when it is thin lines, which may then stand up to 20% taller.
 */
export function partnerSize(p: Pick<Partner, 'aspect' | 'fill'>): { w: number; h: number } {
  const sparse = REF_FILL / Math.max(0.02, p.fill);
  const area = BASE_AREA * Math.pow(sparse, 0.25);
  const maxH = MAX_H * Math.min(1.2, Math.max(1, Math.pow(sparse, 0.15)));
  let h = Math.min(maxH, Math.sqrt(area / p.aspect));
  let w = h * p.aspect;
  if (w > MAX_W) {
    w = MAX_W;
    h = w / p.aspect;
  }
  return { w: Math.round(w), h: Math.round(h) };
}
