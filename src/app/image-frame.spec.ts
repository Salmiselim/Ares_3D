import { DEFAULT_FRAME, imageFrame, imageSrc, withFrame } from './image-frame';

describe('photo framing', () => {
  const url = 'https://x.supabase.co/storage/v1/object/public/product-images/a.jpg';

  it('keeps the plain URL when nothing is changed', () => {
    expect(withFrame(url, DEFAULT_FRAME)).toBe(url);
    expect(imageFrame(url)).toEqual(DEFAULT_FRAME);
  });

  it('stores and reads back zoom, position and fit', () => {
    const framed = withFrame(url, { x: 20, y: 75.3, zoom: 1.666, fit: 'contain' });
    expect(framed).toBe(`${url}#x=20&y=75.5&z=1.67&fit=contain`);
    expect(imageFrame(framed)).toEqual({ x: 20, y: 75.5, zoom: 1.67, fit: 'contain' });
    expect(imageSrc(framed)).toBe(url);
  });

  it('replaces an old framing and ignores bad values', () => {
    const framed = withFrame(`${url}#x=10`, { ...DEFAULT_FRAME, zoom: 2 });
    expect(framed).toBe(`${url}#z=2`);
    expect(imageFrame(`${url}#x=500&y=abc&z=9`)).toEqual({ x: 100, y: 50, zoom: 3, fit: 'cover' });
  });
});
