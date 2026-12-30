import type { Question } from '@/core/questions/types';
import type { Difficulty, Rng } from '@/core/types';

const IDS = ['a', 'b', 'c', 'd'] as const;

/** Four-option multiple choice row: [category, prompt, correct, wrong1, wrong2, wrong3, explanation]. */
export type McqRow = [
  category: string,
  prompt: string,
  correct: string,
  w1: string,
  w2: string,
  w3: string,
  explanation: string,
];

/** Statement row: [statement, isTrue, explanation]. */
export type TfRow = [statement: string, isTrue: boolean, explanation: string];

export function mcqQuestions(prefix: string, difficulty: Difficulty, rows: McqRow[]): Question[] {
  return rows.map(([category, prompt, correct, w1, w2, w3, explanation], i) => ({
    id: `${prefix}-${difficulty}-${String(i + 1).padStart(2, '0')}`,
    category,
    type: 'mcq',
    difficulty,
    prompt,
    options: [correct, w1, w2, w3].map((label, k) => ({ id: IDS[k]!, label })),
    correct: 'a',
    explanation,
  }));
}

export function tfQuestions(prefix: string, difficulty: Difficulty, rows: TfRow[]): Question[] {
  return rows.map(([statement, isTrue, explanation], i) => ({
    id: `${prefix}-${difficulty}-${String(i + 1).padStart(2, '0')}`,
    category: 'true-or-false',
    type: 'tf',
    difficulty,
    prompt: statement,
    options: [
      { id: 'true', label: 'True' },
      { id: 'false', label: 'False' },
    ],
    correct: isTrue ? 'true' : 'false',
    explanation,
  }));
}

/** Shuffles MCQ option order when a question is asked (ids stay attached to their labels). */
export function shuffleOptions(question: Question, rng: Rng): Question {
  return question.type === 'mcq'
    ? { ...question, options: rng.shuffle(question.options) }
    : question;
}
