import { difficultyFor } from '@/core/questions/engine';
import { BASE_POINTS } from '@/core/scoring';
import type { AgeGroup, Difficulty, GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Math Sprint: turn-based timed rounds. Each player in turn presses Start and answers as many
 * generated sums as they can before their round ends. The engine never reads a clock: the UI
 * timer dispatches `expire`. Wrong answers cost nothing and a problem may be skipped.
 */

export const ROUND_SECONDS = 60;
/** Younger players get longer rounds. */
export const YOUNG_ROUND_SECONDS = 90;
const YOUNG_AGES: readonly AgeGroup[] = ['4-6', '7-9'];

export const roundSecondsFor = (age: AgeGroup): number =>
  YOUNG_AGES.includes(age) ? YOUNG_ROUND_SECONDS : ROUND_SECONDS;

/** Largest possible answer per tier (answers are always whole numbers from 0 up). */
export const MAX_ANSWER: Record<Difficulty, number> = { easy: 20, medium: 100, hard: 200 };

/** A typed answer: digits only, at most 4 of them. Anything else is ignored. */
const ANSWER_PATTERN = /^\d{1,4}$/;
/** Re-rolls before accepting the same problem twice in a row. */
const REPEAT_TRIES = 5;

export interface Problem {
  /** Shown text, e.g. "(7 × 8) + 3". */
  text: string;
  /** Screen-reader text, e.g. "7 times 8, plus 3". */
  spoken: string;
  answer: number;
}

const between = (rng: Rng, min: number, max: number) => min + rng.int(max - min + 1);

const add = (a: number, b: number): Problem => ({
  text: `${a} + ${b}`,
  spoken: `${a} plus ${b}`,
  answer: a + b,
});
const sub = (a: number, b: number): Problem => ({
  text: `${a} − ${b}`,
  spoken: `${a} minus ${b}`,
  answer: a - b,
});
const mul = (a: number, b: number): Problem => ({
  text: `${a} × ${b}`,
  spoken: `${a} times ${b}`,
  answer: a * b,
});
/** Built from the quotient, so the answer is always whole. */
const div = (divisor: number, quotient: number): Problem => ({
  text: `${divisor * quotient} ÷ ${divisor}`,
  spoken: `${divisor * quotient} divided by ${divisor}`,
  answer: quotient,
});

type Maker = (rng: Rng) => Problem;

const MAKERS: Record<Difficulty, readonly Maker[]> = {
  // Adding and taking away within 20; never below zero.
  easy: [
    (r) => add(between(r, 1, 10), between(r, 1, 10)),
    (r) => {
      const a = between(r, 2, 20);
      return sub(a, between(r, 1, a));
    },
  ],
  // Times tables up to 10 x 10 and the matching divisions.
  medium: [
    (r) => mul(between(r, 2, 10), between(r, 1, 10)),
    (r) => div(between(r, 2, 10), between(r, 1, 10)),
  ],
  // Mixed: two-digit adding and taking away, tables up to 12, and two-step sums.
  hard: [
    (r) => add(between(r, 10, 99), between(r, 10, 99)),
    (r) => {
      const a = between(r, 20, 99);
      return sub(a, between(r, 10, a));
    },
    (r) => mul(between(r, 3, 12), between(r, 3, 12)),
    (r) => div(between(r, 3, 12), between(r, 2, 12)),
    (r) => {
      const [a, b, c] = [between(r, 2, 9), between(r, 2, 9), between(r, 1, 20)];
      return {
        text: `(${a} × ${b}) + ${c}`,
        spoken: `${a} times ${b}, plus ${c}`,
        answer: a * b + c,
      };
    },
    (r) => {
      const [a, b] = [between(r, 2, 9), between(r, 2, 9)];
      const c = between(r, 1, Math.min(20, a * b));
      return {
        text: `(${a} × ${b}) − ${c}`,
        spoken: `${a} times ${b}, minus ${c}`,
        answer: a * b - c,
      };
    },
    (r) => {
      const [a, b] = [between(r, 10, 50), between(r, 10, 50)];
      const c = between(r, 1, a + b);
      return {
        text: `${a} + ${b} − ${c}`,
        spoken: `${a} plus ${b}, minus ${c}`,
        answer: a + b - c,
      };
    },
  ],
};

/** Pure, seeded problem generator. Answers are whole numbers in 0..MAX_ANSWER[difficulty]. */
export function generateProblem(difficulty: Difficulty, rng: Rng): Problem {
  return rng.pick(MAKERS[difficulty])(rng);
}

function nextProblem(difficulty: Difficulty, rng: Rng, previous: Problem | null): Problem {
  let problem = generateProblem(difficulty, rng);
  for (let i = 0; i < REPEAT_TRIES && previous && problem.text === previous.text; i++) {
    problem = generateProblem(difficulty, rng);
  }
  return problem;
}

/** Digits only (surrounding spaces ignored); null for anything else. */
export function parseAnswer(text: string): number | null {
  const t = text.trim();
  return ANSWER_PATTERN.test(t) ? Number(t) : null;
}

export type Phase = 'ready' | 'playing' | 'finished';

export interface LastAnswer {
  problem: Problem;
  result: 'correct' | 'wrong' | 'skipped';
}

export interface MathState {
  order: string[];
  /** Index into `order` of the player whose round it is. */
  turn: number;
  /** 'ready': waiting for the player to press Start; 'playing': their timer runs. */
  phase: Phase;
  difficulties: Record<string, Difficulty>;
  roundSeconds: Record<string, number>;
  scores: Record<string, number>;
  /** Answered problems (skips are not counted). */
  tally: Record<string, { correct: number; total: number }>;
  skipped: Record<string, number>;
  problem: Problem | null;
  /** The previous problem of this round and how it went (for feedback). */
  last: LastAnswer | null;
}

export type MathAction =
  | { type: 'start' }
  | { type: 'answer'; text: string }
  | { type: 'skip' }
  /** Dispatched by the UI timer when the round's time is up. */
  | { type: 'expire' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): MathState {
  const ids = ctx.players.map((p) => p.id);
  const per = <T>(value: (p: Player) => T) =>
    Object.fromEntries(ctx.players.map((p) => [p.id, value(p)]));
  return {
    order: ids,
    turn: 0,
    phase: 'ready',
    difficulties: per((p) => difficultyFor(p, ctx.settings)),
    roundSeconds: per((p) => roundSecondsFor(p.ageGroup)),
    scores: per(() => 0),
    tally: per(() => ({ correct: 0, total: 0 })),
    skipped: per(() => 0),
    problem: null,
    last: null,
  };
}

export function reducer(state: MathState, action: MathAction, ctx: { rng: Rng }): MathState {
  const id = state.order[state.turn]!;
  const difficulty = state.difficulties[id]!;
  switch (action.type) {
    case 'start':
      if (state.phase !== 'ready') return state;
      return {
        ...state,
        phase: 'playing',
        problem: nextProblem(difficulty, ctx.rng, null),
        last: null,
      };
    case 'answer': {
      const problem = state.problem;
      if (state.phase !== 'playing' || !problem) return state;
      const given = parseAnswer(action.text);
      if (given === null) return state;
      const ok = given === problem.answer;
      const t = state.tally[id]!;
      return {
        ...state,
        scores: { ...state.scores, [id]: state.scores[id]! + (ok ? BASE_POINTS[difficulty] : 0) },
        tally: { ...state.tally, [id]: { correct: t.correct + (ok ? 1 : 0), total: t.total + 1 } },
        problem: nextProblem(difficulty, ctx.rng, problem),
        last: { problem, result: ok ? 'correct' : 'wrong' },
      };
    }
    case 'skip': {
      const problem = state.problem;
      if (state.phase !== 'playing' || !problem) return state;
      return {
        ...state,
        skipped: { ...state.skipped, [id]: state.skipped[id]! + 1 },
        problem: nextProblem(difficulty, ctx.rng, problem),
        last: { problem, result: 'skipped' },
      };
    }
    case 'expire': {
      if (state.phase !== 'playing') return state;
      const done = state.turn + 1 >= state.order.length;
      return {
        ...state,
        phase: done ? 'finished' : 'ready',
        turn: done ? state.turn : state.turn + 1,
        problem: null,
        last: null,
      };
    }
    default: {
      const unknown: never = action;
      void unknown;
      return state;
    }
  }
}

export const selectCurrentPlayerId = (s: MathState): string | null =>
  s.phase === 'finished' ? null : (s.order[s.turn] ?? null);

export const selectScores = (s: MathState): Record<string, number> => s.scores;

export function selectResult(s: MathState): GameOutcome | null {
  if (s.phase !== 'finished') return null;
  const top = Math.max(...Object.values(s.scores));
  return {
    // Solo play has nobody to beat, so there is no winner (ARCHITECTURE 9b).
    winnerIds: s.order.length === 1 ? [] : s.order.filter((id) => s.scores[id] === top),
    scores: s.scores,
    correct: s.tally,
    metricLabel: 'Correct answers',
    metrics: Object.fromEntries(s.order.map((id) => [id, s.tally[id]!.correct])),
    lowerIsBetter: false,
  };
}
