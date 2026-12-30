import { MAX_H, MAX_W, PARTNERS, partnerSize } from './partners';

describe('partner logos', () => {
  it('keeps each logo in its own shape and within the size limits', () => {
    for (const p of PARTNERS) {
      const { w, h } = partnerSize(p);
      expect(Math.abs(w / h - p.aspect)).toBeLessThan(0.05);
      expect(h).toBeLessThanOrEqual(Math.ceil(MAX_H * 1.2));
      expect(w).toBeLessThanOrEqual(MAX_W);
    }
  });

  it('shows a solid logo smaller than thin lettering of the same shape', () => {
    const solid = partnerSize({ aspect: 1.5, fill: 0.6 });
    const thin = partnerSize({ aspect: 1.5, fill: 0.15 });
    expect(solid.w).toBeLessThan(thin.w);
  });

  it('lets only sparse logos stand taller than the others', () => {
    expect(partnerSize({ aspect: 0.7, fill: 0.6 }).h).toBe(MAX_H);
    expect(partnerSize({ aspect: 0.7, fill: 0.08 }).h).toBeGreaterThan(MAX_H);
  });

  it('gives every logo something to draw, and every recoloured part a colour per theme', () => {
    const hex = /^#[0-9a-f]{6}$/i;
    expect(new Set(PARTNERS.map((p) => p.id)).size).toBe(PARTNERS.length);
    for (const p of PARTNERS) {
      expect(p.colour || p.inks.length > 0).toBe(true);
      for (const ink of p.inks) {
        expect(ink.light).toMatch(hex);
        expect(ink.dark).toMatch(hex);
      }
    }
  });
});
