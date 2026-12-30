import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Difficulty, GameSettings, Player } from '@/core/types';
import { mathSprintModule } from '.';
import { withTestRoundSeconds } from './testRound';
import {
  createInitialState,
  generateProblem,
  MAX_ANSWER,
  parseAnswer,
  reducer,
  ROUND_SECONDS,
  roundSecondsFor,
  selectCurrentPlayerId,
  selectResult,
  YOUNG_ROUND_SECONDS,
  type MathState,
} from './engine';

const player = (id: string, extra: Partial<Player> = {}): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: 'adult',
  score: 0,
  ...extra,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const TIERS: Difficulty[] = ['easy', 'medium', 'hard'];

/** Evaluates the shown text independently of the generator (× ÷ before + −, brackets first). */
function evaluate(text: string): number {
  const tokens = text
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .match(/\d+|[-+*/()]/g)!;
  let i = 0;
  const factor = (): number => {
    const t = tokens[i++]!;
    if (t === '(') {
      const v = sum();
      i++;
      return v;
    }
    return Number(t);
  };
  const product = (): number => {
    let v = factor();
    while (tokens[i] === '*' || tokens[i] === '/') {
      const op = tokens[i++];
      const r = factor();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') {
      const op = tokens[i++];
      const r = product();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  return sum();
}

describe('generateProblem', () => {
  it('always gives whole, non-negative answers within the tier range that match the text', () => {
    for (const tier of TIERS) {
      const rng = createRng(TIERS.indexOf(tier) + 1);
      for (let n = 0; n < 3000; n++) {
        const p = generateProblem(tier, rng);
        expect(Number.isInteger(p.answer), p.text).toBe(true);
        expect(p.answer, p.text).toBeGreaterThanOrEqual(0);
        expect(p.answer, p.text).toBeLessThanOrEqual(MAX_ANSWER[tier]);
        expect(evaluate(p.text), p.text).toBe(p.answer);
        expect(p.spoken.length).toBeGreaterThan(5);
      }
    }
  });

  it('covers the operations of each tier', () => {
    const ops = (tier: Difficulty) => {
      const rng = createRng(9);
      const seen = new Set<string>();
      for (let n = 0; n < 500; n++) {
        const t = generateProblem(tier, rng).text;
        for (const op of ['+', '−', '×', '÷', '(']) if (t.includes(op)) seen.add(op);
      }
      return [...seen].sort();
    };
    expect(ops('easy')).toEqual(['+', '−'].sort());
    expect(ops('medium')).toEqual(['×', '÷'].sort());
    expect(ops('hard')).toEqual(['(', '+', '−', '×', '÷'].sort());
  });

  it('is deterministic per seed', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      return TIERS.flatMap((t) => [1, 2, 3].map(() => generateProblem(t, rng).text));
    };
    expect(run(5)).toEqual(run(5));
    expect(run(5)).not.toEqual(run(6));
  });
});

describe('parseAnswer', () => {
  it('accepts digits with surrounding spaces and ignores anything else', () => {
    expect(parseAnswer(' 12 ')).toBe(12);
    expect(parseAnswer('0')).toBe(0);
    for (const bad of ['', ' ', '-3', '1.5', '12a', '1 2', '12345'])
      expect(parseAnswer(bad)).toBeNull();
  });
});

describe('Math Sprint engine', () => {
  const start = (players: Player[], seed = 1) => {
    const rng = createRng(seed);
    return { rng, s: createInitialState({ players, settings, rng }) };
  };
  const answer = (s: MathState, rng: ReturnType<typeof createRng>, right: boolean) =>
    reducer(s, { type: 'answer', text: String(s.problem!.answer + (right ? 0 : 1)) }, { rng });

  it('rounds last 60 s, or 90 s for ages 4-6 and 7-9; difficulty follows age group', () => {
    expect(roundSecondsFor('4-6')).toBe(YOUNG_ROUND_SECONDS);
    expect(roundSecondsFor('7-9')).toBe(90);
    expect(roundSecondsFor('10-12')).toBe(ROUND_SECONDS);
    expect(roundSecondsFor('adult')).toBe(60);
    const { s } = start([player('kid', { ageGroup: '4-6' }), player('mum')]);
    expect(s.roundSeconds).toEqual({ kid: 90, mum: 60 });
    expect(s.difficulties).toEqual({ kid: 'easy', mum: 'hard' });
    expect(s.phase).toBe('ready');
    expect(s.problem).toBeNull();
  });

  it('only accepts answers while the round runs; start shows the first problem', () => {
    const { rng, s } = start([player('a')]);
    expect(reducer(s, { type: 'answer', text: '1' }, { rng })).toBe(s);
    expect(reducer(s, { type: 'skip' }, { rng })).toBe(s);
    expect(reducer(s, { type: 'expire' }, { rng })).toBe(s);
    const playing = reducer(s, { type: 'start' }, { rng });
    expect(playing.phase).toBe('playing');
    expect(playing.problem).not.toBeNull();
    expect(reducer(playing, { type: 'start' }, { rng })).toBe(playing);
  });

  it('counts correct answers, never penalises wrong ones, and allows skips', () => {
    const { rng, s: s0 } = start([player('a', { difficulty: 'medium' })]);
    let s = reducer(s0, { type: 'start' }, { rng });
    s = answer(s, rng, true);
    expect(s.last!.result).toBe('correct');
    s = answer(s, rng, false);
    expect(s.last!.result).toBe('wrong');
    const before = s.scores.a;
    s = reducer(s, { type: 'skip' }, { rng });
    expect(s.last!.result).toBe('skipped');
    expect(s.scores.a).toBe(before);
    expect(s.scores.a).toBe(20); // medium base points per correct answer
    expect(s.tally.a).toEqual({ correct: 1, total: 2 });
    expect(s.skipped.a).toBe(1);
    expect(reducer(s, { type: 'answer', text: 'abc' }, { rng })).toBe(s); // invalid input ignored
  });

  it('never repeats the same problem twice in a row', () => {
    const { rng, s: s0 } = start([player('a', { difficulty: 'easy' })], 3);
    let s = reducer(s0, { type: 'start' }, { rng });
    for (let n = 0; n < 300; n++) {
      const before = s.problem!.text;
      s = reducer(s, { type: 'skip' }, { rng });
      expect(s.problem!.text).not.toBe(before);
    }
  });

  it('expire ends the turn and hands over; the last expire finishes the game', () => {
    const { rng, s: s0 } = start([player('a'), player('b')]);
    let s = reducer(s0, { type: 'start' }, { rng });
    s = answer(s, rng, true);
    s = reducer(s, { type: 'expire' }, { rng });
    expect(s.phase).toBe('ready');
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(s.problem).toBeNull();
    expect(selectResult(s)).toBeNull();
    s = reducer(reducer(s, { type: 'start' }, { rng }), { type: 'expire' }, { rng });
    expect(s.phase).toBe('finished');
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(reducer(s, { type: 'start' }, { rng })).toBe(s);
    const r = selectResult(s)!;
    expect(r.winnerIds).toEqual(['a']);
    expect(r.metricLabel).toBe('Correct answers');
    expect(r.metrics).toEqual({ a: 1, b: 0 });
    expect(r.lowerIsBetter).toBe(false);
    expect(r.variant).toBeUndefined();
    expect(r.correct).toEqual({ a: { correct: 1, total: 1 }, b: { correct: 0, total: 0 } });
  });

  it('ties share the win; solo play has no winner', () => {
    const { rng, s: s0 } = start([player('a'), player('b')]);
    let s = reducer(reducer(s0, { type: 'start' }, { rng }), { type: 'expire' }, { rng });
    s = reducer(reducer(s, { type: 'start' }, { rng }), { type: 'expire' }, { rng });
    expect(selectResult(s)!.winnerIds).toEqual(['a', 'b']);
    const solo = start([player('a')]);
    const done = reducer(reducer(solo.s, { type: 'start' }, solo), { type: 'expire' }, solo);
    expect(selectResult(done)!.winnerIds).toEqual([]);
  });

  it('is deterministic per seed', () => {
    const run = () => {
      const { rng, s: s0 } = start([player('a'), player('b', { ageGroup: '7-9' })], 21);
      let s = reducer(s0, { type: 'start' }, { rng });
      const seen = [s.problem!.text];
      for (let n = 0; n < 5; n++) {
        s = answer(s, rng, n % 2 === 0);
        seen.push(s.problem!.text);
      }
      return seen;
    };
    expect(run()).toEqual(run());
  });
});

describe('e2e round hook', () => {
  it('is inert outside the e2e build: a scripted round length does not change the rounds', () => {
    window.__palRoundSeconds = 3;
    try {
      const s = mathSprintModule.createInitialState({
        players: [player('a'), player('b', { ageGroup: '4-6' })],
        settings,
        rng: createRng(1),
      });
      expect(s.roundSeconds).toEqual({ a: 60, b: 90 });
    } finally {
      delete window.__palRoundSeconds;
    }
  });

  it('when used (e2e build), sets every round and ignores invalid values', () => {
    const s = createInitialState({
      players: [player('a'), player('b')],
      settings,
      rng: createRng(1),
    });
    try {
      for (const bad of [0, -1, 2.5, 601, Number.NaN]) {
        window.__palRoundSeconds = bad;
        expect(withTestRoundSeconds(s)).toBe(s);
      }
      window.__palRoundSeconds = 3;
      expect(withTestRoundSeconds(s).roundSeconds).toEqual({ a: 3, b: 3 });
    } finally {
      delete window.__palRoundSeconds;
    }
  });
});
