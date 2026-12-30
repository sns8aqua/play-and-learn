import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from './backup';
import { applyRecord, bestKey, buildRecord, isPersonalBest, naturalValue } from './history';
import { buildLeaderboard, variantsOf } from './leaderboard';
import { MIXED_V1_BESTS, migrateState, SCHEMA_VERSION } from './migrations';
import { isGameRecord, isHistoryData } from './validate';
import type { AppSettings, GameRecord, Player } from './types';

// Phase 13 item 1: per-variant bests, skipped bests for missing lower-is-better metrics,
// and the version 1 -> 2 migration (saves and backups).

const player = (i: number): Player => ({
  id: `p${i}`,
  name: `P${i}`,
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
  profileId: `prof${i}`,
});

const memory = (id: string, variant: string | undefined, moves: number, at = 1): GameRecord => ({
  id,
  gameId: 'memory-match',
  finishedAt: at,
  metricLabel: 'Moves',
  lowerIsBetter: true,
  ...(variant ? { variant } : {}),
  participants: [{ profileId: 'prof0', name: 'P0', score: 3, won: false, metric: moves }],
});

describe('bestKey and naturalValue', () => {
  it('keys a variant as gameId:variant and a plain game by its id', () => {
    expect(bestKey('memory-match', '4x3')).toBe('memory-match:4x3');
    expect(bestKey('flag-challenge')).toBe('flag-challenge');
    expect(bestKey('flag-challenge', '')).toBe('flag-challenge');
  });
  it('uses the metric, falls back to the score only when higher is better', () => {
    expect(naturalValue({ score: 5, metric: 9 }, true)).toBe(9);
    expect(naturalValue({ score: 5 }, false)).toBe(5);
    expect(naturalValue({ score: 5 })).toBe(5);
    expect(naturalValue({ score: 5 }, true)).toBeUndefined();
  });
});

describe('per-variant bests', () => {
  it('buildRecord copies the variant; no variant means no field', () => {
    const out = { winnerIds: [], scores: { p0: 3 }, metrics: { p0: 12 }, lowerIsBetter: true };
    expect(
      buildRecord('memory-match', [player(0)], { ...out, variant: '4x3' }, 'r', 1),
    ).toMatchObject({ variant: '4x3' });
    expect(buildRecord('memory-match', [player(0)], out, 'r', 1)).not.toHaveProperty('variant');
  });

  it('keeps one best per variant; a small board never beats a large one', () => {
    let agg = applyRecord({}, memory('1', '4x3', 8));
    agg = applyRecord(agg, memory('2', '6x5', 30));
    agg = applyRecord(agg, memory('3', '4x3', 10)); // worse: kept at 8
    agg = applyRecord(agg, memory('4', '6x5', 25)); // better: 25
    expect(agg.prof0!.bestByGame).toEqual({ 'memory-match:4x3': 8, 'memory-match:6x5': 25 });
    expect(agg.prof0).toMatchObject({ games: 4, points: 12 });
  });

  it('isPersonalBest compares within the same variant only', () => {
    const agg = applyRecord({}, memory('1', '4x3', 8));
    const p = (metric: number) => ({ profileId: 'prof0', score: 0, metric });
    const rec = (variant: string) => ({ gameId: 'memory-match', variant, lowerIsBetter: true });
    expect(isPersonalBest(agg, rec('4x3'), p(7))).toBe(true);
    expect(isPersonalBest(agg, rec('4x3'), p(9))).toBe(false);
    expect(isPersonalBest(agg, rec('6x5'), p(7))).toBe(false); // first game of that size
  });

  it('skips the best when a lower-is-better metric is missing (no score fallback)', () => {
    const noMetric: GameRecord = {
      ...memory('1', '4x3', 0),
      participants: [{ profileId: 'prof0', name: 'P0', score: 2, won: false }],
    };
    const agg = applyRecord({}, noMetric);
    expect(agg.prof0).toMatchObject({ games: 1, points: 2, bestByGame: {} });
    const after = applyRecord(agg, memory('2', '4x3', 14));
    expect(after.prof0!.bestByGame).toEqual({ 'memory-match:4x3': 14 });
    expect(
      isPersonalBest(
        after,
        { gameId: 'memory-match', variant: '4x3', lowerIsBetter: true },
        {
          profileId: 'prof0',
          score: 1,
        },
      ),
    ).toBe(false);
  });

  it('still falls back to the score for higher-is-better games', () => {
    const r: GameRecord = {
      id: '1',
      gameId: 'trivia-battle',
      finishedAt: 1,
      participants: [{ profileId: 'prof0', name: 'P0', score: 40, won: false }],
    };
    expect(applyRecord({}, r).prof0!.bestByGame).toEqual({ 'trivia-battle': 40 });
  });
});

describe('leaderboard variants', () => {
  const records = [
    memory('1', '4x3', 8, 1),
    memory('2', '6x5', 30, 2),
    memory('3', undefined, 5, 3),
  ];
  it('lists the recorded variants of a game in natural order', () => {
    expect(variantsOf([...records, memory('4', '4x4', 9, 4)], 'memory-match')).toEqual([
      '4x3',
      '4x4',
      '6x5',
    ]);
    expect(variantsOf(records, 'flag-challenge')).toEqual([]);
  });
  it('filters a per-game board to one variant', () => {
    const base = { records, aggregates: {}, names: {}, period: 'all' as const, now: 10 };
    const one = buildLeaderboard({ ...base, gameId: 'memory-match', variant: '6x5' });
    expect(one).toHaveLength(1);
    expect(one[0]).toMatchObject({ games: 1, best: 30 });
    expect(buildLeaderboard({ ...base, gameId: 'memory-match' })[0]).toMatchObject({ games: 3 });
  });
  it('a missing lower-is-better metric never becomes the board best', () => {
    const r: GameRecord = {
      ...memory('9', '4x3', 0),
      participants: [{ profileId: 'prof0', name: 'P0', score: 1, won: false }],
    };
    const base = { aggregates: {}, names: {}, period: 'all' as const, now: 10 };
    const rows = buildLeaderboard({ ...base, records: [r], gameId: 'memory-match' });
    expect(rows[0]!.best).toBeUndefined();
  });
});

describe('validation of variants', () => {
  it('accepts short labels and rejects junk', () => {
    expect(isGameRecord(memory('1', '4x3', 8))).toBe(true);
    for (const bad of ['', 'x'.repeat(25), '<b>', 7, null, 'a:b'])
      expect(isGameRecord({ ...memory('1', undefined, 8), variant: bad })).toBe(false);
  });
});

describe('migration v1 -> v2', () => {
  // Snapshot of a version 1 history save: Memory Match kept one best across every size.
  const v1 = {
    records: [memory('1', undefined, 20)],
    aggregates: {
      prof0: {
        wins: 3,
        games: 9,
        points: 120,
        bestByGame: { 'memory-match': 6, 'flag-challenge': 40, 'snakes-and-ladders': 21 },
      },
      prof1: { wins: 0, games: 1, points: 5, bestByGame: {} },
    },
  };

  it('is version 2', () => {
    expect(SCHEMA_VERSION).toBe(2);
    expect(MIXED_V1_BESTS).toEqual(['memory-match']);
  });

  it('drops only the mixed-size Memory best; totals, other bests and records stay', () => {
    const copy = structuredClone(v1);
    const out = migrateState('history', v1, 1);
    expect(out).toEqual({
      records: v1.records,
      aggregates: {
        prof0: {
          wins: 3,
          games: 9,
          points: 120,
          bestByGame: { 'flag-challenge': 40, 'snakes-and-ladders': 21 },
        },
        prof1: { wins: 0, games: 1, points: 5, bestByGame: {} },
      },
    });
    expect(v1).toEqual(copy); // pure: the input is not mutated
    expect(isHistoryData(out)).toBe(true);
  });

  it('leaves current data, other stores and junk alone (validators reject junk later)', () => {
    expect(migrateState('history', v1, 2)).toBe(v1);
    const profiles = [{ id: 'a' }];
    expect(migrateState('profiles', profiles, 1)).toBe(profiles);
    expect(migrateState('history', null, 1)).toBeNull();
    expect(migrateState('history', { aggregates: { x: 5 } }, 1)).toEqual({ aggregates: { x: 5 } });
  });
});

describe('backups across versions', () => {
  const settings: AppSettings = {
    soundOn: false,
    volume: 0.5,
    reducedMotion: 'system',
    readAloud: false,
    difficultyMode: 'individual',
    snakesExactRoll: false,
  };
  const profiles = [
    {
      id: 'prof0',
      name: 'Ann',
      avatar: '🦊',
      colour: '#ef4444',
      ageGroup: 'adult' as const,
      createdAt: 1,
    },
  ];
  const history = {
    records: [memory('1', undefined, 20)],
    aggregates: {
      prof0: {
        wins: 1,
        games: 2,
        points: 9,
        bestByGame: { 'memory-match': 6, 'trivia-battle': 30 },
      },
    },
  };

  it('imports a version 1 backup and upgrades its history', () => {
    const v1 = { app: 'play-and-learn', version: 1, exportedAt: 5, profiles, settings, history };
    const res = parseBackup(JSON.stringify(v1));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.version).toBe(2);
    expect(res.data.profiles).toEqual(profiles);
    expect(res.data.history.records).toEqual(history.records);
    expect(res.data.history.aggregates.prof0!.bestByGame).toEqual({ 'trivia-battle': 30 });
  });

  it('round-trips a version 2 backup with variant records and keyed bests unchanged', () => {
    const v2History = {
      records: [memory('1', '4x3', 8)],
      aggregates: {
        prof0: { wins: 0, games: 1, points: 3, bestByGame: { 'memory-match:4x3': 8 } },
      },
    };
    const res = parseBackup(
      JSON.stringify(createBackup({ profiles, settings, history: v2History }, 7)),
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.history).toEqual(v2History);
  });

  it('still rejects a backup from a newer app', () => {
    const v3 = { app: 'play-and-learn', version: 3, exportedAt: 5, profiles, settings, history };
    expect(parseBackup(JSON.stringify(v3)).ok).toBe(false);
  });
});
