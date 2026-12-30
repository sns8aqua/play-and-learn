import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { AgeGroup, GameSettings, Player } from '@/core/types';
import { MAX_SEQUENCE } from './data/tiles';
import {
  createInitialState,
  reducer,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  type RecallAction,
} from './engine';

const player = (id: string, ageGroup: AgeGroup = 'adult'): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup,
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

function setup(players: Player[], seed = 1) {
  const rng = createRng(seed);
  let state = createInitialState({ players, settings, rng });
  const act = (a: RecallAction) => (state = reducer(state, a, { rng }));
  return { rng, act, get: () => state };
}

type Game = ReturnType<typeof setup>;

/** Begins the turn if needed, then repeats correctly until the sequence reaches `length`. */
function reachLength(g: Game, length: number) {
  if (g.get().phase === 'ready') g.act({ type: 'begin' });
  while (g.get().best[g.get().order[g.get().turn]!]! < length) {
    g.act({ type: 'watched' });
    for (const tile of g.get().sequence) g.act({ type: 'press', tile });
  }
}

/** Makes a mistake on the current sequence. */
function miss(g: Game) {
  if (g.get().phase === 'watch') g.act({ type: 'watched' });
  const s = g.get();
  const tiles = s.configs[s.order[s.turn]!]!.tiles;
  g.act({ type: 'press', tile: (s.sequence[s.input]! + 1) % tiles });
}

describe('Pattern Recall engine', () => {
  it('sets tiles and start length per player from the age group', () => {
    const g = setup([player('kid', '4-6'), player('mid', '7-9'), player('ten', '10-12')]);
    expect(g.get().configs).toEqual({
      kid: { tiles: 4, start: 1 },
      mid: { tiles: 4, start: 1 },
      ten: { tiles: 6, start: 2 },
    });
    expect(g.get().phase).toBe('ready');
    g.act({ type: 'begin' });
    expect(g.get().sequence).toHaveLength(1);
    for (const t of g.get().sequence) expect(t).toBeLessThan(4);
  });

  it('starts at 2 for older players and grows by one tile per correct repeat', () => {
    const g = setup([player('a', 'adult')]);
    g.act({ type: 'begin' });
    expect(g.get()).toMatchObject({ phase: 'watch', input: 0, round: 1 });
    const first = g.get().sequence;
    expect(first).toHaveLength(2);
    // Presses during playback are ignored.
    expect(reducer(g.get(), { type: 'press', tile: first[0]! }, { rng: g.rng })).toBe(g.get());
    g.act({ type: 'watched' });
    g.act({ type: 'press', tile: first[0]! });
    expect(g.get().input).toBe(1);
    g.act({ type: 'press', tile: first[1]! });
    const s = g.get();
    expect(s.phase).toBe('watch');
    expect(s.round).toBe(2);
    expect(s.sequence).toHaveLength(3);
    expect(s.sequence.slice(0, 2)).toEqual(first); // the old sequence plus one new tile
    expect(s.best.a).toBe(2);
    expect(s.last).toEqual({ playerId: 'a', kind: 'round', length: 2 });
    for (const tile of s.sequence) expect(tile).toBeLessThan(6);
  });

  it('a wrong tile ends the turn; the longest repeat counts', () => {
    const g = setup([player('a'), player('b')]);
    reachLength(g, 4);
    miss(g);
    const s = g.get();
    expect(s.last).toEqual({ playerId: 'a', kind: 'wrong', length: 4 });
    expect(s).toMatchObject({ phase: 'ready', turn: 1, sequence: [], input: 0 });
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(selectScores(s)).toEqual({ a: 4, b: 0 });
  });

  it('ignores invalid tiles and actions in the wrong phase', () => {
    const g = setup([player('kid', '4-6')]);
    const s0 = g.get();
    expect(reducer(s0, { type: 'watched' }, { rng: g.rng })).toBe(s0);
    expect(reducer(s0, { type: 'press', tile: 0 }, { rng: g.rng })).toBe(s0);
    g.act({ type: 'begin' });
    expect(reducer(g.get(), { type: 'begin' }, { rng: g.rng })).toBe(g.get());
    g.act({ type: 'watched' });
    const s1 = g.get();
    for (const tile of [-1, 4, 5, 1.5, Number.NaN]) {
      expect(reducer(s1, { type: 'press', tile }, { rng: g.rng })).toBe(s1); // 4 tiles only
    }
  });

  it('longest sequence wins over several players', () => {
    const g = setup([player('a'), player('b'), player('c')], 5);
    reachLength(g, 3);
    miss(g);
    reachLength(g, 5);
    miss(g);
    reachLength(g, 2);
    miss(g);
    const r = selectResult(g.get())!;
    expect(r).toEqual({
      winnerIds: ['b'],
      scores: { a: 3, b: 5, c: 2 },
      metricLabel: 'Longest sequence',
      metrics: { a: 3, b: 5, c: 2 },
    });
    expect(r.lowerIsBetter).toBeUndefined(); // higher is better
    expect(r.variant).toBeUndefined();
    expect(selectCurrentPlayerId(g.get())).toBeNull();
    expect(reducer(g.get(), { type: 'begin' }, { rng: g.rng })).toBe(g.get());
  });

  it('equal longest sequences share the win; nobody repeating anything is a draw', () => {
    const tie = setup([player('a'), player('b')]);
    reachLength(tie, 3);
    miss(tie);
    reachLength(tie, 3);
    miss(tie);
    expect(selectResult(tie.get())!.winnerIds).toEqual(['a', 'b']);

    const none = setup([player('a'), player('b')]);
    none.act({ type: 'begin' });
    miss(none);
    none.act({ type: 'begin' });
    miss(none);
    expect(selectResult(none.get())).toMatchObject({ winnerIds: [], metrics: { a: 0, b: 0 } });
  });

  it('solo play ends with no winner but keeps the metric', () => {
    const g = setup([player('a', '7-9')]);
    reachLength(g, 2);
    miss(g);
    expect(selectResult(g.get())).toMatchObject({ winnerIds: [], metrics: { a: 2 } });
  });

  it('a turn ends after the longest allowed sequence, so a game always finishes', () => {
    const g = setup([player('a')]);
    reachLength(g, MAX_SEQUENCE);
    expect(g.get().finished).toBe(true);
    expect(g.get().last).toEqual({ playerId: 'a', kind: 'perfect', length: MAX_SEQUENCE });
  });

  it('is deterministic per seed', () => {
    const run = (seed: number) => {
      const g = setup([player('a'), player('b', '4-6')], seed);
      reachLength(g, 6);
      miss(g);
      g.act({ type: 'begin' });
      return g.get();
    };
    expect(run(9)).toEqual(run(9));
    expect(run(9).sequence).not.toEqual(run(10).sequence);
  });

  it('needs at least one player', () => {
    expect(() => createInitialState({ players: [], settings, rng: createRng(1) })).toThrow();
  });
});
