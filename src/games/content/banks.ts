import type { ValidationOptions, WordRules } from '@/core/questions/validate';
import type { BankDef } from './build';
import { WORD_DICTIONARY } from './wordDictionary';

export const TRIVIA_CATEGORIES = [
  'Animals',
  'Science',
  'Space',
  'Nature',
  'History',
  'Sports',
  'Inventions',
  'Food',
  'World landmarks',
] as const;

export const ODD_CATEGORIES = [
  'Animals',
  'Food',
  'Nature',
  'Transport',
  'Everyday things',
  'Shapes and numbers',
] as const;

// Phase 9
export const CONTINENT_CATEGORIES = ['Countries', 'Landmarks', 'Nature'] as const;
export const SCIENCE_CATEGORIES = [
  'Space',
  'Human body',
  'Animals',
  'Plants',
  'Earth',
  'Matter and energy',
] as const;

// Word Scramble (Phase 11) ------------------------------------------------
export const WORD_CATEGORIES = ['Animals', 'Food', 'Nature', 'Home', 'School and play'] as const;

/** Age group -> difficulty -> word length: easy (ages 4-9) 3-5 letters, medium 5-7, hard 7-10. */
export const WORD_RULES: WordRules = {
  length: { easy: [3, 5], medium: [5, 7], hard: [7, 10] },
  dictionary: WORD_DICTIONARY,
};
// -------------------------------------------------------------------------

export interface BankConfig extends BankDef {
  /** Per-bank question rules, checked by the validator on top of the schema. */
  rules: ValidationOptions;
  /** Id prefix for new items of mcq/tf banks (`<prefix>-<tier>-NN`). */
  idPrefix?: string;
  /** File new items are appended to (mcq banks use one file per category instead). */
  defaultFile?: string;
}

/** Every content bank, in display order. A new quiz game adds one entry here. */
export const BANK_CONFIGS: BankConfig[] = [
  { id: 'flag-challenge', kind: 'flag', order: 'file', defaultFile: 'countries.json', rules: { minPerDifficulty: 30 } },
  {
    id: 'guess-the-country',
    kind: 'guess',
    order: 'file',
    defaultFile: 'clues.json',
    // 36 countries (12 per tier), each with 3 hints on top of the free first clue.
    rules: { minPerDifficulty: 10, minHints: 3 },
  },
  {
    id: 'trivia-battle',
    kind: 'mcq',
    order: 'id',
    idPrefix: 'trivia',
    rules: { minPerDifficulty: 30, categories: TRIVIA_CATEGORIES, minPerCategory: 4 },
  },
  {
    id: 'true-or-false',
    kind: 'tf',
    order: 'file',
    idPrefix: 'tf',
    defaultFile: 'statements.json',
    rules: { minPerDifficulty: 30, trueFalseBalance: true },
  },
  {
    id: 'odd-one-out',
    kind: 'odd',
    order: 'id',
    idPrefix: 'odd',
    rules: { minPerDifficulty: 30, categories: ODD_CATEGORIES, minPerCategory: 5 },
  },

  // ---------------------------------------------------------------- Phase 9 banks
  {
    id: 'capital-cities',
    kind: 'capital',
    order: 'file',
    defaultFile: 'capitals.json',
    // One country per item (from the flag bank); hard is answered by typing.
    rules: { minPerDifficulty: 30, minHints: 1 },
  },
  {
    id: 'continents-quiz',
    kind: 'continent',
    order: 'id',
    idPrefix: 'continents',
    rules: { minPerDifficulty: 30, categories: CONTINENT_CATEGORIES, minPerCategory: 8 },
  },
  {
    id: 'science-quiz',
    kind: 'mixed',
    order: 'id',
    idPrefix: 'science',
    // Multiple choice and true/false together; the TRUE share is checked over the tf items only.
    rules: {
      minPerDifficulty: 30,
      categories: SCIENCE_CATEGORIES,
      minPerCategory: 4,
      trueFalseBalance: true,
    },
  },
  // ---------------------------------------------------------------- end of Phase 9 banks
  // Word Scramble (Phase 11)
  {
    id: 'word-scramble',
    kind: 'word',
    order: 'id',
    idPrefix: 'word',
    rules: {
      minPerDifficulty: 30,
      categories: WORD_CATEGORIES,
      minPerCategory: 6,
      words: WORD_RULES,
    },
  },
];

export const bankConfig = (id: string): BankConfig | undefined =>
  BANK_CONFIGS.find((b) => b.id === id);
