import { describe, expect, it } from 'vitest';
import { CONTINENTS } from '@/games/content/schema';
import { COUNTRIES } from '@/games/content/flag';
import { ANSWER_CODES, MAP_BY_ID, MAP_COUNTRIES, MAP_QUESTIONS } from './countries';
import { MAP_HEIGHT, MAP_NEUTRAL, MAP_SHAPES, MAP_WIDTH } from './worldPaths';

const PATH = /^(M-?\d+ -?\d+l(-?\d+|\s-?\d+)+z)+$/;
const listCodes = new Set(COUNTRIES.map((c) => c.code));
const DISPUTED = ['tw', 'xk', 'ps', 'eh', 'fk', 'io', 'aq'];

describe('world map data', () => {
  it('has unique lowercase ISO alpha-2 ids', () => {
    const ids = MAP_SHAPES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]{2}$/);
  });

  it('draws every country in the country list', () => {
    const missing = COUNTRIES.filter((c) => !MAP_BY_ID[c.code]).map((c) => c.code);
    expect(missing).toEqual([]);
  });

  it('only asks about countries that are in the list and on the map', () => {
    for (const q of MAP_QUESTIONS) {
      expect(listCodes.has(q.id)).toBe(true);
      expect(MAP_BY_ID[q.id]?.inList).toBe(true);
    }
    // ...and every list country can be asked at some difficulty.
    expect(new Set(MAP_QUESTIONS.map((q) => q.id))).toEqual(listCodes);
  });

  it('never names, asks about or accepts disputed areas (drawn neutral instead)', () => {
    for (const code of DISPUTED) {
      expect(MAP_BY_ID[code]).toBeUndefined();
      expect(ANSWER_CODES).not.toContain(code);
    }
    expect(MAP_NEUTRAL.length).toBeGreaterThan(0);
  });

  it('has well-formed relative paths inside the view box', () => {
    for (const d of [...MAP_SHAPES.map((s) => s.d), ...MAP_NEUTRAL]) expect(d).toMatch(PATH);
    for (const s of MAP_SHAPES) {
      const [x0, y0, x1, y1] = s.box;
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(y0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(MAP_WIDTH);
      expect(y1).toBeLessThanOrEqual(MAP_HEIGHT);
      expect(x1).toBeGreaterThanOrEqual(x0);
      expect(CONTINENTS).toContain(s.continent);
    }
  });

  it('marks small countries and islands as tiny (they get enlarged hit areas)', () => {
    for (const code of ['sg', 'mt', 'mv', 'lu']) expect(MAP_BY_ID[code]?.shape.tiny).toBe(true);
    for (const code of ['ru', 'br', 'au']) expect(MAP_BY_ID[code]?.shape.tiny).toBe(false);
  });

  it('prefers the country list names and sorts by name', () => {
    expect(MAP_BY_ID.us?.name).toBe('United States');
    const names = MAP_COUNTRIES.map((c) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('builds difficulty pools: easy large per continent, medium more, hard small', () => {
    const tier = (d: string) => MAP_QUESTIONS.filter((q) => q.difficulty === d).map((q) => q.id);
    const easy = tier('easy');
    const medium = tier('medium');
    const hard = tier('hard');
    expect(new Set(easy.map((id) => MAP_BY_ID[id]!.continent))).toEqual(new Set(CONTINENTS));
    expect(medium.length).toBeGreaterThan(easy.length);
    for (const id of easy) expect(medium).toContain(id);
    for (const id of easy) expect(MAP_BY_ID[id]!.shape.tiny).toBe(false);
    for (const id of ['sg', 'mt', 'mv', 'jm']) expect(hard).toContain(id);
    for (const id of hard) expect(easy).not.toContain(id);
  });
});
