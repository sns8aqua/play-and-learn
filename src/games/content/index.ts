import type { Question } from '@/core/questions/types';
import type { ValidationOptions } from '@/core/questions/validate';
import { bankConfig } from './banks';
import { FLAG_QUESTIONS } from './flag';
import { GUESS_QUESTIONS } from './guess';
import { ODD_QUESTIONS } from './oddOneOut';
import { PARTY_QUESTIONS } from './partyWords';
import { TRIVIA_QUESTIONS } from './trivia';
import { TF_QUESTIONS } from './trueFalse';
// Phase 9 banks
import { CAPITAL_QUESTIONS } from './capitalCities';
import { CONTINENT_QUESTIONS } from './continentsQuiz';
import { SCIENCE_QUESTIONS } from './scienceQuiz';
  // Phase 11 banks
import { WORD_QUESTIONS } from './wordScramble';

export interface QuestionBank {
  gameId: string;
  questions: Question[];
  rules: ValidationOptions;
}

const rulesOf = (id: string): ValidationOptions => bankConfig(id)?.rules ?? {};

/** Every shipped question bank. The validator script and its Vitest wrapper iterate this list. */
export const QUESTION_BANKS: QuestionBank[] = [
  { gameId: 'flag-challenge', rules: rulesOf('flag-challenge'), questions: FLAG_QUESTIONS },
  { gameId: 'guess-the-country', rules: rulesOf('guess-the-country'), questions: GUESS_QUESTIONS },
  { gameId: 'trivia-battle', rules: rulesOf('trivia-battle'), questions: TRIVIA_QUESTIONS },
  { gameId: 'true-or-false', rules: rulesOf('true-or-false'), questions: TF_QUESTIONS },
  { gameId: 'odd-one-out', rules: rulesOf('odd-one-out'), questions: ODD_QUESTIONS },
  // Phase 9 banks
  { gameId: 'capital-cities', rules: rulesOf('capital-cities'), questions: CAPITAL_QUESTIONS },
  { gameId: 'continents-quiz', rules: rulesOf('continents-quiz'), questions: CONTINENT_QUESTIONS },
  { gameId: 'science-quiz', rules: rulesOf('science-quiz'), questions: SCIENCE_QUESTIONS },
  // Phase 11
  { gameId: 'word-scramble', rules: rulesOf('word-scramble'), questions: WORD_QUESTIONS },
  // Phase 14: party words (Charades and Pictionary); word rules are checked in partyRules.ts.
  { gameId: 'party-words', rules: rulesOf('party-words'), questions: PARTY_QUESTIONS },
];
