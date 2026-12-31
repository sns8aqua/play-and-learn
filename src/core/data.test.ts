import { describe, expect, it } from 'vitest';
import {
  HISTORY_CAP,
  appendCapped,
  applyRecord,
  buildRecord,
  removeProfileData,
  type Aggregates,
} from './history';
import { buildLeaderboard } from './leaderboard';
import { createBackup, parseBackup } from './backup';
import { createMemoryAdapter, quarantine, readValidated, createBrowserAdapter } from './storage';
import { migrateState } from './migrations';
import { isProfileList, isHistoryData, isAppSettings } from './validate';
import type { GameRecord, Player, AppSettings } from './types';

const DAY = 86_400_000;
const NOW = 100 * DAY;

const rec = (
  id: string,
  winner: string,
  at: number,
  gameId = 'g',
  extra: Partial<GameRecord> = {},
): GameRecord => ({
  id,
  gameId,
  finishedAt: at,
  participants: ['a', 'b'].map((p) => ({
    profileId: p,
    name: p.toUpperCase(),
    score: p === winner ? 10 : 4,
    won: p === winner,
  })),
  ...extra,
});

describe('history', () => {
  it('excludes guests; null when nobody saved', () => {
    const players: Player[] = [
      { id: '1', name: 'A', avatar: 'x', colour: 'c', ageGroup: 'adult', score: 0, profileId: 'a' },
      { id: '2', name: 'G', avatar: 'x', colour: 'd', ageGroup: 'adult', score: 0 },
    ];
    const outcome = { winnerIds: ['2'], scores: { '1': 3, '2': 9 } };
    const r = buildRecord('g', players, outcome, 'r1', 5)!;
    expect(r.participants).toEqual([{ profileId: 'a', name: 'A', score: 3, won: false }]);
    expect(buildRecord('g', [players[1]!], outcome, 'r2', 5)).toBeNull();
  });

  it('cap keeps aggregates correct', () => {
    let records: GameRecord[] = [];
    let agg: Aggregates = {};
    const total = HISTORY_CAP + 25;
    for (let i = 0; i < total; i++) {
      const r = rec(`r${i}`, i % 3 === 0 ? 'a' : 'b', i);
      records = appendCapped(records, r);
      agg = applyRecord(agg, r);
    }
    expect(records).toHaveLength(HISTORY_CAP);
    expect(records[0]!.id).toBe('r25');
    expect(agg.a!.games).toBe(total);
    expect(agg.a!.wins).toBe(Math.ceil(total / 3));
    expect(agg.a!.points + agg.b!.points).toBe(
      agg.a!.wins * 10 + (total - agg.a!.wins) * 4 + agg.b!.wins * 10 + (total - agg.b!.wins) * 4,
    );
  });

  it('tracks best per game, honouring lowerIsBetter', () => {
    const mk = (m: number) =>
      rec('x', 'a', 1, 'race', {
        lowerIsBetter: true,
        participants: [{ profileId: 'a', name: 'A', score: 1, won: true, metric: m }],
      });
    let agg = applyRecord({}, mk(30));
    agg = applyRecord(agg, mk(20));
    agg = applyRecord(agg, mk(25));
    expect(agg.a!.bestByGame.race).toBe(20);
  });

  it('removes a profile everywhere', () => {
    const records = [rec('1', 'a', 1)];
    const out = removeProfileData(records, applyRecord({}, records[0]!), 'a');
    expect(out.aggregates.a).toBeUndefined();
    expect(out.records[0]!.participants.map((p) => p.profileId)).toEqual(['b']);
  });
});

describe('leaderboard', () => {
  const records = [
    rec('1', 'a', NOW - 1 * DAY),
    rec('2', 'b', NOW - 10 * DAY),
    rec('3', 'b', NOW - 50 * DAY),
    rec('4', 'b', NOW - 2 * DAY, 'other'),
  ];
  const aggregates = records.reduce(applyRecord, {} as Aggregates);
  const names = { a: 'Ann', b: 'Ben' };
  const board = (p: Parameters<typeof buildLeaderboard>[0]['period'], gameId?: string) =>
    buildLeaderboard({ records, aggregates, names, period: p, now: NOW, gameId });

  it('all-time uses aggregates, sorted by wins then win rate then points', () => {
    const rows = board('all');
    expect(rows.map((r) => [r.name, r.wins, r.games])).toEqual([
      ['Ben', 3, 4],
      ['Ann', 1, 4],
    ]);
    expect(rows[0]!.winRate).toBe(0.75);
  });
  it('filters by month and week', () => {
    expect(board('month').map((r) => [r.name, r.wins, r.games])).toEqual([
      ['Ben', 2, 3],
      ['Ann', 1, 3],
    ]);
    expect(board('week').map((r) => [r.name, r.wins])).toEqual([
      ['Ann', 1],
      ['Ben', 1],
    ]);
  });
  it('per-game board and tie-breaks by win rate', () => {
    expect(board('all', 'other').map((r) => r.name)).toEqual(['Ben', 'Ann']);
    const rows = buildLeaderboard({
      records: [],
      aggregates: {
        x: { wins: 2, games: 4, points: 5, bestByGame: {} },
        y: { wins: 2, games: 3, points: 1, bestByGame: {} },
      },
      names: { x: 'X', y: 'Y' },
      period: 'all',
      now: NOW,
    });
    expect(rows.map((r) => r.name)).toEqual(['Y', 'X']);
  });
  it('empty data gives no rows', () => {
    expect(
      buildLeaderboard({ records: [], aggregates: {}, names: {}, period: 'week', now: NOW }),
    ).toEqual([]);
  });
});

describe('storage', () => {
  const env = (state: unknown, version = 1) => JSON.stringify({ state, version });
  const isArr = (s: unknown): s is number[] => Array.isArray(s);

  it('reads valid, missing, and corrupt data', () => {
    const a = createMemoryAdapter();
    const read = () => readValidated(a, 'k', (s) => s, isArr, 123);
    expect(read()).toEqual({ status: 'missing' });
    a.setItem('k', env([1, 2]));
    expect(read()).toEqual({ status: 'ok', value: [1, 2] });
    a.setItem('k', '{not json');
    const res = read();
    expect(res.status).toBe('corrupt');
    expect(a.getItem('k')).toBeNull();
    expect(JSON.parse(a.getItem('pal:corrupt:123')!)).toEqual({ key: 'k', raw: '{not json' });
  });
  it('quarantines schema-invalid state and avoids id collisions', () => {
    const a = createMemoryAdapter();
    a.setItem('k', env({ nope: true }));
    expect(readValidated(a, 'k', (s) => s, isArr, 5).status).toBe('corrupt');
    a.setItem('k', env('bad'));
    expect(quarantine(a, 'k', 'x', 5)).toBe('pal:corrupt:5-1');
  });
  it('falls back to memory when localStorage is unavailable', () => {
    expect(createBrowserAdapter(() => undefined).persistent).toBe(false);
    const throwing = () => {
      throw new Error('denied');
    };
    expect(createBrowserAdapter(throwing).persistent).toBe(false);
    const full = {
      setItem: throwing,
      removeItem: () => {},
      getItem: () => null,
    } as unknown as Storage;
    const adapter = createBrowserAdapter(() => full);
    adapter.setItem('a', 'b');
    expect(adapter.getItem('a')).toBe('b');
    expect(adapter.persistent).toBe(false);
  });
  it('migration stub passes current state through', () => {
    const s = { a: 1 };
    expect(migrateState('profiles', s, 1)).toBe(s);
    expect(migrateState('profiles', s, 0)).toBe(s);
  });
});

describe('backup', () => {
  const settings: AppSettings = {
    soundOn: true,
    volume: 0.5,
    reducedMotion: 'system',
    readAloud: false,
    difficultyMode: 'individual',
    snakesExactRoll: false,
  };
  const profiles = [
    {
      id: 'a',
      name: 'Ann',
      avatar: '🦊',
      colour: '#ef4444',
      ageGroup: 'adult' as const,
      createdAt: 1,
    },
  ];
  const good = createBackup(
    { profiles, settings, history: { records: [rec('1', 'a', 1)], aggregates: {} } },
    9,
  );

  it('round-trips a valid backup', () => {
    const res = parseBackup(JSON.stringify(good));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.profiles).toEqual(profiles);
  });
  it.each([
    ['not json', '{oops'],
    ['wrong app', JSON.stringify({ ...good, app: 'other' })],
    ['future version', JSON.stringify({ ...good, version: 99 })],
    ['bad profiles', JSON.stringify({ ...good, profiles: [{ id: 1 }] })],
    ['bad settings', JSON.stringify({ ...good, settings: { ...settings, volume: 5 } })],
    ['bad history', JSON.stringify({ ...good, history: { records: [{}], aggregates: {} } })],
    ['array', '[]'],
  ])('rejects %s', (_n, text) => {
    expect(parseBackup(text).ok).toBe(false);
  });
  it('validators reject junk', () => {
    expect(isProfileList('x')).toBe(false);
    expect(isHistoryData(null)).toBe(false);
    expect(isAppSettings({})).toBe(false);
  });
});

describe('text size setting', () => {
  const base = {
    soundOn: false,
    volume: 0.6,
    reducedMotion: 'system',
    readAloud: false,
    difficultyMode: 'individual',
    snakesExactRoll: false,
  };
  it('is optional, so older saves and backups stay valid', () => {
    expect(isAppSettings(base)).toBe(true);
  });
  it.each(['small', 'normal', 'large'])('accepts %s', (textSize) => {
    expect(isAppSettings({ ...base, textSize })).toBe(true);
  });
  it.each(['huge', 12, '', null])('rejects %s', (textSize) => {
    expect(isAppSettings({ ...base, textSize })).toBe(false);
  });
});
