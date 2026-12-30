import { describe, expect, it } from 'vitest';
import { createRng } from '../rng';
import type { GameSettings, Player } from '../types';
import { createQuizEngine, type QuizState } from './quizGame';
import type { Question } from './types';

const mk = (id: string, difficulty: Question['difficulty']): Question => ({
  id,
  category: 't',
  type: 'mcq',
  difficulty,
  prompt: id,
  options: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  correct: 'a',
  explanation: 'because',
  hints: ['h1', 'h2'],
});
const pool = [
  ...['e1', 'e2', 'e3', 'e4', 'e5', 'e6'].map((i) => mk(i, 'easy')),
  ...['h1', 'h2', 'h3', 'h4'].map((i) => mk(i, 'hard')),
];
const player = (id: string, ageGroup: Player['ageGroup'], extra: Partial<Player> = {}): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup,
  score: 0,
  ...extra,
});
const indiv: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const eng = createQuizEngine({ pool, questionsPerPlayer: 2 });
const start = (players: Player[], settings = indiv) =>
  eng.createInitialState({ players, settings, rng: createRng(1) });

function play(s: QuizState, rng = createRng(2), answerFor: (id: string) => string = () => 'a') {
  while (!s.finished) {
    const id = s.order[s.turn]!;
    s = eng.reducer(s, { type: 'answer', optionId: answerFor(id) }, { rng });
    s = eng.reducer(s, { type: 'next' }, { rng });
  }
  return s;
}

describe('quiz engine', () => {
  const ps = [player('a', '4-6'), player('b', 'adult')];
  it('uses each player difficulty (individual) and shared difficulty', () => {
    const s = start(ps);
    expect(s.difficulties).toEqual({ a: 'easy', b: 'hard' });
    expect(s.current?.question.difficulty).toBe('easy');
    expect(start(ps, { difficultyMode: 'shared', sharedDifficulty: 'hard' }).difficulties).toEqual({
      a: 'hard',
      b: 'hard',
    });
    expect(start([player('a', '4-6', { difficulty: 'hard' }), ps[1]!]).difficulties.a).toBe('hard');
  });
  it('scores correct answers by difficulty, nothing for wrong', () => {
    const rng = createRng(3);
    let s = start(ps);
    s = eng.reducer(s, { type: 'answer', optionId: 'a' }, { rng });
    expect(s.scores.a).toBe(10);
    expect(s.current?.points).toBe(10);
    s = eng.reducer(s, { type: 'next' }, { rng });
    expect(eng.selectCurrentPlayerId(s)).toBe('b');
    s = eng.reducer(s, { type: 'answer', optionId: 'b' }, { rng });
    expect(s.scores.b).toBe(0);
  });
  it('hints cost points, only before answering, up to the number available', () => {
    const rng = createRng(3);
    let s = start(ps);
    s = eng.reducer(s, { type: 'hint' }, { rng });
    s = eng.reducer(s, { type: 'hint' }, { rng });
    s = eng.reducer(s, { type: 'hint' }, { rng });
    expect(s.current?.hintsUsed).toBe(2);
    s = eng.reducer(s, { type: 'answer', optionId: 'a' }, { rng });
    expect(s.scores.a).toBe(1);
    expect(eng.reducer(s, { type: 'hint' }, { rng }).current?.hintsUsed).toBe(2);
  });
  it('ignores double answers, unknown options and next before answering', () => {
    const rng = createRng(3);
    let s = start(ps);
    expect(eng.reducer(s, { type: 'next' }, { rng })).toBe(s);
    expect(eng.reducer(s, { type: 'answer', optionId: 'zzz' }, { rng })).toBe(s);
    s = eng.reducer(s, { type: 'answer', optionId: 'a' }, { rng });
    expect(eng.reducer(s, { type: 'answer', optionId: 'a' }, { rng })).toBe(s);
  });
  it('never repeats a question within a game while the pool lasts', () => {
    const four = [player('a', '4-6'), player('b', '4-6')];
    const rng = createRng(9);
    let s = start(four);
    const seen: string[] = [s.current!.question.id];
    while (!s.finished) {
      s = eng.reducer(s, { type: 'answer', optionId: 'a' }, { rng });
      s = eng.reducer(s, { type: 'next' }, { rng });
      if (s.current) seen.push(s.current.question.id);
    }
    expect(new Set(seen).size).toBe(seen.length);
  });
  it('finishes after everyone has played; ties give multiple winners; tallies reported', () => {
    const s = play(start(ps));
    const r = eng.selectResult(s)!;
    expect(eng.selectCurrentPlayerId(s)).toBeNull();
    expect(r.correct).toEqual({ a: { correct: 2, total: 2 }, b: { correct: 2, total: 2 } });
    expect(r.scores).toEqual({ a: 20, b: 60 });
    expect(r.winnerIds).toEqual(['b']);
    const tie = play(start([player('a', '4-6'), player('b', '4-6')]));
    expect(eng.selectResult(tie)!.winnerIds.sort()).toEqual(['a', 'b']);
  });
  it('returns null result mid-game and ignores actions after the end', () => {
    expect(eng.selectResult(start(ps))).toBeNull();
    const done = play(start(ps));
    expect(eng.reducer(done, { type: 'next' }, { rng: createRng(1) })).toBe(done);
  });
  it('is deterministic for a seed', () => {
    const a = play(start(ps), createRng(5));
    const b = play(start(ps), createRng(5));
    expect(a).toEqual(b);
  });
});
