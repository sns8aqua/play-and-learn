import { describe, expect, it } from 'vitest';
import { createRng } from '../rng';
import type { Difficulty, Player, Rng } from '../types';
import {
  createActingEngine,
  pickWord,
  type ActingAction,
  type ActingState,
  type ActingWord,
} from './actingGame';

const word = (id: string, difficulty: Difficulty = 'easy'): ActingWord => ({
  id,
  text: `Word ${id}`,
  category: 'Animals',
  difficulty,
});
const WORDS = [
  ...['e1', 'e2', 'e3', 'e4', 'e5', 'e6'].map((id) => word(id)),
  ...['m1', 'm2'].map((id) => word(id, 'medium')),
];
const p = (id: string, ageGroup: Player['ageGroup'] = '4-6'): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup,
  score: 0,
});
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const SECONDS = 5;
const engine = createActingEngine({ words: WORDS, seconds: SECONDS, turnsPerPlayer: 2 });

function setup(players = [p('a'), p('b'), p('c')], seed = 1) {
  const rng = createRng(seed);
  return { rng, state: engine.createInitialState({ players, settings, rng }) };
}
const run = (s: ActingState, rng: Rng, ...actions: ActingAction[]) =>
  actions.reduce((st, a) => engine.reducer(st, a, { rng }), s);
const A = {
  ready: { type: 'ready' },
  start: { type: 'start' },
  tick: { type: 'tick' },
  gotIt: { type: 'gotIt' },
  resume: { type: 'resume' },
  skip: { type: 'skip' },
  next: { type: 'next' },
} as const;
const by = (playerId: string): ActingAction => ({ type: 'guessedBy', playerId });

describe('pickWord', () => {
  it('never repeats a word until the difficulty is used up, then starts over', () => {
    const rng = createRng(3);
    let used: string[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      const r = pickWord(WORDS, 'easy', used, rng);
      seen.push(r.word.id);
      used = r.used;
    }
    expect(new Set(seen).size).toBe(6);
    const again = pickWord(WORDS, 'easy', used, rng);
    expect(again.used).toEqual([again.word.id]);
  });

  it('falls back to every word when a difficulty has none', () => {
    const r = pickWord(WORDS, 'hard', [], createRng(1));
    expect(WORDS).toContain(r.word);
    expect(() => pickWord([], 'easy', [], createRng(1))).toThrow(RangeError);
  });
});

describe('acting game engine', () => {
  it('starts on a handoff to the first actor with a word at their difficulty', () => {
    const { state } = setup([p('a', '10-12'), p('b')]);
    expect(state.phase).toBe('handoff');
    expect(state.difficulties).toEqual({ a: 'medium', b: 'easy' });
    expect(state.word?.difficulty).toBe('medium');
    expect(engine.selectCurrentPlayerId(state)).toBe('a');
    expect(state.totalTurns).toBe(4);
    expect(() =>
      engine.createInitialState({ players: [p('a')], settings, rng: createRng(1) }),
    ).toThrow();
  });

  it('a guessed word scores for the actor and the chosen guesser', () => {
    const { rng, state } = setup();
    let s = run(state, rng, A.ready, A.start, A.tick, A.gotIt);
    expect(s.phase).toBe('guesser');
    expect(run(s, rng, by('a'))).toBe(s); // the actor cannot be the guesser
    expect(run(s, rng, by('zz'))).toBe(s);
    s = run(s, rng, by('c'));
    expect(s.phase).toBe('reveal');
    expect(engine.selectScores(s)).toEqual({ a: 1, b: 0, c: 1 });
    expect(s.last).toEqual({ outcome: 'guessed', guesserId: 'c' });
  });

  it('got it by mistake can go back to acting with the clock where it was', () => {
    const { rng, state } = setup();
    const s = run(state, rng, A.ready, A.start, A.tick, A.gotIt, A.resume);
    expect(s).toMatchObject({ phase: 'acting', timeLeft: SECONDS - 1 });
    expect(run(s, rng, A.resume)).toBe(s);
  });

  it('skip and timer expiry end the turn without points', () => {
    const { rng, state } = setup();
    const skipped = run(state, rng, A.ready, A.start, A.skip);
    expect(skipped.last).toEqual({ outcome: 'skipped', guesserId: null });
    let s = run(skipped, rng, A.next, A.ready, A.start);
    for (let i = 0; i < SECONDS - 1; i++) s = run(s, rng, A.tick);
    expect(s).toMatchObject({ phase: 'acting', timeLeft: 1 });
    s = run(s, rng, A.tick);
    expect(s).toMatchObject({ phase: 'reveal', timeLeft: 0, last: { outcome: 'timeout' } });
    expect(engine.selectScores(s)).toEqual({ a: 0, b: 0, c: 0 });
    expect(run(s, rng, A.tick, A.gotIt, A.skip)).toBe(s);
  });

  it('ignores actions in the wrong phase (no ticks before the timer starts)', () => {
    const { rng, state } = setup();
    expect(run(state, rng, A.start, A.tick, A.gotIt, A.skip, A.next)).toBe(state);
    const secret = run(state, rng, A.ready);
    expect(run(secret, rng, A.tick, A.gotIt)).toBe(secret);
  });

  it('turns rotate, words never repeat in a session, and the top scorer wins', () => {
    const { rng, state } = setup([p('a'), p('b')], 5);
    let s = state;
    const actors: string[] = [];
    const words: string[] = [];
    while (s.phase !== 'finished') {
      actors.push(engine.selectCurrentPlayerId(s)!);
      words.push(s.word!.id);
      const guesser = s.order[(s.turn + 1) % 2]!;
      s = run(s, rng, A.ready, A.start, A.gotIt, by(guesser), A.next);
    }
    expect(actors).toEqual(['a', 'b', 'a', 'b']);
    expect(new Set(words).size).toBe(4);
    expect(engine.selectResult(s)).toEqual({ winnerIds: ['a', 'b'], scores: { a: 4, b: 4 } });
    expect(engine.selectCurrentPlayerId(s)).toBeNull();
  });

  it('nobody scoring is a draw with no winner', () => {
    const { rng, state } = setup([p('a'), p('b')]);
    let s = state;
    while (s.phase !== 'finished') s = run(s, rng, A.ready, A.start, A.skip, A.next);
    expect(engine.selectResult(s)).toEqual({ winnerIds: [], scores: { a: 0, b: 0 } });
  });

  it('is deterministic per seed', () => {
    const play = (seed: number) => {
      const { rng, state } = setup([p('a'), p('b'), p('c'), p('d')], seed);
      return run(state, rng, A.ready, A.start, A.skip, A.next, A.ready);
    };
    expect(play(8)).toEqual(play(8));
  });
});
