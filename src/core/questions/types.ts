import type { AgeGroup, Difficulty, Player } from '../types';

export type QuestionType = 'mcq' | 'tf' | 'picture' | 'clue' | 'missing' | 'matching';

export const QUESTION_TYPES: readonly QuestionType[] = [
  'mcq',
  'tf',
  'picture',
  'clue',
  'missing',
  'matching',
];

export interface QuestionOption {
  id: string;
  label: string;
}

export interface Question {
  id: string;
  category: string;
  type: QuestionType;
  difficulty: Difficulty;
  prompt: string;
  /** Picture questions: an identifier the UI resolves to an image (e.g. a flag code). */
  image?: string;
  options: QuestionOption[];
  /** Option id (or ids, for matching questions) that is correct. */
  correct: string | string[];
  explanation: string;
  /** Optional override of the difficulty base points. */
  points?: number;
  hints?: string[];
  /** Typed-answer questions: extra accepted spellings/aliases (the correct option label always counts). */
  acceptedAnswers?: string[];
}

/** Types the shared quiz UI can render today. */
export const RENDERABLE_TYPES: readonly QuestionType[] = ['mcq', 'tf', 'picture', 'clue'];

export const AGE_DIFFICULTY: Record<AgeGroup, Difficulty> = {
  '4-6': 'easy',
  '7-9': 'easy',
  '10-12': 'medium',
  '13+': 'hard',
  adult: 'hard',
};

export type { Player };
