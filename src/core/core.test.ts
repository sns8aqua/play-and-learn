import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { validatePlayers, nextFreeColour, PLAYER_COLOURS, MAX_NAME_LENGTH } from './players';
import { advanceTurn, nextActiveTurn, randomOrder } from './turns';
import { scoreAnswer } from './scoring';

const P = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    colour: PLAYER_COLOURS[i]!.id,
  }));

describe('rng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seq = (r: ReturnType<typeof createRng>) => Array.from({ length: 5 }, () => r.next());
    expect(seq(a)).toEqual(seq(b));
    expect(seq(createRng(1))).not.toEqual(seq(createRng(2)));
  });
  it('int stays in range and shuffle keeps members', () => {
    const r = createRng(7);
    for (let i = 0; i < 200; i++) expect(r.int(6)).toBeLessThan(6);
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(() => r.int(0)).toThrow();
    expect(() => r.pick([])).toThrow();
  });
});

describe('validatePlayers', () => {
  it.each([2, 3, 4])('accepts %i players', (n) => {
    expect(validatePlayers(P(n))).toEqual([]);
  });
  it('rejects 1 and 5 players', () => {
    expect(validatePlayers(P(1)).map((i) => i.code)).toEqual(['too-few']);
    expect(validatePlayers(P(5)).map((i) => i.code)).toContain('too-many');
  });
  it('respects per-game limits', () => {
    expect(validatePlayers(P(1), { min: 1, max: 1 })).toEqual([]);
    expect(validatePlayers(P(3), { min: 2, max: 2 }).map((i) => i.code)).toEqual(['too-many']);
  });
  it('flags duplicate names (case/space-insensitive) and colours', () => {
    const ps = P(2);
    ps[1] = { ...ps[1]!, name: '  player   0 ', colour: ps[0]!.colour };
    expect(
      validatePlayers(ps)
        .map((i) => i.code)
        .sort(),
    ).toEqual(['duplicate-colour', 'duplicate-name']);
  });
  it('flags empty and over-long names', () => {
    const ps = P(2);
    ps[0] = { ...ps[0]!, name: '   ' };
    ps[1] = { ...ps[1]!, name: 'x'.repeat(MAX_NAME_LENGTH + 1) };
    expect(validatePlayers(ps).map((i) => i.code)).toEqual(['empty-name', 'name-too-long']);
  });
  it('auto-assigns the first unused colour', () => {
    expect(nextFreeColour([PLAYER_COLOURS[0]!.id])).toBe(PLAYER_COLOURS[1]!.id);
  });
});

describe('turns', () => {
  it('advances and wraps', () => {
    expect(advanceTurn(0, 3)).toBe(1);
    expect(advanceTurn(2, 3)).toBe(0);
  });
  it('skips players and returns null when all skipped', () => {
    expect(nextActiveTurn(0, 3, (i) => i === 1)).toBe(2);
    expect(nextActiveTurn(2, 3, (i) => i === 0)).toBe(1);
    expect(nextActiveTurn(0, 3, () => true)).toBeNull();
  });
  it('random order is deterministic with a seed', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(randomOrder(items, createRng(5))).toEqual(randomOrder(items, createRng(5)));
    expect(randomOrder(items, createRng(5)).sort()).toEqual(items);
  });
});

describe('scoring', () => {
  it('uses difficulty base points', () => {
    expect([scoreAnswer('easy'), scoreAnswer('medium'), scoreAnswer('hard')]).toEqual([10, 20, 30]);
  });
  it('subtracts hints with a floor of 1', () => {
    expect(scoreAnswer('hard', 2)).toBe(20);
    expect(scoreAnswer('easy', 5)).toBe(1);
    expect(scoreAnswer('easy', -3)).toBe(10);
  });
});

describe('solo history rule', () => {
  const mk = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: `p${i}`,
      name: `P${i}`,
      avatar: 'a',
      colour: 'c',
      ageGroup: '10-12' as const,
      score: 0,
      profileId: `prof${i}`,
    }));
  it('records solo as not won but keeps points and best', async () => {
    const { buildRecord, applyRecord, isPersonalBest } = await import('./history');
    const rec = buildRecord('g', mk(1), { winnerIds: ['p0'], scores: { p0: 40 } }, 'r', 1)!;
    expect(rec.participants[0]!.won).toBe(false);
    const agg = applyRecord({}, rec);
    expect(agg.prof0).toMatchObject({ wins: 0, games: 1, points: 40, bestByGame: { g: 40 } });
    const part = (score: number) => ({ profileId: 'prof0', score });
    expect(isPersonalBest(agg, { gameId: 'g' }, part(50))).toBe(true);
    expect(isPersonalBest(agg, { gameId: 'g' }, part(30))).toBe(false);
    expect(isPersonalBest({}, { gameId: 'g' }, part(30))).toBe(false);
  });
  it('still records wins with two players', async () => {
    const { buildRecord } = await import('./history');
    const rec = buildRecord('g', mk(2), { winnerIds: ['p0'], scores: { p0: 1, p1: 0 } }, 'r', 1)!;
    expect(rec.participants.map((p) => p.won)).toEqual([true, false]);
  });
  it('validates 1 player at min 1 but not min 2; turns wrap', async () => {
    const { advanceTurn } = await import('./turns');
    expect(validatePlayers(mk(1), { min: 1, max: 4 })).toEqual([]);
    expect(validatePlayers(mk(1), { min: 2, max: 4 }).map((i) => i.code)).toEqual(['too-few']);
    expect(advanceTurn(0, 1)).toBe(0);
  });
});
