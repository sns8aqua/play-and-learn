import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Question } from '@/core/questions/types';
import type { Difficulty, GameSettings, Player } from '@/core/types';
import { ANSWER_CODES, MAP_QUESTIONS } from './data/countries';
import { createMapEngine, engine, QUESTIONS_PER_PLAYER, type MapState } from './engine';

const player = (id: string, difficulty?: Difficulty): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
  difficulty,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const start = (players: Player[], seed = 1) => {
  const rng = createRng(seed);
  return { rng, s: engine.createInitialState({ players, settings, rng }) };
};
const wrongFor = (code: string) => ANSWER_CODES.find((c) => c !== code)!;
const poolOf = (d: Difficulty) =>
  new Set(MAP_QUESTIONS.filter((q) => q.difficulty === d).map((q) => q.id));

/** Plays to the end; `right` decides per turn whether the answer is correct. */
function playOut(s: MapState, rng: ReturnType<typeof createRng>, right: (i: number) => boolean) {
  const asked: { code: string; difficulty: Difficulty; player: string }[] = [];
  let i = 0;
  while (!s.finished) {
    const cur = s.current!;
    asked.push({ code: cur.code, difficulty: cur.difficulty, player: s.order[s.turn]! });
    s = engine.reducer(
      s,
      { type: 'answer', code: right(i) ? cur.code : wrongFor(cur.code) },
      { rng },
    );
    s = engine.reducer(s, { type: 'next' }, { rng });
    i++;
  }
  return { s, asked };
}

describe('Map Explorer engine', () => {
  it('starts with a question from the player difficulty pool', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const { s } = start([player('a', d)]);
      expect(s.current!.difficulty).toBe(d);
      expect(poolOf(d).has(s.current!.code)).toBe(true);
      expect(s.totalQuestions).toBe(QUESTIONS_PER_PLAYER);
    }
  });

  it('follows the age default and shared difficulty like other quiz games', () => {
    const rng = createRng(1);
    const kid = { ...player('k'), ageGroup: '4-6' as const };
    expect(engine.createInitialState({ players: [kid], settings, rng }).current!.difficulty).toBe(
      'easy',
    );
    const shared: GameSettings = { difficultyMode: 'shared', sharedDifficulty: 'hard' };
    const s = engine.createInitialState({ players: [kid], settings: shared, rng });
    expect(s.current!.difficulty).toBe('hard');
  });

  it('scores by difficulty: 10 / 20 / 30, wrong answers 0', () => {
    for (const [d, pts] of [
      ['easy', 10],
      ['medium', 20],
      ['hard', 30],
    ] as const) {
      const { s, rng } = start([player('a', d)]);
      const right = engine.reducer(s, { type: 'answer', code: s.current!.code }, { rng });
      expect(right.scores.a).toBe(pts);
      expect(right.current!.points).toBe(pts);
      const wrong = engine.reducer(s, { type: 'answer', code: wrongFor(s.current!.code) }, { rng });
      expect(wrong.scores.a).toBe(0);
      expect(wrong.tally.a).toEqual({ correct: 0, total: 1 });
    }
  });

  it('the continent hint costs 5 points and can be used once, before answering', () => {
    const { s, rng } = start([player('a', 'medium')]);
    const h1 = engine.reducer(s, { type: 'hint' }, { rng });
    expect(h1.current!.hintsUsed).toBe(1);
    expect(engine.reducer(h1, { type: 'hint' }, { rng })).toBe(h1);
    const ans = engine.reducer(h1, { type: 'answer', code: s.current!.code }, { rng });
    expect(ans.scores.a).toBe(15);
    expect(engine.reducer(ans, { type: 'hint' }, { rng })).toBe(ans);
  });

  it('ignores unknown codes, double answers and next before answering', () => {
    const { s, rng } = start([player('a')]);
    expect(engine.reducer(s, { type: 'answer', code: 'zz' }, { rng })).toBe(s);
    expect(engine.reducer(s, { type: 'answer', code: 'tw' }, { rng })).toBe(s);
    expect(engine.reducer(s, { type: 'next' }, { rng })).toBe(s);
    const once = engine.reducer(s, { type: 'answer', code: s.current!.code }, { rng });
    expect(engine.reducer(once, { type: 'answer', code: s.current!.code }, { rng })).toBe(once);
  });

  it('accepts any country on the map as a (wrong) answer, even ones never asked', () => {
    const { s, rng } = start([player('a', 'easy')]);
    const notListed = ANSWER_CODES.find((c) => !MAP_QUESTIONS.some((q) => q.id === c))!;
    const next = engine.reducer(s, { type: 'answer', code: notListed }, { rng });
    expect(next.current!.answer).toBe(notListed);
    expect(next.scores.a).toBe(0);
  });

  it('never repeats a country within a session (4 players, mixed difficulties)', () => {
    const tiers: Difficulty[] = ['easy', 'medium', 'hard', 'easy'];
    const { s, rng } = start(
      tiers.map((d, i) => player(`p${i}`, d)),
      7,
    );
    const { asked } = playOut(s, rng, () => true);
    const codes = asked.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toHaveLength(4 * QUESTIONS_PER_PLAYER);
    for (const a of asked) {
      const want = tiers[Number(a.player.slice(1))]!;
      expect(a.difficulty).toBe(want);
      expect(poolOf(want).has(a.code)).toBe(true);
    }
  });

  it('rotates turns and ends after every player answered; ties share the win', () => {
    const { s, rng } = start([player('a', 'easy'), player('b', 'easy')], 3);
    expect(engine.selectCurrentPlayerId(s)).toBe('a');
    const { s: end, asked } = playOut(s, rng, () => true);
    expect(asked.map((a) => a.player)).toEqual(['a', 'b', 'a', 'b', 'a', 'b', 'a', 'b', 'a', 'b']);
    expect(engine.selectCurrentPlayerId(end)).toBeNull();
    const result = engine.selectResult(end)!;
    expect(result.winnerIds).toEqual(['a', 'b']);
    expect(result.correct).toEqual({ a: { correct: 5, total: 5 }, b: { correct: 5, total: 5 } });
    expect(engine.reducer(end, { type: 'hint' }, { rng })).toBe(end);
  });

  it('the top scorer wins', () => {
    const { s, rng } = start([player('a', 'easy'), player('b', 'easy')], 4);
    const { s: end } = playOut(s, rng, (i) => i % 2 === 0);
    expect(engine.selectResult(end)!.winnerIds).toEqual(['a']);
    expect(engine.selectScores(end)).toEqual({ a: 50, b: 0 });
  });

  it('solo play records points but no winner', () => {
    const { s, rng } = start([player('solo', 'hard')]);
    expect(engine.selectResult(s)).toBeNull();
    const { s: end } = playOut(s, rng, () => true);
    const result = engine.selectResult(end)!;
    expect(result.winnerIds).toEqual([]);
    expect(result.scores.solo).toBe(150);
  });

  it('is deterministic for a seed', () => {
    const run = (seed: number) => {
      const { s, rng } = start([player('a', 'medium'), player('b', 'hard')], seed);
      return playOut(s, rng, (i) => i % 3 !== 0).asked.map((a) => a.code);
    };
    expect(run(42)).toEqual(run(42));
    expect(run(42)).not.toEqual(run(43));
  });

  it('reshuffles a tier only once it is exhausted', () => {
    const pool: Question[] = ['us', 'fr'].map((id) => ({
      ...MAP_QUESTIONS.find((q) => q.id === id)!,
      difficulty: 'easy',
    }));
    const small = createMapEngine({ pool, answerCodes: ANSWER_CODES, questionsPerPlayer: 4 });
    const rng = createRng(5);
    let s = small.createInitialState({ players: [player('a', 'easy')], settings, rng });
    const codes: string[] = [];
    while (!s.finished) {
      codes.push(s.current!.code);
      s = small.reducer(s, { type: 'answer', code: s.current!.code }, { rng });
      s = small.reducer(s, { type: 'next' }, { rng });
    }
    expect(new Set(codes.slice(0, 2))).toEqual(new Set(['us', 'fr']));
    expect(new Set(codes.slice(2))).toEqual(new Set(['us', 'fr']));
  });

  it('rejects an empty lineup', () => {
    expect(() => start([])).toThrow(RangeError);
  });
});
