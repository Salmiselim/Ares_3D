// Turns the partner logo photos into clean layers that keep each logo's own colours:
//   <id>.png        the parts shown in the logo's own colours, the same in both themes (RGBA)
//   <id>-ink1.png   masks of the parts the site recolours per theme (see `inks`), so nothing
//   <id>-ink2.png   disappears into the page: white lettering turns dark on the light page,
//                   dark lettering turns light on the dark page.
// How: every pixel is explained as a mix of two reference colours (the background and the
// logo's colours), so the background comes out without leaving a fringe while the logo keeps
// its real pixels; the edges are rebuilt at 2× and sharpened; then each logo is trimmed and
// scaled to the same height.
// Usage: node process.js [outDir] [id,id,...]
const fs = require('fs');
const path = require('path');
const { load, writePNG } = require('./lib.js');

const OUT = process.argv[2] || path.join(__dirname, 'out');
// Files are exported at 2.5× the size the site shows them (see displaySize): sharp on retina
// screens (2 device pixels per CSS pixel) and on phones (3 device pixels, logos at 78%).
const EXPORT = 2.5;
const PAGES = { light: [255, 250, 240], dark: [11, 23, 23] }; // the page colour in each theme (--ares-cream)

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = ([e0, e1], x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

// All coordinates are in the original photo's pixels.
//   bg      the background colour, taken out
//   refs    the logo's colours: [colour, 'keep' | 'ink1' | 'ink2', optional area it applies to]
//           'keep' parts stay in their own colours; 'inkN' parts get the colours in inks[N-1]
//   inside  areas where enclosed patches of the background colour belong to the logo
//           (white belly, letters cut out of a cup); true = everywhere
//   disc    [cx, cy, r]: everything outside the circle is background (round profile pictures)
//   erase   areas that are background whatever they show (decorations around a logo)
//   keepOnly a test (x, y) => boolean: everything outside it is background
//   outline { colour, width, solid: (rgb) => boolean, where: (x, y) => boolean }: a sticker-style
//           border too close to the background colour to tell apart pixel by pixel (white on cream)
//           is drawn again as an even band, width px wide, around the solid shapes found in 'where'
//   paint   [[area, colour]]: paints over small decorations before anything else
//   Areas are rectangles [x0, y0, x1, y1] or tests (x, y) => boolean; a 'bg' ref is one more
//   background colour (decorations to take out).
//   sharp   edge sharpening curve, per layer if needed; speck: smallest blob kept (2× pixels)
// The 9-ball, without the white swoosh that passes under it.
const nineBall = (x, y) => Math.hypot(x - 543, y - 422) < 116 && y < 502 - 0.307 * (x - 525);

const LOGOS = {
  pathe: {
    bg: '#000000', refs: [['#fcc302', 'keep'], ['#fffffd', 'keep']], speck: 80,
  },
  identity: {
    crop: [10, 10, 1160, 604], bg: '#07070a', refs: [['#f4f4f4', 'ink1']],
    inks: [{ light: '#07070a', dark: '#f4f4f4' }], sharp: [0.12, 0.5], speck: 80,
  },
  spacekids: {
    crop: [6, 38, 1160, 356], erase: [[0, 0, 30, 42], [1100, 0, 1170, 45]], bg: '#fbf9fb',
    inside: [[10, 45, 312, 352]], // the white dots and window inside the rocket badge
    refs: [
      ['#142f5b', 'keep', [0, 0, 316, 400]], ['#142f5b', 'ink1'], // navy: badge stays, "Space" adapts
      ['#ef7259', 'keep'], ['#f5c562', 'keep'], ['#6abbb7', 'keep'], ['#dea7be', 'keep'], ['#8a7aad', 'keep'],
      ['#464d5c', 'ink2', [320, 295, 1160, 356]], // the "garderie et club enfants" line
    ],
    inks: [{ light: '#142f5b', dark: '#fbf9fb' }, { light: '#464d5c', dark: '#c8ccd6' }], sharp: [0.2, 0.65],
  },
  kaminari: {
    crop: [40, 552, 866, 1380], disc: [452.5, 965, 405], bg: '#030201', refs: [['#a08946', 'keep']],
  },
  velora: {
    crop: [100, 760, 824, 1280], bg: '#e8daf5', refs: [['#571763', 'ink1']],
    inks: [{ light: '#571763', dark: '#e8daf5' }],
    // The lavender sprig is the same purple family as the text, so it is picked out by place:
    // in the sprig's area, pixels that are not next to the solid dark text are the sprig.
    sprig: { colour: '#9c7db0', x0: 470, x1: 552, y1: 1100, core: 0.88, coreMin: 60, near: 3, boost: 0.5, blur: 1 },
    sharp: { keep: [0.04, 0.9], ink1: [0.2, 0.7] }, speck: 40,
  },
  yuki: {
    crop: [25, 640, 892, 1190], bg: '#020000', refs: [['#c92e29', 'keep']],
  },
  leo: {
    crop: [60, 50, 1015, 1035], bg: '#010102', refs: [['#24485d', 'ink1']],
    inks: [{ light: '#24485d', dark: '#7fa9c2' }],
  },
  browntown: {
    crop: [118, 524, 804, 1465], bg: '#291405', inside: true, refs: [['#f4c331', 'keep']],
  },
  nour: {
    crop: [0, 800, 924, 1320], bg: '#fde7cf', refs: [['#131136', 'ink1'], ['#e89c65', 'keep']],
    inks: [{ light: '#131136', dark: '#fde7cf' }], sharp: [0.15, 0.6], speck: 40,
  },
  ladybug: {
    bg: '#fefefe', inside: true, refs: [['#f50406', 'keep'], ['#1c0707', 'keep']],
  },
  king: {
    crop: [12, 12, 1212, 1202], bg: '#010000', refs: [['#fba506', 'keep'], ['#fcfcfa', 'ink1']],
    inks: [{ light: '#010000', dark: '#fcfcfa' }], speck: 80,
  },
  emark: {
    crop: [20, 485, 895, 1359], disc: [457.5, 922, 434], bg: '#460304', refs: [['#f3eee9', 'ink1']],
    inks: [{ light: '#460304', dark: '#f3eee9' }],
  },
  bloom: {
    crop: [160, 95, 865, 935], bg: '#d8e3b9', refs: [['#090f07', 'ink1'], ['#cc8433', 'keep'], ['#446038', 'keep']],
    inks: [{ light: '#090f07', dark: '#d8e3b9' }], sharp: [0.15, 0.6],
  },
  breakhub: {
    crop: [230, 575, 1775, 1290], bg: '#1d1e19', refs: [['#fdfdfd', 'ink1']],
    inks: [{ light: '#1d1e19', dark: '#fdfdfd' }], // the balls stay holes, so the rack reads on both pages
  },
  cueverse: {
    crop: [70, 270, 890, 705], bg: '#22314f', refs: [['#d2ad1a', 'keep'], ['#d6d8e7', 'ink1']],
    inks: [{ light: '#22314f', dark: '#d6d8e7' }],
  },
  ninetour: {
    crop: [150, 105, 965, 950], bg: '#090818',
    inside: [[548, 362, 645, 482]], // the black 9 in its white circle
    refs: [
      ['#d6a218', 'keep'], ['#dab967', 'keep'], ['#a38037', 'keep'],
      // white: the ball's shine and number circle stay; the swoosh and the lettering adapt
      ['#f0efee', 'keep', nineBall], ['#aaa8a8', 'keep', nineBall],
      ['#f0efee', 'ink1'], ['#aaa8a8', 'ink1'],
    ],
    inks: [{ light: '#090818', dark: '#f0efee' }],
  },
  bestphones: {
    crop: [110, 600, 815, 1308], disc: [463, 953, 352], bg: '#020101',
    refs: [['#faf9f0', 'bg'], ['#c2921e', 'keep'], ['#dfc95c', 'keep'], ['#a08b5a', 'keep']], // the white frame is the profile picture's
  },
  melody: {
    // The black disc and the green M; the Ramadan swirls, lanterns and mosque around it are decoration.
    crop: [12, 482, 908, 1338], bg: '#fbf5e1',
    outline: {
      colour: '#ffffff', width: 18.5, // measured all round: 15 to 22 px
      solid: (c) => Math.max(c[0], c[1], c[2]) < 90 || (c[1] - c[0] > 35 && c[1] - c[2] > 35), // black or green
      where: (x, y) => Math.hypot(x - 501, y - 932) < 377 || (x >= 25 && x < 430 && y >= 495 && y < 1040 && Math.hypot(x - 462, y - 987) < 610), // (not the phone's dark corner)
    },
    paint: [[(x, y) => x >= 568 && x < 624 && y < 666 && Math.hypot(x - 501, y - 932) < 371, '#0e0f10']], // a lantern hanging over the disc
    refs: [['#f7ebb8', 'bg'], ['#ecd87f', 'bg'], ['#d5b449', 'bg'], ['#0e0f10', 'keep'], ['#ffffff', 'keep'], ['#459d46', 'keep']],
  },
  mrbi5i: {
    crop: [30, 0, 300, 330], bg: '#241f1c', inside: [[0, 0, 350, 250]], close: 2, // hair and face: the head only
    refs: [
      ['#edb988', 'keep'], ['#ac6652', 'keep'], ['#bbb7b8', 'keep'], ['#e0272e', 'keep'], ['#ad292e', 'keep'], ['#5b1b18', 'keep'],
      ['#f9f7f6', 'keep'], ['#f9f7f6', 'ink1', [0, 250, 350, 350]], // white: the eye stays, the name adapts
    ],
    inks: [{ light: '#241f1c', dark: '#f9f7f6' }],
  },
};

const inRect = (r, x, y) => (typeof r === 'function' ? r(x, y) : x >= r[0] && y >= r[1] && x < r[2] && y < r[3]);

/**
 * Explains each pixel as a mix of two reference colours. Returns, per pixel, the background
 * coverage, each ink's coverage, the 'keep' coverage and the keep colour premultiplied by it
 * (the real pixel colour once the background and inks are taken out).
 */
function unmix(img, cfg) {
  const n = img.w * img.h, [ox, oy] = cfg.crop ?? [0, 0];
  const inkCount = cfg.inks?.length ?? 0;
  const bg = rgb(cfg.bg);
  const refs = cfg.refs.map(([h, role, area]) => ({ c: rgb(h), role, area }));
  const cBg = new Float32Array(n), cKeep = new Float32Array(n), pre = [0, 1, 2].map(() => new Float32Array(n));
  const cInk = Array.from({ length: inkCount }, () => new Float32Array(n));
  const forced = new Uint8Array(n);
  // The references that apply at a point: one with an area wins over the same colour without.
  const cache = new Map();
  const active = (x, y) => {
    const key = refs.map((r) => (r.area ? (inRect(r.area, x, y) ? 1 : 0) : 2)).join('');
    if (!cache.has(key)) {
      const here = refs.filter((r) => (r.area ? inRect(r.area, x, y) : !refs.some((o) => o !== r && o.area && inRect(o.area, x, y) && o.c.join() === r.c.join())));
      cache.set(key, [{ c: bg, role: 'bg' }, ...here]);
    }
    return cache.get(key);
  };
  for (let p = 0; p < n; p++) {
    const x = (p % img.w) + ox, y = Math.floor(p / img.w) + oy;
    if ((cfg.disc && Math.hypot(x - cfg.disc[0], y - cfg.disc[1]) > cfg.disc[2]) || cfg.erase?.some((r) => inRect(r, x, y)) || (cfg.keepOnly && !cfg.keepOnly(x, y))) {
      cBg[p] = 1; forced[p] = 1; continue;
    }
    const O = [img.px[p * 3], img.px[p * 3 + 1], img.px[p * 3 + 2]], R = active(x, y);
    let best = Infinity, bi = 0, bj = 0, bt = 1;
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
      const a = R[i].c, b = R[j].c, d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [O[0] - b[0], O[1] - b[1], O[2] - b[2]];
      const t = clamp01((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
      const res = (v[0] - t * d[0]) ** 2 + (v[1] - t * d[1]) ** 2 + (v[2] - t * d[2]) ** 2;
      if (res < best) { best = res; bi = i; bj = j; bt = t; }
    }
    // What is not background or ink is 'keep', in the pixel's own colour.
    let rest = [...O];
    for (const [k, w] of [[bi, bt], [bj, 1 - bt]]) {
      const r = R[k];
      if (r.role === 'keep') { cKeep[p] += w; continue; }
      if (r.role === 'bg') cBg[p] += w; else cInk[+r.role.slice(3) - 1][p] += w;
      for (let q = 0; q < 3; q++) rest[q] -= w * r.c[q];
    }
    for (let q = 0; q < 3; q++) pre[q][p] = cKeep[p] > 0 ? Math.max(0, Math.min(255 * cKeep[p], rest[q])) : 0;
  }
  return { cBg, cKeep, pre, cInk, forced };
}

/** Enclosed background-coloured patches inside `cfg.inside` become part of the logo. */
function keepInside(img, cfg, m) {
  const { w, h } = img, n = w * h, [ox, oy] = cfg.crop ?? [0, 0], bg = rgb(cfg.bg);
  const outside = new Uint8Array(n), stack = [];
  const bgLike = (p) => m.cBg[p] >= 0.5, r = cfg.close ?? 0;
  let wall = null;
  if (r) { const solid = new Uint8Array(n); for (let p = 0; p < n; p++) solid[p] = bgLike(p) ? 0 : 1; wall = dilate(solid, w, h, r); }
  const open = (p) => bgLike(p) && !(wall && wall[p]);
  for (let p = 0; p < n; p++) {
    const x = p % w, y = (p - x) / w;
    if (m.forced[p] || ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && open(p))) { outside[p] = 1; stack.push(p); }
  }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy, q = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || outside[q] || !open(q)) continue;
      outside[q] = 1; stack.push(q);
    }
  }
  const near = dilate(outside, w, h, 2 + r);
  if (process.env.DEBUG_INSIDE) debugMask(outside, w, h, cfg);
  let moved = 0;
  for (let p = 0; p < n; p++) {
    if (near[p] || m.cBg[p] <= 0) continue;
    const x = (p % w) + ox, y = Math.floor(p / w) + oy;
    if (cfg.inside !== true && !cfg.inside.some((r) => inRect(r, x, y))) continue;
    for (let q = 0; q < 3; q++) m.pre[q][p] += m.cBg[p] * bg[q];
    m.cKeep[p] += m.cBg[p]; m.cBg[p] = 0; moved++;
  }
  return moved;
}

/**
 * Draws a sticker-style border again: everything reached from the edge of the picture without
 * crossing the logo's solid shapes is border colour within `width` px of them, and nothing past it.
 */
function redrawOutline(img, cfg, m) {
  const { w, h } = img, n = w * h, [ox, oy] = cfg.crop ?? [0, 0], o = cfg.outline, C = rgb(o.colour);
  const solid = new Uint8Array(n);
  for (let p = 0; p < n; p++) {
    const x = (p % w) + ox, y = Math.floor(p / w) + oy;
    if (o.where(x, y) && o.solid([img.px[p * 3], img.px[p * 3 + 1], img.px[p * 3 + 2]])) solid[p] = 1;
  }
  keepBig(solid, w, h, o.min ?? 300);
  const R = Math.ceil(o.width) + 2, dist = new Float32Array(n).fill(Infinity);
  for (let p = 0; p < n; p++) {
    if (!solid[p]) continue;
    dist[p] = 0;
    const x = p % w, y = (p - x) / w;
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && solid[p - 1] && solid[p + 1] && solid[p - w] && solid[p + w]) continue;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const q = Y * w + X, d = Math.hypot(dx, dy);
      if (d < dist[q]) dist[q] = d;
    }
  }
  const outside = new Uint8Array(n), stack = [];
  for (let p = 0; p < n; p++) {
    const x = p % w, y = (p - x) / w;
    if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !solid[p]) { outside[p] = 1; stack.push(p); }
  }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p - x) / w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy, q = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || outside[q] || solid[q]) continue;
      outside[q] = 1; stack.push(q);
    }
  }
  for (let p = 0; p < n; p++) {
    if (!outside[p]) continue;
    for (const ink of m.cInk) ink[p] = 0;
    const band = clamp01(o.width + 0.5 - dist[p]);
    if (band >= 1 && dist[p] <= 2) { // the soft edge of the solid shape keeps its own share
      for (let q = 0; q < 3; q++) m.pre[q][p] += m.cBg[p] * C[q];
      m.cKeep[p] += m.cBg[p];
    } else if (band >= 1) {
      m.cKeep[p] = 1;
      for (let q = 0; q < 3; q++) m.pre[q][p] = C[q];
    } else {
      m.cKeep[p] = band;
      for (let q = 0; q < 3; q++) m.pre[q][p] = band * C[q];
    }
    m.cBg[p] = 1 - m.cKeep[p];
  }
}

/** Calms JPEG noise: a keep colour close to one of the logo's colours becomes that colour. */
function snapColours(cfg, m) {
  const targets = cfg.refs.filter(([, r]) => r === 'keep').map(([h]) => rgb(h)); // (never a 'bg' ref)
  if (cfg.inside) targets.push(rgb(cfg.bg));
  if (!targets.length) return;
  for (let p = 0; p < m.cKeep.length; p++) {
    const c = m.cKeep[p];
    if (c <= 0.001) continue;
    const K = [m.pre[0][p] / c, m.pre[1][p] / c, m.pre[2][p] / c];
    let bd = Infinity, bt = null;
    for (const t of targets) { const d = Math.hypot(K[0] - t[0], K[1] - t[1], K[2] - t[2]); if (d < bd) { bd = d; bt = t; } }
    // What counts is the error seen in the photo (c × distance): at a soft edge the colour is divided
    // out of a small share, so it is noisier there but still the same flat colour.
    const keepOwn = smooth([12, 26], c * bd);
    for (let q = 0; q < 3; q++) m.pre[q][p] = c * (bt[q] + (K[q] - bt[q]) * keepOwn);
  }
}

function debugMask(mask, w, h) {
  const out = new Uint8Array(w * h * 4);
  for (let p = 0; p < w * h; p++) { const v = mask[p] ? 200 : 40; out[p * 4] = v; out[p * 4 + 1] = mask[p] ? 60 : 40; out[p * 4 + 2] = 40; out[p * 4 + 3] = 255; }
  writePNG(path.join(__dirname, 'out', 'z-outside.png'), w, h, out, 4);
}

function dilate(mask, w, h, r) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h && dx * dx + dy * dy <= r * r) out[Y * w + X] = 1;
    }
  }
  return out;
}

/** Keeps only the connected blobs of a 0/1 mask with at least `min` pixels. */
function keepBig(mask, w, h, min) {
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || seen[s]) continue;
    const blob = [s], stack = [s]; seen[s] = 1;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy, q = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || seen[q] || !mask[q]) continue;
        seen[q] = 1; stack.push(q); blob.push(q);
      }
    }
    if (blob.length < min) for (const p of blob) mask[p] = 0;
  }
}

/** Small box blur (radius r), used to calm the sprig's JPEG texture. */
function blur(m, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h), n = 2 * r + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += m[y * w + Math.min(w - 1, Math.max(0, x + k))]; t[y * w + x] = s / n; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[Math.min(h - 1, Math.max(0, y + k)) * w + x]; o[y * w + x] = s / n; }
  return o;
}

/** Bilinear 2× upscale of a map. */
function up2(m, w, h) {
  const W = w * 2, H = h * 2, o = new Float32Array(W * H);
  for (let Y = 0; Y < H; Y++) {
    const sy = Math.min(h - 1, Math.max(0, (Y + 0.5) / 2 - 0.5)), y0 = Math.floor(sy), y1 = Math.min(h - 1, y0 + 1), fy = sy - y0;
    for (let X = 0; X < W; X++) {
      const sx = Math.min(w - 1, Math.max(0, (X + 0.5) / 2 - 0.5)), x0 = Math.floor(sx), x1 = Math.min(w - 1, x0 + 1), fx = sx - x0;
      o[Y * W + X] = (m[y0 * w + x0] * (1 - fx) + m[y0 * w + x1] * fx) * (1 - fy) + (m[y1 * w + x0] * (1 - fx) + m[y1 * w + x1] * fx) * fy;
    }
  }
  return o;
}

/** Removes small specks (JPEG noise): connected blobs smaller than `min` pixels. */
function despeckle(layers, w, h, min, extra = []) {
  const n = w * h, tot = new Float32Array(n);
  for (const L of layers) for (let p = 0; p < n; p++) tot[p] += L[p];
  const seen = new Uint8Array(n), stack = [];
  let removed = 0;
  for (let s = 0; s < n; s++) {
    if (seen[s] || tot[s] < 0.1) continue;
    const blob = []; stack.push(s); seen[s] = 1;
    while (stack.length) {
      const p = stack.pop(); blob.push(p);
      const x = p % w, y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, q = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || seen[q] || tot[q] < 0.1) continue;
        seen[q] = 1; stack.push(q);
      }
    }
    if (blob.length < min) { for (const p of blob) for (const L of [...layers, ...extra]) L[p] = 0; removed++; }
  }
  return removed;
}

/** Area-average resample of the region [x0,x1)×[y0,y1) of map m (w×h) to dw×dh. */
function resample(m, w, h, x0, y0, x1, y1, dw, dh) {
  const sx = (x1 - x0) / dw, sy = (y1 - y0) / dh;
  const tmp = new Float32Array(dw * h), o = new Float32Array(dw * dh);
  const span = (a, b, n, get) => { // average of get(i) over the real interval [a,b)
    let sum = 0;
    for (let i = Math.floor(a); i < Math.ceil(b); i++) {
      const wgt = Math.min(b, i + 1) - Math.max(a, i);
      if (wgt > 0 && i >= 0 && i < n) sum += get(i) * wgt;
    }
    return sum / (b - a);
  };
  for (let y = 0; y < h; y++) for (let X = 0; X < dw; X++) tmp[y * dw + X] = span(x0 + X * sx, x0 + (X + 1) * sx, w, (i) => m[y * w + i]);
  for (let Y = 0; Y < dh; Y++) for (let X = 0; X < dw; X++) o[Y * dw + X] = span(y0 + Y * sy, y0 + (Y + 1) * sy, h, (i) => tmp[i * dw + X]);
  return o;
}

function processLogo(id, cfg) {
  const img = load(id, cfg.crop), { w, h } = img, [ox, oy] = cfg.crop ?? [0, 0];
  for (const [area, hex] of cfg.paint ?? []) {
    const c = rgb(hex);
    for (let p = 0; p < w * h; p++) if (inRect(area, (p % w) + ox, Math.floor(p / w) + oy)) for (let q = 0; q < 3; q++) img.px[p * 3 + q] = c[q];
  }
  const m = unmix(img, cfg);
  const moved = cfg.inside ? keepInside(img, cfg, m) : 0;
  if (cfg.outline) redrawOutline(img, cfg, m);

  if (cfg.sprig) {
    const s = cfg.sprig, S = rgb(s.colour), ink = m.cInk[0], core = new Uint8Array(w * h), sp = new Float32Array(w * h);
    for (let p = 0; p < core.length; p++) core[p] = ink[p] > s.core ? 1 : 0;
    keepBig(core, w, h, s.coreMin);
    const near = dilate(core, w, h, s.near);
    for (let p = 0; p < core.length; p++) {
      const x = (p % w) + ox, y = Math.floor(p / w) + oy;
      if (x >= s.x0 && x <= s.x1 && y <= s.y1 && !near[p]) { sp[p] = clamp01(ink[p] / s.boost); ink[p] = 0; }
    }
    const sb = s.blur ? blur(sp, w, h, s.blur) : sp;
    for (let p = 0; p < sb.length; p++) if (sb[p] > 0) { m.cKeep[p] = sb[p]; for (let q = 0; q < 3; q++) m.pre[q][p] = S[q] * sb[p]; }
  }
  snapColours(cfg, m);

  // Sharpen at double resolution: smoother edges than sharpening the pixels as they are.
  const W = w * 2, H = h * 2, N = W * H;
  const keep = up2(m.cKeep, w, h), pre = m.pre.map((c) => up2(c, w, h)), inks = m.cInk.map((c) => up2(c, w, h));
  const curve = (name) => (Array.isArray(cfg.sharp) ? cfg.sharp : cfg.sharp?.[name]) ?? [0.3, 0.7];
  const kCurve = curve('keep'), iCurves = inks.map((_, i) => curve('ink' + (i + 1)));
  for (let p = 0; p < N; p++) {
    const k0 = keep[p], k = smooth(kCurve, k0);
    let tot = k;
    for (let i = 0; i < inks.length; i++) { inks[i][p] = smooth(iCurves[i], inks[i][p]); tot += inks[i][p]; }
    const f = tot > 1 ? 1 / tot : 1;
    for (let i = 0; i < inks.length; i++) inks[i][p] *= f;
    keep[p] = k * f;
    for (let q = 0; q < 3; q++) pre[q][p] = k0 > 1e-4 ? Math.min(255, pre[q][p] / k0) * keep[p] : 0;
  }
  const specks = despeckle([keep, ...inks], W, H, cfg.speck ?? 60, pre);

  // Trim to the logo, then scale it to EXPORT × the size the site will show it at.
  let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (keep[p] + inks.reduce((s, c) => s + c[p], 0) > 0.02) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  }
  bx1++; by1++;
  const bw = bx1 - bx0, bh = by1 - by0;
  let painted = 0;
  for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) { const p = y * W + x; painted += Math.min(1, keep[p] + inks.reduce((s, c) => s + c[p], 0)); }
  const shown = displaySize({ aspect: bw / bh, fill: painted / (bw * bh) });
  const pad = 2, scale = (Math.round(shown.h * EXPORT) - pad * 2) / bh;
  const dw = Math.round(bw * scale) + pad * 2, dh = Math.round(bh * scale) + pad * 2;
  const r = (c) => resample(c, W, H, bx0 - pad / scale, by0 - pad / scale, bx1 + pad / scale, by1 + pad / scale, dw, dh);
  const K = r(keep), P = pre.map(r), I = inks.map(r);

  // Layers, bottom to top: own colours, then ink1, ink2. Each layer's alpha is its share of what
  // the layers above leave visible, so together they give exactly the logo with no seams.
  const n = dw * dh, own = new Uint8Array(n * 4), masks = I.map(() => new Uint8Array(n * 2));
  // Last clean-up: shades within a few steps of one of the logo's colours become exactly that colour
  // (the eye cannot tell them apart, and flat colours make much smaller files).
  const flat = cfg.refs.filter(([, role]) => role === 'keep').map(([hx]) => rgb(hx));
  if (cfg.inside) flat.push(rgb(cfg.bg));
  if (cfg.sprig) flat.push(rgb(cfg.sprig.colour));
  const alpha = { keep: new Float32Array(n), inks: I.map(() => new Float32Array(n)) };
  let fill = 0, hasOwn = false;
  for (let p = 0; p < n; p++) {
    let above = 0;
    for (let i = I.length - 1; i >= 0; i--) {
      const a = above > 0.999 ? 0 : clamp01(I[i][p] / (1 - above));
      alpha.inks[i][p] = a; masks[i][p * 2] = 255; masks[i][p * 2 + 1] = Math.round(a * 255);
      above += I[i][p];
    }
    const k = clamp01(K[p]), a = above > 0.999 ? 0 : clamp01(k / (1 - above));
    alpha.keep[p] = a;
    if (k > 0.002) {
      const C = [0, 1, 2].map((q) => Math.min(255, P[q][p] / k));
      const t = flat.find((f) => Math.hypot(C[0] - f[0], C[1] - f[1], C[2] - f[2]) < 10);
      for (let q = 0; q < 3; q++) own[p * 4 + q] = Math.round(t ? t[q] : C[q]);
    }
    own[p * 4 + 3] = Math.round(a * 255);
    if (a > 0.02) hasOwn = true;
    fill += Math.min(1, k + above);
  }
  // Invisible pixels take the colour next to them: nothing changes on screen, but the colour
  // channels no longer jump at every edge, so the file shrinks a lot.
  for (let y = 0; y < dh; y++) {
    let last = null;
    for (let x = 0; x < dw; x++) {
      const p = (y * dw + x) * 4;
      if (own[p + 3]) { last = p; continue; }
      const from = last ?? (y ? p - dw * 4 : -1);
      if (from >= 0) { own[p] = own[from]; own[p + 1] = own[from + 1]; own[p + 2] = own[from + 2]; }
    }
  }
  const files = {};
  if (hasOwn) files.own = writePNG(path.join(OUT, id + '.png'), dw, dh, own, 4);
  masks.forEach((mk, i) => { files['ink' + (i + 1)] = writePNG(path.join(OUT, `${id}-ink${i + 1}.png`), dw, dh, mk, 2); });
  return {
    id, w: dw, h: dh, aspect: +(dw / dh).toFixed(3), fill: +(fill / n).toFixed(3), colour: hasOwn, inks: cfg.inks ?? [],
    specks, moved, files, own, alpha,
  };
}

/** The logo as the site shows it on one theme's page: RGB floats. */
function compose(r, theme) {
  const page = PAGES[theme], n = r.w * r.h, out = new Float32Array(n * 3);
  const inkCols = r.inks.map((k) => rgb(k[theme]));
  for (let p = 0; p < n; p++) {
    for (let q = 0; q < 3; q++) {
      let c = page[q];
      const a = r.alpha.keep[p]; c = c * (1 - a) + r.own[p * 4 + q] * a;
      r.alpha.inks.forEach((al, i) => { c = c * (1 - al[p]) + inkCols[i][q] * al[p]; });
      out[p * 3 + q] = c;
    }
  }
  return out;
}

/** Same sizing rule as src/app/partners.ts (partnerSize), in CSS pixels: keep the two in step. */
function displaySize({ aspect, fill }) {
  const sparse = 0.25 / Math.max(0.02, fill);
  const area = 6400 * Math.pow(sparse, 0.25), maxH = 68 * Math.min(1.2, Math.max(1, Math.pow(sparse, 0.15)));
  let h = Math.min(maxH, Math.sqrt(area / aspect)), w = h * aspect;
  if (w > 150) { w = 150; h = w / aspect; }
  return { w: Math.round(w), h: Math.round(h) };
}

/** Previews: every logo full size on both pages, and the banner as a screen would show it. */
function previews(results) {
  for (const r of results) {
    const gap = 16, W = r.w * 2 + gap * 3, H = r.h + gap * 2, out = new Uint8Array(W * H * 4).fill(128);
    ['light', 'dark'].forEach((th, ti) => {
      const c = compose(r, th), ox = gap + ti * (r.w + gap);
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
        const s = (y * r.w + x) * 3, d = ((y + gap) * W + ox + x) * 4;
        out[d] = c[s]; out[d + 1] = c[s + 1]; out[d + 2] = c[s + 2]; out[d + 3] = 255;
      }
    });
    const Z = +(process.env.ZOOM || 1), ZW = W * Z, ZH = H * Z, zo = new Uint8Array(ZW * ZH * 4);
    for (let y = 0; y < ZH; y++) for (let x = 0; x < ZW; x++) { const sp = (Math.floor(y / Z) * W + Math.floor(x / Z)) * 4, d = (y * ZW + x) * 4; for (let q = 0; q < 4; q++) zo[d + q] = out[sp + q]; }
    writePNG(path.join(__dirname, 'out', `preview-${r.id}.png`), ZW, ZH, zo, 4);
  }
  // The banner at 2 device pixels per CSS pixel, light page above and dark page below.
  const DPR = 2, GAP = 56 * DPR, ROW = 80 * DPR, perRow = Math.ceil(results.length / 2);
  const rows = [results.slice(0, perRow), results.slice(perRow)];
  const sized = results.map((r) => ({ r, ...displaySize(r) }));
  const rowW = (row) => row.reduce((s, r) => s + sized.find((q) => q.r === r).w * DPR + GAP, GAP);
  const W = Math.max(...rows.map(rowW)), H = ROW * 4, out = new Uint8Array(W * H * 4);
  ['light', 'dark'].forEach((th, ti) => {
    const page = PAGES[th];
    for (let y = ti * ROW * 2; y < (ti + 1) * ROW * 2; y++) for (let x = 0; x < W; x++) { const d = (y * W + x) * 4; out[d] = page[0]; out[d + 1] = page[1]; out[d + 2] = page[2]; out[d + 3] = 255; }
    rows.forEach((row, ri) => {
      let ox = GAP;
      for (const r of row) {
        const { w, h } = sized.find((q) => q.r === r), dw = w * DPR, dh = h * DPR, c = compose(r, th);
        const ch = [0, 1, 2].map((q) => { const m = new Float32Array(r.w * r.h); for (let p = 0; p < m.length; p++) m[p] = c[p * 3 + q]; return resample(m, r.w, r.h, 0, 0, r.w, r.h, dw, dh); });
        const oy = (ti * 2 + ri) * ROW + Math.round((ROW - dh) / 2);
        for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
          const d = ((oy + y) * W + ox + x) * 4;
          for (let q = 0; q < 3; q++) out[d + q] = Math.round(ch[q][y * dw + x]);
        }
        ox += dw + GAP;
      }
    });
  });
  writePNG(path.join(__dirname, 'out', 'strip.png'), W, H, out, 4);
}

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
const only = process.argv[3]?.split(',');
const results = Object.entries(LOGOS).filter(([id]) => !only || only.includes(id)).map(([id, cfg]) => processLogo(id, cfg));
previews(results);
console.log(results.map(({ own, alpha, ...r }) => JSON.stringify(r)).join('\n'));
