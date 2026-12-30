import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { QuizAction, QuizState } from '@/core/questions/quizGame';
import type { Difficulty, GameModule, GameSettings, Player } from '@/core/types';
import { capitalCitiesModule } from './capital-cities';
import { isTypedQuestion } from './capital-cities/engine';
import { continentsQuizModule } from './continents-quiz';
import { scienceQuizModule } from './science-quiz';

// Phase 9 quiz games: session rules shared by every game (no repeats, solo has no winner).
type Mod = GameModule<QuizState, QuizAction>;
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

/** Any valid answer for the open question (Capital Cities hard questions are typed). */
const anyAnswer = (s: QuizState): QuizAction =>
  isTypedQuestion(s.current!.question) && s.current!.question.category === 'capitals'
    ? { type: 'text', text: 'Atlantis' }
    : { type: 'answer', optionId: s.current!.question.options[0]!.id };

const GAMES: [string, Mod][] = [
  ['Capital Cities', capitalCitiesModule as Mod],
  ['Continents Quiz', continentsQuizModule as Mod],
  ['Science Quiz', scienceQuizModule as Mod],
];
const tiers: Difficulty[] = ['easy', 'medium', 'hard'];

describe.each(GAMES)('%s session', (_name, mod) => {
  it('never repeats a question within a session (2 and 4 players, mixed difficulties)', () => {
    for (const n of [2, 4]) {
      for (const seed of [1, 7, 42]) {
        const players = Array.from({ length: n }, (_, i) => player(`p${i}`, tiers[i % 3]));
        const rng = createRng(seed);
        let s = mod.createInitialState({ players, settings, rng });
        const seen: string[] = [];
        while (!s.finished) {
          const id = mod.selectCurrentPlayerId(s)!;
          const who = players.find((p) => p.id === id)!;
          expect(s.current!.question.difficulty).toBe(who.difficulty);
          seen.push(s.current!.question.id);
          s = mod.reducer(s, anyAnswer(s), { rng });
          expect(s.current!.answer).not.toBeNull();
          s = mod.reducer(s, { type: 'next' }, { rng });
        }
        expect(new Set(seen).size).toBe(seen.length);
        expect(seen).toHaveLength(s.totalQuestions);
        expect(mod.selectResult(s)!.winnerIds.length).toBeGreaterThan(0);
      }
    }
  });

  it('solo runs to the end with no winner, at every difficulty', () => {
    for (const d of tiers) {
      const rng = createRng(9);
      let s = mod.createInitialState({ players: [player('solo', d)], settings, rng });
      let turns = 0;
      while (!s.finished) {
        expect(mod.selectCurrentPlayerId(s)).toBe('solo');
        s = mod.reducer(s, anyAnswer(s), { rng });
        s = mod.reducer(s, { type: 'next' }, { rng });
        turns++;
      }
      expect(turns).toBe(s.totalQuestions);
      const result = mod.selectResult(s)!;
      expect(result.winnerIds).toEqual([]);
      expect(result.correct!.solo!.total).toBe(s.totalQuestions);
    }
  });

  it('is deterministic for the same seed', () => {
    const play = () => {
      const rng = createRng(123);
      const players = [player('a', 'easy'), player('b', 'hard')];
      let s = mod.createInitialState({ players, settings, rng });
      const ids: string[] = [];
      while (!s.finished) {
        ids.push(`${s.current!.question.id}:${s.current!.question.options.map((o) => o.id).join()}`);
        s = mod.reducer(mod.reducer(s, anyAnswer(s), { rng }), { type: 'next' }, { rng });
      }
      return ids;
    };
    expect(play()).toEqual(play());
  });
});
