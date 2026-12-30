import { describe, expect, it } from 'vitest';
import { FESTIVALS, GODS, MANTRAS } from './content';

const nonEmpty = (s: unknown) => typeof s === 'string' && s.trim().length > 0;
const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/;

describe('spirituality content', () => {
  it('gods are complete with unique slug ids', () => {
    expect(new Set(GODS.map((g) => g.id)).size).toBe(GODS.length);
    for (const g of GODS) {
      expect(g.id).toMatch(slug);
      for (const k of [
        'name',
        'tamilName',
        'title',
        'about',
        'story',
        'lesson',
        'visual',
      ] as const) {
        expect(nonEmpty(g[k]), `${g.id}.${k}`).toBe(true);
      }
      expect(['hindu', 'tamil', 'both']).toContain(g.tradition);
      expect(g.symbols.length).toBeGreaterThan(0);
      expect(g.mantras.length).toBeGreaterThan(0);
    }
  });

  it('every mantra has script, transliteration, meaning and a unique id', () => {
    expect(new Set(MANTRAS.map((m) => m.id)).size).toBe(MANTRAS.length);
    for (const m of MANTRAS) {
      for (const k of ['text', 'transliteration', 'meaning', 'when'] as const) {
        expect(nonEmpty(m[k]), `${m.id}.${k}`).toBe(true);
      }
      expect(['sa', 'ta']).toContain(m.lang);
      const script = m.lang === 'sa' ? /[\u0900-\u097F]/ : /[\u0B80-\u0BFF]/;
      expect(m.text, `${m.id} script`).toMatch(script);
    }
  });

  it('festivals are complete with unique slug ids', () => {
    expect(new Set(FESTIVALS.map((f) => f.id)).size).toBe(FESTIVALS.length);
    for (const f of FESTIVALS) {
      expect(f.id).toMatch(slug);
      for (const k of [
        'name',
        'tamilName',
        'region',
        'when',
        'summary',
        'story',
        'food',
        'visual',
      ] as const) {
        expect(nonEmpty(f[k]), `${f.id}.${k}`).toBe(true);
      }
      expect(['hindu', 'sikh', 'muslim', 'christian', 'buddhist']).toContain(f.faith);
      expect(f.howCelebrated.length).toBeGreaterThan(0);
    }
  });
});
