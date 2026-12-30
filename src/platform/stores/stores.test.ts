import { beforeEach, describe, expect, it } from 'vitest';
import * as dummyGame from '@/games/dummy';
import { TURNS_EACH } from '@/games/dummy/engine';
import type { AnyGameModule, GameDefinition, Player } from '@/core/types';
import { useHistoryStore } from './historyStore';
import { useNoticeStore } from './notices';
import { useProfilesStore } from './profilesStore';
import { DEFAULT_SETTINGS, useSettingsStore } from './settingsStore';
import { useSessionStore } from './sessionStore';
import { HISTORY_CAP } from '@/core/history';

const dummy: { dummyModule: AnyGameModule } = dummyGame;
const game: GameDefinition = {
  id: 'dummy-game',
  name: 'Dummy',
  category: 'party',
  status: 'playable',
  icon: 'Target',
  description: '',
  minPlayers: 2,
  maxPlayers: 4,
  estMinutes: 1,
  difficulty: 1,
  playMode: 'turn',
  usesEducationEngine: false,
};
const settings = { difficultyMode: 'individual' as const, sharedDifficulty: 'medium' as const };
const player = (id: string, profileId?: string): Player => ({
  id,
  name: id,
  avatar: '🦊',
  colour: id,
  ageGroup: 'adult',
  score: 0,
  ...(profileId ? { profileId } : {}),
});

beforeEach(() => {
  localStorage.clear();
  useProfilesStore.setState({ profiles: [] });
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS });
  useHistoryStore.setState({ records: [], aggregates: {} });
  useSessionStore.setState({ session: null, rejection: null });
  useNoticeStore.setState({ notices: [] });
});

function playToEnd() {
  for (let i = 0; i < 40; i++) {
    const s = useSessionStore.getState().session!;
    if (s.outcome) return;
    const id = dummy.dummyModule.selectCurrentPlayerId(s.state)!;
    useSessionStore.getState().dispatch(id, { type: 'draw' });
  }
}

describe('session store', () => {
  it('rejects out-of-turn actions with a message', () => {
    useSessionStore
      .getState()
      .start(game, dummy.dummyModule, [player('a'), player('b')], settings, 1);
    const s = useSessionStore.getState().session!;
    const current = dummy.dummyModule.selectCurrentPlayerId(s.state)!;
    const other = s.players.find((p) => p.id !== current)!.id;
    expect(useSessionStore.getState().dispatch(other, { type: 'draw' })).toBe(false);
    expect(useSessionStore.getState().rejection).toMatch(/turn/);
    expect(useSessionStore.getState().session!.state).toBe(s.state);
    expect(useSessionStore.getState().dispatch(current, { type: 'draw' })).toBe(true);
    expect(useSessionStore.getState().rejection).toBeNull();
  });

  it('is deterministic for a given seed (start order and results)', () => {
    const run = () => {
      useSessionStore
        .getState()
        .start(game, dummy.dummyModule, [player('a'), player('b'), player('c')], settings, 99);
      const order = useSessionStore.getState().session!.players.map((p) => p.id);
      playToEnd();
      return [order, useSessionStore.getState().session!.outcome];
    };
    expect(run()).toEqual(run());
  });

  it('records only saved profiles; guests are never recorded', () => {
    useSessionStore
      .getState()
      .start(game, dummy.dummyModule, [player('a', 'pa'), player('g')], settings, 3);
    playToEnd();
    const { records, aggregates } = useHistoryStore.getState();
    expect(records).toHaveLength(1);
    expect(records[0]!.participants.map((p) => p.profileId)).toEqual(['pa']);
    expect(Object.keys(aggregates)).toEqual(['pa']);
    expect(aggregates.pa!.games).toBe(1);
  });

  it('does not record a game with only guests, and records once', () => {
    useSessionStore
      .getState()
      .start(game, dummy.dummyModule, [player('g1'), player('g2')], settings, 3);
    playToEnd();
    expect(useHistoryStore.getState().records).toHaveLength(0);
    expect(useSessionStore.getState().dispatch('g1', { type: 'draw' })).toBe(false);
  });

  it.each([2, 3, 4])('%i players: turns rotate through everyone and wrap', (n) => {
    const lineup = Array.from({ length: n }, (_, i) => player(`p${i}`));
    useSessionStore.getState().start(game, dummy.dummyModule, lineup, settings, 7);
    const s0 = useSessionStore.getState().session!;
    expect(Object.values(dummy.dummyModule.selectScores(s0.state))).toEqual(Array(n).fill(0));
    const seen: string[] = [];
    for (let i = 0; i < n * 2; i++) {
      const s = useSessionStore.getState().session!;
      seen.push(dummy.dummyModule.selectCurrentPlayerId(s.state)!);
      useSessionStore.getState().dispatch(seen.at(-1)!, { type: 'draw' });
    }
    expect(new Set(seen.slice(0, n)).size).toBe(n);
    expect(seen.slice(n)).toEqual(seen.slice(0, n));
  });

  it('flags a personal best only when a saved player beats a stored best', () => {
    const run = (seed: number) => {
      useSessionStore
        .getState()
        .start(game, dummy.dummyModule, [player('a', 'pa')], settings, seed);
      playToEnd();
      return useSessionStore.getState().session!;
    };
    expect(run(1).personalBests).toEqual([]); // first game: nothing to beat
    useHistoryStore.setState((h) => ({
      ...h,
      aggregates: { pa: { ...h.aggregates.pa!, bestByGame: { 'dummy-game': -1 } } },
    }));
    expect(run(1).personalBests).toEqual(['a']);
  });

  it('restart resets scores with the same lineup; exit clears', () => {
    useSessionStore
      .getState()
      .start(game, dummy.dummyModule, [player('a'), player('b')], settings, 3);
    playToEnd();
    useSessionStore.getState().restart();
    const s = useSessionStore.getState().session!;
    expect(s.outcome).toBeNull();
    expect((s.state as { taken: number }).taken).toBe(0);
    expect(s.players.map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(TURNS_EACH).toBe(3);
    useSessionStore.getState().exit();
    expect(useSessionStore.getState().session).toBeNull();
  });
});

describe('persisted stores', () => {
  it('profiles add/update/delete and persist to localStorage', () => {
    const p = useProfilesStore
      .getState()
      .addProfile({ name: 'Ann', avatar: '🦊', colour: '#ef4444', ageGroup: '7-9' });
    useProfilesStore.getState().updateProfile(p.id, { name: 'Anna' });
    expect(JSON.parse(localStorage.getItem('pal:v1:profiles')!).state.profiles[0].name).toBe(
      'Anna',
    );
    useProfilesStore.getState().deleteProfile(p.id);
    expect(useProfilesStore.getState().profiles).toEqual([]);
  });

  it('settings update and reset', () => {
    useSettingsStore.getState().update({ soundOn: true, volume: 0.2 });
    expect(useSettingsStore.getState().settings.volume).toBe(0.2);
    useSettingsStore.getState().reset();
    expect(useSettingsStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('history cap keeps aggregates; removing a profile clears its data', () => {
    for (let i = 0; i < HISTORY_CAP + 5; i++) {
      useHistoryStore.getState().record({
        id: `r${i}`,
        gameId: 'g',
        finishedAt: i,
        participants: [{ profileId: 'a', name: 'A', score: 2, won: true }],
      });
    }
    const h = useHistoryStore.getState();
    expect(h.records).toHaveLength(HISTORY_CAP);
    expect(h.aggregates.a).toMatchObject({ games: HISTORY_CAP + 5, wins: HISTORY_CAP + 5 });
    h.removeProfile('a');
    expect(useHistoryStore.getState().aggregates.a).toBeUndefined();
    expect(useHistoryStore.getState().records).toEqual([]);
  });

  it('quarantines corrupt persisted data and shows a notice on rehydrate', async () => {
    localStorage.setItem(
      'pal:v1:profiles',
      JSON.stringify({ state: { profiles: [{ bad: 1 }] }, version: 1 }),
    );
    await useProfilesStore.persist.rehydrate();
    expect(useProfilesStore.getState().profiles).toEqual([]);
    expect(localStorage.getItem('pal:v1:profiles')).toBeNull();
    const key = Object.keys(localStorage).find((k) => k.startsWith('pal:corrupt:'));
    expect(key).toBeDefined();
    expect(useNoticeStore.getState().notices.length).toBe(1);
  });

  it('rehydrates valid saved data', async () => {
    const profile = {
      id: 'x',
      name: 'Zed',
      avatar: '🐼',
      colour: '#3b82f6',
      ageGroup: 'adult',
      createdAt: 1,
    };
    localStorage.setItem(
      'pal:v1:profiles',
      JSON.stringify({ state: { profiles: [profile] }, version: 1 }),
    );
    await useProfilesStore.persist.rehydrate();
    expect(useProfilesStore.getState().profiles).toEqual([profile]);
  });

  it('upgrades a version 1 history save: the mixed Memory best goes, everything else stays', async () => {
    const record = {
      id: 'r1',
      gameId: 'memory-match',
      finishedAt: 1,
      metricLabel: 'Moves',
      lowerIsBetter: true,
      participants: [{ profileId: 'x', name: 'Zed', score: 3, won: false, metric: 12 }],
    };
    const stats = { wins: 2, games: 5, points: 60 };
    localStorage.setItem(
      'pal:v1:history',
      JSON.stringify({
        state: {
          records: [record],
          aggregates: { x: { ...stats, bestByGame: { 'memory-match': 12, 'flag-challenge': 30 } } },
        },
        version: 1,
      }),
    );
    await useHistoryStore.persist.rehydrate();
    const h = useHistoryStore.getState();
    expect(h.records).toEqual([record]);
    expect(h.aggregates).toEqual({ x: { ...stats, bestByGame: { 'flag-challenge': 30 } } });
    expect(useNoticeStore.getState().notices).toEqual([]);
    expect(JSON.parse(localStorage.getItem('pal:v1:history')!).version).toBe(2);
  });
});
