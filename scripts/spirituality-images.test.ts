// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error - plain .mjs helper, no types
import { matchForId, ratioNote } from './spirituality-images.mjs';

// Guards the rules that `npm run spirit:images` relies on when filing the Phase 8 artwork.
// The subtle one is case: macOS resolves `ganesha.PNG` for `ganesha.png`, but the Vite glob in
// src/learn/spirituality/images.ts is case-sensitive, so such a file is invisible to the app.

const imagesTs = readFileSync('src/learn/spirituality/images.ts', 'utf8');

describe('extensions stay in step with the app glob', () => {
  const glob = /assets\/spirituality\/\*\/\*\.\{([a-z,]+)\}/.exec(imagesTs);

  it('finds the glob in images.ts', () => {
    expect(glob).not.toBeNull();
  });

  it.each(glob![1]!.split(','))('accepts .%s, which the app loads', (ext) => {
    expect(matchForId([`ganesha.${ext}`], 'ganesha').exact).toBe(`ganesha.${ext}`);
  });
});

describe('matchForId', () => {
  it('ignores files belonging to other ids', () => {
    expect(matchForId(['murugan.webp', 'pongal.webp'], 'ganesha').exact).toBeUndefined();
  });

  it('prefers an exactly named file', () => {
    expect(matchForId(['ganesha.webp', 'ganesha.PNG'], 'ganesha').exact).toBe('ganesha.webp');
  });

  it('reports a miscased file as not usable by the app', () => {
    const { exact, miscased } = matchForId(['Ganesha.WEBP'], 'ganesha');
    expect(exact).toBeUndefined();
    expect(miscased).toBe('Ganesha.WEBP');
  });

  it('does not treat an unrelated extension as the image', () => {
    expect(matchForId(['ganesha.txt', 'ganesha.svg'], 'ganesha')).toEqual({
      exact: undefined,
      miscased: undefined,
    });
  });
});

describe('ratioNote', () => {
  it('passes 4:3, the ratio the cards are cropped to', () => {
    expect(ratioNote({ w: 1600, h: 1200 })).toBeNull();
  });

  it('flags a square image', () => {
    expect(ratioNote({ w: 1024, h: 1024 })).toMatch(/not 4:3/);
  });

  it('calls out portrait separately', () => {
    expect(ratioNote({ w: 900, h: 1600 })).toMatch(/portrait/);
  });
});
