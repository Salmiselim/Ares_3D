// Small image toolkit for the partner logos (no dependencies).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DIR = __dirname;
const sizes = JSON.parse(fs.readFileSync(path.join(DIR, 'raw', 'sizes.json'), 'utf8').replace(/^\uFEFF/, ''));

/** Loads a decoded logo as { w, h, px } where px is RGB floats 0–255. */
function load(name, crop) {
  const { w, h, stride } = sizes[name];
  const bgra = fs.readFileSync(path.join(DIR, 'raw', name + '.bgra'));
  const [x0, y0, x1, y1] = crop ?? [0, 0, w, h];
  const cw = x1 - x0, ch = y1 - y0;
  const px = new Float32Array(cw * ch * 3);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const s = (y + y0) * stride + (x + x0) * 4, d = (y * cw + x) * 3;
      px[d] = bgra[s + 2]; px[d + 1] = bgra[s + 1]; px[d + 2] = bgra[s];
    }
  }
  return { w: cw, h: ch, px };
}

/** k-means on the colours (every `step`-th pixel); returns clusters sorted by size. */
function kmeans(img, k, step = 3, iters = 20) {
  const pts = [];
  for (let i = 0; i < img.w * img.h; i += step) pts.push([img.px[i * 3], img.px[i * 3 + 1], img.px[i * 3 + 2]]);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // k-means++ style start, deterministic: always take the farthest point.
  const cents = [pts[0].slice()];
  while (cents.length < k) {
    let best = null, bestD = -1;
    for (let i = 0; i < pts.length; i += 7) {
      const d = Math.min(...cents.map((c) => d2(pts[i], c)));
      if (d > bestD) { bestD = d; best = pts[i]; }
    }
    cents.push(best.slice());
  }
  let counts = [];
  for (let it = 0; it < iters; it++) {
    const sum = cents.map(() => [0, 0, 0]); counts = cents.map(() => 0);
    for (const p of pts) {
      let bi = 0, bd = Infinity;
      cents.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } });
      sum[bi][0] += p[0]; sum[bi][1] += p[1]; sum[bi][2] += p[2]; counts[bi]++;
    }
    cents.forEach((c, i) => { if (counts[i]) for (let j = 0; j < 3; j++) c[j] = sum[i][j] / counts[i]; });
  }
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  return cents.map((c, i) => ({ hex: hex(c), rgb: c.map(Math.round), share: +(counts[i] / pts.length * 100).toFixed(1) }))
    .sort((a, b) => b.share - a.share);
}

// ---------- PNG writing ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
/** channels: 2 = grey+alpha, 4 = RGBA. data: Uint8Array of w*h*channels. */
function writePNG(file, w, h, data, channels) {
  const colorType = channels === 2 ? 4 : 6;
  const row = w * channels;
  const raw = Buffer.alloc((row + 1) * h), cur = Buffer.alloc(row), best = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    // Each row gets the PNG filter (none, sub, up, average, paeth) that leaves the smallest residues.
    let bestSum = Infinity, bestF = 0;
    for (let f = 0; f < 5; f++) {
      let sum = 0;
      for (let x = 0; x < row; x++) {
        const i = y * row + x, v = data[i];
        const a = x >= channels ? data[i - channels] : 0, b = y ? data[i - row] : 0, c = x >= channels && y ? data[i - row - channels] : 0;
        let pred = 0;
        if (f === 1) pred = a; else if (f === 2) pred = b; else if (f === 3) pred = (a + b) >> 1;
        else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        const r = (v - pred) & 0xff; cur[x] = r; sum += r < 128 ? r : 256 - r;
      }
      if (sum < bestSum) { bestSum = sum; bestF = f; cur.copy(best); }
    }
    raw[y * (row + 1)] = bestF; best.copy(raw, y * (row + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = colorType; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(file, png);
  return png.length;
}

module.exports = { DIR, load, kmeans, writePNG };
