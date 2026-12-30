import { HINT_PENALTY, scoreAnswer } from '../scoring';
import type { Difficulty, GameSettings, Player, Rng } from '../types';
import { AGE_DIFFICULTY, type Question } from './types';

/** Difficulty for a player: manual override > shared setting > age group default. */
export function difficultyFor(player: Player, settings: GameSettings): Difficulty {
  if (player.difficulty) return player.difficulty;
  if (settings.difficultyMode === 'shared') return settings.sharedDifficulty;
  return AGE_DIFFICULTY[player.ageGroup];
}

export function isCorrect(question: Question, answer: string | string[]): boolean {
  const expected = Array.isArray(question.correct) ? question.correct : [question.correct];
  const given = Array.isArray(answer) ? answer : [answer];
  return (
    expected.length === given.length &&
    [...expected].sort().every((id, i) => id === [...given].sort()[i])
  );
}

/** Points for an answer: 0 when wrong, otherwise (question override or difficulty base) minus hints, min 1. */
export function pointsFor(question: Question, correct: boolean, hintsUsed: number): number {
  if (!correct) return 0;
  if (question.points === undefined) return scoreAnswer(question.difficulty, hintsUsed);
  return Math.max(1, question.points - HINT_PENALTY * Math.max(0, Math.floor(hintsUsed)));
}

export interface PickerState {
  /** Ids already asked in the current cycle (per pool key). */
  used: string[];
}

export interface PickResult {
  question: Question;
  picker: PickerState;
}

/**
 * Pure question picker. Picks a question of `difficulty` (falling back to the nearest available
 * difficulty if that tier is empty) that has not been used this cycle. When every question of the
 * tier has been used, that tier's history is cleared and it reshuffles.
 * State is plain data so it can live inside a game reducer state.
 */
export function pickQuestion(
  pool: readonly Question[],
  difficulty: Difficulty,
  picker: PickerState,
  rng: Rng,
  filter?: (q: Question) => boolean,
): PickResult {
  const eligible = pool.filter((q) => (filter ? filter(q) : true));
  const tier = tierWithQuestions(eligible, difficulty);
  const inTier = eligible.filter((q) => q.difficulty === tier);
  if (inTier.length === 0) throw new RangeError('question pool is empty');
  const usedSet = new Set(picker.used);
  let fresh = inTier.filter((q) => !usedSet.has(q.id));
  let used = picker.used;
  if (fresh.length === 0) {
    const tierIds = new Set(inTier.map((q) => q.id));
    used = used.filter((id) => !tierIds.has(id));
    fresh = inTier;
  }
  const question = rng.pick(fresh);
  return { question, picker: { used: [...used, question.id] } };
}

const ORDER: Difficulty[] = ['easy', 'medium', 'hard'];

function tierWithQuestions(pool: readonly Question[], wanted: Difficulty): Difficulty {
  const idx = ORDER.indexOf(wanted);
  const candidates = [...ORDER].sort(
    (a, b) => Math.abs(ORDER.indexOf(a) - idx) - Math.abs(ORDER.indexOf(b) - idx),
  );
  return candidates.find((d) => pool.some((q) => q.difficulty === d)) ?? wanted;
}

export const emptyPicker = (): PickerState => ({ used: [] });
