import { DEFAULT_FRAME } from './image-frame';
import { MATCH_MARGIN, closestProducts, dot, focusSquare, middleSquare, packVector, similarities, unit, unpackVector } from './photo-vectors';

describe('search by photo (maths)', () => {
  it('looks at the part of a product photo its card focuses on', () => {
    expect(middleSquare(400, 300)).toEqual({ x: 50, y: 0, size: 300 });
    expect(focusSquare(400, 300, DEFAULT_FRAME)).toEqual({ x: 50, y: 0, size: 300 });
    // Zoomed ×2 on the bottom-right corner: a square half as big, in that corner.
    expect(focusSquare(400, 300, { x: 100, y: 100, zoom: 2, fit: 'cover' })).toEqual({ x: 250, y: 150, size: 150 });
    expect(focusSquare(400, 300, { x: 0, y: 0, zoom: 3, fit: 'contain' })).toEqual(middleSquare(400, 300));
  });

  it('compares directions, whatever the length', () => {
    expect(Array.from(unit([3, 4]))).toEqual([expect.closeTo(0.6, 6), expect.closeTo(0.8, 6)]);
    expect(dot(unit([1, 2, 3]), unit([2, 4, 6]))).toBeCloseTo(1, 6);
    expect(dot(unit([1, 0]), unit([0, 1]))).toBe(0);
  });

  it('packs a vector small and reads it back almost exactly', () => {
    const v = unit(Array.from({ length: 1280 }, (_, i) => Math.sin(i) + 1));
    const packed = packVector(v);
    expect(packed.length).toBeLessThan(1800);
    const back = unpackVector(packed)!;
    expect(back.length).toBe(v.length);
    expect(dot(unit(back), v)).toBeGreaterThan(0.9999);
    expect(unpackVector('not a vector!')).toBeNull();
  });

  it('ranks the product that looks like the photo first, ignoring what all photos share', () => {
    const shared = [5, 5, 5, 5, 5, 5];
    const look = (i: number) => unit(shared.map((x, j) => x + (j === i ? 3 : 0)));
    const products = new Map(Array.from({ length: 6 }, (_, i) => [`p${i}`, [look(i)]]));
    const scores = similarities(look(2), products);
    const ranked = [...scores].sort((a, b) => b[1] - a[1]);
    expect(ranked[0]).toEqual(['p2', expect.closeTo(1, 5)]);
    // Without the shared part, the others are clearly unlike the photo.
    expect(ranked[1][1]).toBeLessThan(0.5);
  });

  it('shows the clear matches, never fewer than 4 nor more than 12', () => {
    const scores = new Map(Array.from({ length: 20 }, (_, i) => [`p${i}`, 0.9 - i * 0.01]));
    expect(closestProducts(scores)).toHaveLength(12);
    const oneClear = new Map([['a', 0.8], ['b', 0.8 - MATCH_MARGIN - 0.1], ['c', 0.1], ['d', 0], ['e', -0.2]]);
    expect(closestProducts(oneClear)).toEqual(['a', 'b', 'c', 'd']);
    expect(closestProducts(oneClear, 1)).toEqual(['a']);
    expect(closestProducts(new Map())).toEqual([]);
  });
});
