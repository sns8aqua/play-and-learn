import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { BOARD_SIZES, SYMBOLS, pairsOf } from './data/cards';
import {
  buildDeck,
  createInitialState,
  isResolving,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type MemAction,
  type MemState,
} from './engine';

const player = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

function setup(n: number, size = '4x3', seed = 5) {
  const rng = createRng(seed);
  const players = Array.from({ length: n }, (_, i) => player(`p${i}`));
  const created = createInitialState({ players, settings, rng });
  const state = reducer(created, { type: 'chooseSize', size }, { rng });
  return { rng, state };
}
const run = (s: MemState, a: MemAction, rng = createRng(1)) => reducer(s, a, { rng });
const positionsOf = (s: MemState, symbol: string) =>
  s.cards.flatMap((c, i) => (c.symbol === symbol ? [i] : []));
/** Two card indexes that match / do not match. */
const pairAt = (s: MemState, k = 0) => {
  const open = [...new Set(s.cards.filter((c) => !c.matchedBy).map((c) => c.symbol))];
  return positionsOf(s, open[k]!) as [number, number];
};
const mismatch = (s: MemState): [number, number] => {
  const a = s.cards.findIndex((c) => !c.matchedBy);
  const b = s.cards.findIndex((c, i) => !c.matchedBy && c.symbol !== s.cards[a]!.symbol && i !== a);
  return [a, b];
};
const flipTwo = (s: MemState, [a, b]: number[]) =>
  run(run(s, { type: 'flip', index: a! }), { type: 'flip', index: b! });

describe('setup', () => {
  it('starts on the size step, owned by the first player, with no deck yet', () => {
    const rng = createRng(1);
    const s = createInitialState({ players: [player('a'), player('b')], settings, rng });
    expect(s.phase).toBe('size');
    expect(s.cards).toEqual([]);
    expect(selectCurrentPlayerId(s)).toBe('a');
    expect(run(s, { type: 'flip', index: 0 })).toBe(s); // cannot flip before a size is chosen
  });

  it('every size makes a valid deck: even, pairs only, within the art set', () => {
    for (const size of BOARD_SIZES) {
      expect(pairsOf(size)).toBeLessThanOrEqual(SYMBOLS.length);
      const deck = buildDeck(size, createRng(3));
      expect(deck).toHaveLength(size.cols * size.rows);
      const counts = new Map<string, number>();
      for (const c of deck) counts.set(c.symbol, (counts.get(c.symbol) ?? 0) + 1);
      expect([...counts.values()].every((n) => n === 2)).toBe(true);
    }
  });

  it('shuffles deterministically per seed and differently across seeds', () => {
    const size = BOARD_SIZES[3]!;
    const a = buildDeck(size, createRng(11)).map((c) => c.symbol);
    expect(buildDeck(size, createRng(11)).map((c) => c.symbol)).toEqual(a);
    expect(buildDeck(size, createRng(12)).map((c) => c.symbol)).not.toEqual(a);
  });

  it('rejects an unknown size and a second size choice', () => {
    const { state } = setup(2);
    expect(run(state, { type: 'chooseSize', size: '9x9' })).toBe(state);
    expect(run(state, { type: 'chooseSize', size: '6x5' })).toBe(state);
    const rng = createRng(1);
    const fresh = createInitialState({ players: [player('a')], settings, rng });
    expect(run(fresh, { type: 'chooseSize', size: 'nope' })).toBe(fresh);
  });
});

describe('turns', () => {
  it('a match scores, keeps the same player and clears the cards', () => {
    const { state } = setup(2);
    const [a, b] = pairAt(state);
    const s = flipTwo(state, [a, b]);
    expect(s.scores).toEqual({ p0: 1, p1: 0 });
    expect(s.cards[a]!.matchedBy).toBe('p0');
    expect(s.faceUp).toEqual([]);
    expect(selectCurrentPlayerId(s)).toBe('p0');
    expect(s.moves.p0).toBe(1);
    expect(s.last).toEqual({ playerId: 'p0', matched: true });
  });

  it('a mismatch stays visible, then resolve hides it and passes the turn', () => {
    const { state } = setup(3);
    const s = flipTwo(state, mismatch(state));
    expect(isResolving(s)).toBe(true);
    expect(s.scores.p0).toBe(0);
    expect(selectCurrentPlayerId(s)).toBe('p0'); // still p0 while the cards are shown
    const r = run(s, { type: 'resolve' });
    expect(r.faceUp).toEqual([]);
    expect(selectCurrentPlayerId(r)).toBe('p1');
  });

  it('blocks input while a mismatch is resolving and ignores resolve otherwise', () => {
    const { state } = setup(2);
    const s = flipTwo(state, mismatch(state));
    const third = s.cards.findIndex((_, i) => !s.faceUp.includes(i));
    expect(run(s, { type: 'flip', index: third })).toBe(s);
    expect(run(state, { type: 'resolve' })).toBe(state);
  });

  it('ignores the same card twice, matched cards and bad indexes', () => {
    const { state } = setup(2);
    const one = run(state, { type: 'flip', index: 0 });
    expect(run(one, { type: 'flip', index: 0 })).toBe(one);
    expect(run(state, { type: 'flip', index: -1 })).toBe(state);
    expect(run(state, { type: 'flip', index: 999 })).toBe(state);
    expect(run(state, { type: 'flip', index: 1.5 })).toBe(state);
    const matched = flipTwo(state, pairAt(state));
    const [a] = pairAt(state);
    expect(run(matched, { type: 'flip', index: a })).toBe(matched);
  });

  it('wraps turns around the table, also with one player', () => {
    for (const n of [1, 2, 4]) {
      let { state } = setup(n);
      const seen: string[] = [];
      for (let i = 0; i < n + 1; i++) {
        seen.push(selectCurrentPlayerId(state)!);
        state = run(flipTwo(state, mismatch(state)), { type: 'resolve' });
      }
      expect(seen[n]).toBe(seen[0]);
      expect(new Set(seen).size).toBe(n);
    }
  });
});

describe('end of game', () => {
  /** Plays to the end; `winners[k]` is the player index who takes pair k (turns pass via mismatches). */
  const finish = (s: MemState, winners: number[]) => {
    let state = s;
    let k = 0;
    for (let guard = 0; !state.finished; guard++) {
      if (guard > 500) throw new Error('game did not finish');
      if (selectCurrentPlayerId(state) !== `p${winners[k]}`) {
        state = run(flipTwo(state, mismatch(state)), { type: 'resolve' });
        continue;
      }
      state = flipTwo(state, pairAt(state));
      k++;
    }
    return state;
  };

  it('ends when every pair is found; most pairs wins; scores add up', () => {
    const s = finish(setup(2).state, [0, 0, 0, 0, 1, 1]);
    expect(selectScores(s)).toEqual({ p0: 4, p1: 2 });
    const r = selectResult(s)!;
    expect(r.winnerIds).toEqual(['p0']);
    expect(r.metricLabel).toBe('Moves');
    expect(r.lowerIsBetter).toBe(true);
    // Phase 13: the board size is the variant, so bests are kept per size.
    expect(r.variant).toBe('4x3');
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(run(s, { type: 'flip', index: 0 })).toBe(s);
  });

  it('a tie shares the win', () => {
    const s = finish(setup(2).state, [0, 0, 0, 1, 1, 1]);
    expect(selectScores(s)).toEqual({ p0: 3, p1: 3 });
    expect(selectResult(s)!.winnerIds).toEqual(['p0', 'p1']);
  });

  it('a tie at the top leaves the others out', () => {
    const s = finish(setup(4, '4x4').state, [0, 0, 0, 1, 1, 1, 2, 2]);
    expect(selectScores(s)).toEqual({ p0: 3, p1: 3, p2: 2, p3: 0 });
    expect(selectResult(s)!.winnerIds).toEqual(['p0', 'p1']);
  });

  it('solo: no winner, moves as the metric', () => {
    const { state } = setup(1);
    let s = state;
    while (!s.finished) s = flipTwo(s, pairAt(s));
    expect(s.moves.p0).toBe(6); // perfect game: one move per pair
    expect(selectResult(s)).toMatchObject({
      winnerIds: [],
      scores: { p0: 6 },
      metrics: { p0: 6 },
      lowerIsBetter: true,
    });
  });

  it('is null while playing', () => {
    expect(selectResult(setup(2).state)).toBeNull();
  });
});
