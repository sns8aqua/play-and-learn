import type { ValidationOptions } from '@/core/questions/validate';
import type { BankDef } from './build';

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

// ---- Phase 14: party words (Charades and Pictionary share one bank) ----
export const PARTY_CATEGORIES = [
  'Animals',
  'Actions',
  'Movies for kids',
  'Jobs',
  'Everyday things',
] as const;
/** Easy words are for ages 4-6: simple concrete nouns and actions only (no film titles). */
export const PARTY_EASY_CATEGORIES: readonly string[] = ['Animals', 'Actions', 'Jobs', 'Everyday things'];
/** Per-game category filter over the shared bank. Actions are for acting, not drawing. */
export const PARTY_GAME_CATEGORIES: Record<'charades' | 'pictionary', readonly string[]> = {
  charades: PARTY_CATEGORIES,
  pictionary: ['Animals', 'Movies for kids', 'Jobs', 'Everyday things'],
};
/** Each game needs at least this many words per difficulty after its category filter. */
export const PARTY_MIN_PER_GAME_DIFFICULTY = 20;
// ---- end Phase 14 ----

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
  // Phase 14: party words for Charades and Pictionary (kind `prompt`, rules in partyRules.ts).
  { id: 'party-words', kind: 'prompt', order: 'id', idPrefix: 'party', rules: { minPerDifficulty: 30 } },
];

export const bankConfig = (id: string): BankConfig | undefined =>
  BANK_CONFIGS.find((b) => b.id === id);
