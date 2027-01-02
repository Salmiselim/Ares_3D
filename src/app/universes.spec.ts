import { DEFAULT_UNIVERSES, makeUniverseId, universeBanner, universeName } from './universes';

describe('universes', () => {
  it('makes a link from the name, never one already taken or used by the page', () => {
    expect(makeUniverseId('Harry Potter', [])).toBe('harry-potter');
    expect(makeUniverseId('  Pokémon  !', [])).toBe('pokemon');
    expect(makeUniverseId('Marvel', ['anime', 'marvel'])).toBe('marvel-2');
    expect(makeUniverseId('Marvel', ['marvel', 'marvel-2'])).toBe('marvel-3');
    expect(makeUniverseId('Products', [])).toBe('products-2'); // #products is the product list
    expect(makeUniverseId('هاري بوتر', [])).toBe('universe'); // Arabic letters only
    expect(makeUniverseId('هاري بوتر', ['universe'])).toBe('universe-2');
    expect(makeUniverseId('A'.repeat(60), []).length).toBeLessThanOrEqual(32);
  });

  it('uses the name in the page language, or the main name when it has no translation', () => {
    const samurai = DEFAULT_UNIVERSES.find((u) => u.id === 'samurai')!;
    expect(['en', 'fr', 'ar'].map((l) => universeName(samurai, l as 'en'))).toEqual(['Samurai', 'Samouraï', 'ساموراي']);
    expect(universeName({ ...samurai, nameFr: ' ', nameAr: '' }, 'fr')).toBe('Samurai');
  });

  it('shows the card picture at the top of a universe without a banner', () => {
    const anime = DEFAULT_UNIVERSES[0];
    expect(universeBanner(anime)).toBe('universes/anime-banner.jpg#y=55');
    expect(universeBanner({ ...anime, banner: '' })).toBe('universes/anime.jpg');
  });
});
