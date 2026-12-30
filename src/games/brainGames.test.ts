import { beforeEach, describe, expect, it } from 'vitest';
import type { GameSettings, Player } from '@/core/types';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { GAMES } from './registry';
import { slidingPuzzleModule } from './sliding-puzzle';
import type { SlideState } from './sliding-puzzle/engine';
import { solve } from './sliding-puzzle/testSolver';

const player = (id: string, profileId?: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
  ...(profileId ? { profileId } : {}),
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const def = (id: string) => GAMES.find((g) => g.id === id)!;

beforeEach(() => {
  localStorage.clear();
  useSessionStore.setState({ session: null, rejection: null });
  useHistoryStore.setState({ records: [], aggregates: {} });
});

describe('Phase 13 registry entries', () => {
  it('Sliding Puzzle is playable and allows solo play', () => {
    const g = def('sliding-puzzle');
    expect(g).toMatchObject({ status: 'playable', category: 'brain', minPlayers: 1 });
    expect(g.maxPlayers).toBe(4);
    expect(typeof g.load).toBe('function');
  });
});

const sessionState = <S>() => useSessionStore.getState().session!.state as S;

/** Solves the current Sliding Puzzle attempt through the session store (turn guard included). */
function solveInSession(playerId: string) {
  const s = sessionState<SlideState>();
  const path = solve(s.board, s.size!.n, { weight: s.size!.n === 3 ? 1 : 3 })!;
  for (const dir of path) useSessionStore.getState().dispatch(playerId, { type: 'slide', dir });
  return path.length;
}

describe('Sliding Puzzle in the session', () => {
  it('rejects moves from the player who is not solving', () => {
    useSessionStore
      .getState()
      .start(def('sliding-puzzle'), slidingPuzzleModule, [player('a'), player('b')], settings, 4);
    const first = sessionState<SlideState>().order[0]!;
    const other = first === 'a' ? 'b' : 'a';
    const { dispatch } = useSessionStore.getState();
    expect(dispatch(other, { type: 'chooseSize', size: '3x3' })).toBe(false);
    expect(dispatch(first, { type: 'chooseSize', size: '3x3' })).toBe(true);
    expect(useSessionStore.getState().dispatch(other, { type: 'giveUp' })).toBe(false);
    expect(useSessionStore.getState().rejection).toMatch(/turn/);
  });

  it('a solo game records "fewest moves" per grid size, and no win', () => {
    const solo = player('s', 'profile-s');
    const start = (seed: number, size: string) => {
      useSessionStore
        .getState()
        .start(def('sliding-puzzle'), slidingPuzzleModule, [solo], settings, seed);
      useSessionStore.getState().dispatch('s', { type: 'chooseSize', size });
      return solveInSession('s');
    };
    const small = start(6, '3x3');
    const big = start(7, '4x4');
    const stats = useHistoryStore.getState().aggregates['profile-s']!;
    expect(stats).toMatchObject({ games: 2, wins: 0, points: 30 });
    expect(stats.bestByGame).toEqual({ 'sliding-puzzle:3x3': small, 'sliding-puzzle:4x4': big });
    expect(
      useHistoryStore
        .getState()
        .records.map((r) => r.variant)
        .sort(),
    ).toEqual(['3x3', '4x4']);
  });

  it('a give-up is recorded without a metric, so it never becomes a best', () => {
    useSessionStore
      .getState()
      .start(def('sliding-puzzle'), slidingPuzzleModule, [player('s', 'profile-s')], settings, 8);
    const { dispatch } = useSessionStore.getState();
    dispatch('s', { type: 'chooseSize', size: '3x3' });
    useSessionStore.getState().dispatch('s', { type: 'giveUp' });
    const stats = useHistoryStore.getState().aggregates['profile-s']!;
    expect(stats.games).toBe(1);
    expect(stats.bestByGame).toEqual({});
  });
});
