import { beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { GAMES } from './registry';
import { memoryMatchModule } from './memory-match';
import { snakesAndLaddersModule } from './snakes-and-ladders';
import type { SnlState } from './snakes-and-ladders/engine';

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

describe('Phase 5 registry entries', () => {
  it('Snakes and Ladders, Memory Match and Odd One Out are playable and allow solo play', () => {
    for (const id of ['snakes-and-ladders', 'memory-match', 'odd-one-out']) {
      const g = def(id);
      expect(g.status, id).toBe('playable');
      expect(g.minPlayers, id).toBe(1);
      expect(g.maxPlayers, id).toBe(4);
      expect(typeof g.load, id).toBe('function');
    }
  });
});

describe('turn guard in the session (out-of-turn actions)', () => {
  it('rejects a Snakes and Ladders roll from the wrong player', () => {
    const players = [player('a'), player('b')];
    useSessionStore
      .getState()
      .start(def('snakes-and-ladders'), snakesAndLaddersModule, players, settings, 3);
    const { session } = useSessionStore.getState();
    const current = (session!.state as SnlState).order[0]!;
    const other = session!.players.find((p) => p.id !== current)!;
    expect(useSessionStore.getState().dispatch(other.id, { type: 'roll' })).toBe(false);
    expect(useSessionStore.getState().rejection).toMatch(/turn/);
    expect((useSessionStore.getState().session!.state as SnlState).moving).toBeNull();
    expect(useSessionStore.getState().dispatch(current, { type: 'roll' })).toBe(true);
  });

  it('rejects a Memory Match size choice from the wrong player', () => {
    useSessionStore
      .getState()
      .start(def('memory-match'), memoryMatchModule, [player('a'), player('b')], settings, 4);
    const first = useSessionStore
      .getState()
      .session!.module.selectCurrentPlayerId(useSessionStore.getState().session!.state)!;
    const other = ['a', 'b'].find((id) => id !== first)!;
    expect(useSessionStore.getState().dispatch(other, { type: 'chooseSize', size: '4x3' })).toBe(
      false,
    );
  });
});

describe('solo history', () => {
  it('a solo Snakes and Ladders game records points and "fewest turns", but no win', () => {
    const solo = player('s', 'profile-s');
    useSessionStore
      .getState()
      .start(def('snakes-and-ladders'), snakesAndLaddersModule, [solo], settings, 5);
    for (let i = 0; i < 2000 && !useSessionStore.getState().session!.outcome; i++) {
      const { dispatch } = useSessionStore.getState();
      dispatch('s', { type: 'roll' });
      dispatch('s', { type: 'settle' });
    }
    const stats = useHistoryStore.getState().aggregates['profile-s']!;
    expect(stats.games).toBe(1);
    expect(stats.wins).toBe(0);
    const turns = (useSessionStore.getState().session!.state as SnlState).turns.s!;
    expect(stats.bestByGame['snakes-and-ladders']).toBe(turns);
  });

  it('a solo Memory Match game records "fewest moves" and no win', () => {
    const solo = player('s', 'profile-s');
    useSessionStore.getState().start(def('memory-match'), memoryMatchModule, [solo], settings, 6);
    const { dispatch } = useSessionStore.getState();
    dispatch('s', { type: 'chooseSize', size: '4x3' });
    for (let guard = 0; guard < 500 && !useSessionStore.getState().session!.outcome; guard++) {
      const state = useSessionStore.getState().session!.state as {
        cards: { symbol: string; matchedBy: string | null }[];
      };
      const open = state.cards.flatMap((c, i) => (c.matchedBy ? [] : [i]));
      const a = open[0]!;
      const b = open.find((i) => i !== a && state.cards[i]!.symbol === state.cards[a]!.symbol)!;
      dispatch('s', { type: 'flip', index: a });
      dispatch('s', { type: 'flip', index: b });
    }
    const stats = useHistoryStore.getState().aggregates['profile-s']!;
    expect(stats).toMatchObject({ games: 1, wins: 0 });
    expect(stats.bestByGame['memory-match:4x3']).toBe(6); // a perfect game: one move per pair
  });
});

describe('e2e dice hook', () => {
  it('is inert outside the e2e build: a scripted queue does not change the dice', () => {
    (window as unknown as { __palDice?: number[] }).__palDice = Array<number>(20).fill(6);
    const players = [player('a')];
    const make = () => {
      const rng = createRng(77);
      return {
        rng,
        state: snakesAndLaddersModule.createInitialState({ players, settings, rng }),
      };
    };
    const { rng, state } = make();
    const next = snakesAndLaddersModule.reducer(state, { type: 'roll' }, { rng }) as SnlState;
    const expected = createRng(77).int(6) + 1;
    expect(next.moving!.roll).toBe(expected);
    delete (window as unknown as { __palDice?: number[] }).__palDice;
  });
});
