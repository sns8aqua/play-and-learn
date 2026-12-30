import type { QuestionOption } from '@/core/questions/types';
import type { Difficulty } from '@/core/types';

export const CONTENT_SCHEMA_VERSION = 1;

export const REVIEW_STATUSES = ['draft', 'reviewed', 'needs-recheck'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface ReviewMeta {
  status: ReviewStatus;
  /** Who reviewed it (required once status is "reviewed"). */
  by: string;
  /** Review date, YYYY-MM-DD (required once status is "reviewed"). */
  on: string;
  /** Where the fact was checked (URL, book, "Open Trivia DB", ...). */
  source: string;
}

/** Fields every content item carries on top of its question fields. */
export interface ItemMeta {
  review: ReviewMeta;
  /** True for facts that can change over time; those need `recheckBy`. */
  volatile: boolean;
  /** YYYY-MM-DD; after this date the item counts as overdue. */
  recheckBy?: string;
}

export type BankKind =
  | 'flag'
  | 'guess'
  | 'mcq'
  | 'tf'
  | 'odd'
  // Phase 9 kinds
  | 'capital'
  | 'continent'
  | 'mixed'
  // Phase 11 kinds
  | 'word'
  // Phase 14 kinds
  | 'prompt';

export type Continent =
  | 'Europe'
  | 'Asia'
  | 'Africa'
  | 'North America'
  | 'South America'
  | 'Oceania';

export const CONTINENTS: readonly Continent[] = [
  'Europe',
  'Asia',
  'Africa',
  'North America',
  'South America',
  'Oceania',
];

/** Flag Challenge: one country; the question and its options are generated from it. */
export interface FlagItem extends ItemMeta {
  id: string;
  /** ISO 3166-1 alpha-2, lowercase; also the `flag-icons` file name. */
  code: string;
  name: string;
  continent: Continent;
  difficulty: Difficulty;
  fact: string;
}

/** Guess the Country: four clues (clue 1 free, 2-4 are hints) for a country in the flag bank. */
export interface GuessItem extends ItemMeta {
  id: string;
  code: string;
  difficulty: Difficulty;
  clues: [string, string, string, string];
  acceptedAnswers: string[];
}

/** Four-option multiple choice question (Trivia Battle). */
export interface McqItem extends ItemMeta {
  id: string;
  category: string;
  type: 'mcq';
  difficulty: Difficulty;
  prompt: string;
  options: QuestionOption[];
  correct: string;
  explanation: string;
  hints?: string[];
}

/** True or False statement; the two options are generated. */
export interface TfItem extends ItemMeta {
  id: string;
  category: string;
  difficulty: Difficulty;
  prompt: string;
  answer: boolean;
  explanation: string;
}

/** Odd One Out: 4-6 words or short phrases; exactly one does not belong. The question is generated. */
export interface OddItem extends ItemMeta {
  id: string;
  category: string;
  difficulty: Difficulty;
  items: string[];
  /** The item that does not belong; must be one of `items`. */
  odd: string;
  explanation: string;
}

export const ODD_MIN_ITEMS = 4;
export const ODD_MAX_ITEMS = 6;

// ---------------------------------------------------------------- Phase 9 kinds

/** Capital Cities: the capital of a country in the flag bank; the options (other capitals) are generated. */
export interface CapitalItem extends ItemMeta {
  /** `capital-<iso2>`. */
  id: string;
  /** ISO alpha-2 of a country in the flag bank (name and continent come from there). */
  code: string;
  capital: string;
  difficulty: Difficulty;
  /** Extra typed spellings (the capital itself always counts; "St."/"Saint" variants are added). */
  acceptedAnswers: string[];
  /** Read the country with "the" in the question ("the United States"). */
  withThe?: boolean;
  fact: string;
}

/** Continents Quiz answers: the six flag-bank continents plus Antarctica. */
export type WorldContinent = Continent | 'Antarctica';
export const WORLD_CONTINENTS: readonly WorldContinent[] = [...CONTINENTS, 'Antarctica'];

/** Continents Quiz: "Which continent ...?"; four continent options are generated. */
export interface ContinentItem extends ItemMeta {
  id: string;
  category: string;
  difficulty: Difficulty;
  prompt: string;
  continent: WorldContinent;
  /** Country items: ISO alpha-2 in the flag bank; shows the flag and must match its continent. */
  code?: string;
  explanation: string;
}

/** A true/false item inside a mixed bank: same fields as `TfItem`, told apart by `type`. */
export interface MixedTfItem extends TfItem {
  type: 'tf';
}

/** Mixed bank (Science Quiz): multiple choice and true/false items side by side. */
export type MixedItem = McqItem | MixedTfItem;

// ---------------------------------------------------------------- end of Phase 9 kinds

/** Word Scramble (Phase 11): one word, shown scrambled; the player types it. The question is generated. */
export interface WordItem extends ItemMeta {
  id: string;
  category: string;
  difficulty: Difficulty;
  /** The answer: one word, lower-case letters a-z. */
  word: string;
  /** Second hint (after the first letter) and the explanation. */
  clue?: string;
  /** Other real words with the same letters, also accepted when typed. */
  acceptedAnswers?: string[];
}

// ---- Phase 14: prompt banks (party words) ----

/**
 * A word or short phrase to act out or draw (Charades, Pictionary). `difficulty` follows the
 * player's age: easy words must suit a 4-6 year old (simple concrete nouns and actions).
 */
export interface PromptItem extends ItemMeta {
  id: string;
  category: string;
  difficulty: Difficulty;
  text: string;
}

export type ContentItem =
  | FlagItem
  | GuessItem
  | McqItem
  | TfItem
  | OddItem
  // Phase 9
  | CapitalItem
  | ContinentItem
  | MixedTfItem
  // Phase 11
  | WordItem
  // Phase 14
  | PromptItem;

export interface ContentFile<T extends ContentItem = ContentItem> {
  schema: number;
  bank: string;
  items: T[];
}

/** A parsed file plus the path it was read from (used in reports and error messages). */
export interface LoadedFile<T extends ContentItem = ContentItem> {
  path: string;
  file: ContentFile<T>;
}

const DIFFICULTIES: readonly string[] = ['easy', 'medium', 'hard'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNonEmpty = (v: unknown): v is string => isStr(v) && v.trim().length > 0;
const isStrArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);

function checkMeta(item: Rec, at: string, errors: string[]): void {
  const review = item.review;
  if (!isRec(review)) {
    errors.push(`${at}: missing "review" object`);
  } else {
    if (!REVIEW_STATUSES.includes(review.status as ReviewStatus)) {
      errors.push(`${at}: review.status must be one of ${REVIEW_STATUSES.join(', ')}`);
    }
    for (const key of ['by', 'on', 'source'] as const) {
      if (!isStr(review[key])) errors.push(`${at}: review.${key} must be a string`);
    }
    if (isStr(review.on) && review.on !== '' && !isValidDate(review.on)) {
      errors.push(`${at}: review.on must be YYYY-MM-DD`);
    }
    if (review.status === 'reviewed') {
      if (!isNonEmpty(review.by)) errors.push(`${at}: a reviewed item needs review.by`);
      if (!isValidDate(review.on)) errors.push(`${at}: a reviewed item needs review.on (YYYY-MM-DD)`);
    }
  }
  if (typeof item.volatile !== 'boolean') errors.push(`${at}: "volatile" must be true or false`);
  if (item.recheckBy !== undefined && !isValidDate(item.recheckBy)) {
    errors.push(`${at}: recheckBy must be YYYY-MM-DD`);
  }
  if (item.volatile === true && item.recheckBy === undefined) {
    errors.push(`${at}: a volatile item needs recheckBy`);
  }
}

function checkFields(kind: BankKind, item: Rec, at: string, errors: string[]): void {
  // Phase 9: a mixed bank checks each item as the kind its `type` names.
  if (kind === 'mixed') {
    if (item.type === 'mcq' || item.type === 'tf') return checkFields(item.type, item, at, errors);
    errors.push(`${at}: "type" must be "mcq" or "tf"`);
    return;
  }
  const need = (key: string, ok: (v: unknown) => boolean, what: string) => {
    if (!ok(item[key])) errors.push(`${at}: "${key}" must be ${what}`);
  };
  need('id', isNonEmpty, 'a non-empty string');
  need('difficulty', (v) => DIFFICULTIES.includes(v as string), 'easy, medium or hard');
  if (kind === 'flag') {
    need('code', (v) => isStr(v) && /^[a-z]{2}$/.test(v), 'a lowercase ISO alpha-2 code');
    need('name', isNonEmpty, 'a non-empty string');
    need('continent', (v) => CONTINENTS.includes(v as Continent), `one of ${CONTINENTS.join(', ')}`);
    need('fact', isNonEmpty, 'a non-empty string');
  } else if (kind === 'guess') {
    need('code', (v) => isStr(v) && /^[a-z]{2}$/.test(v), 'a lowercase ISO alpha-2 code');
    need('clues', (v) => isStrArray(v) && v.length === 4 && v.every(isNonEmpty), 'four non-empty clues');
    need('acceptedAnswers', isStrArray, 'an array of strings');
  } else if (kind === 'mcq') {
    need('category', isNonEmpty, 'a non-empty string');
    need('type', (v) => v === 'mcq', '"mcq"');
    need('prompt', isNonEmpty, 'a non-empty string');
    need(
      'options',
      (v) => Array.isArray(v) && v.every((o) => isRec(o) && isNonEmpty(o.id) && isNonEmpty(o.label)),
      'an array of {id, label}',
    );
    need('correct', isNonEmpty, 'an option id');
    need('explanation', isNonEmpty, 'a non-empty string');
    if (item.hints !== undefined) need('hints', isStrArray, 'an array of strings');
  } else if (kind === 'capital') {
    need('code', (v) => isStr(v) && /^[a-z]{2}$/.test(v), 'a lowercase ISO alpha-2 code');
    need('capital', isNonEmpty, 'a non-empty string');
    need('acceptedAnswers', (v) => isStrArray(v) && v.every(isNonEmpty), 'an array of non-empty strings');
    if (item.withThe !== undefined) need('withThe', (v) => typeof v === 'boolean', 'true or false');
    need('fact', isNonEmpty, 'a non-empty string');
  } else if (kind === 'continent') {
    need('category', isNonEmpty, 'a non-empty string');
    need('prompt', isNonEmpty, 'a non-empty string');
    need(
      'continent',
      (v) => WORLD_CONTINENTS.includes(v as WorldContinent),
      `one of ${WORLD_CONTINENTS.join(', ')}`,
    );
    if (item.code !== undefined) {
      need('code', (v) => isStr(v) && /^[a-z]{2}$/.test(v), 'a lowercase ISO alpha-2 code');
    }
    need('explanation', isNonEmpty, 'a non-empty string');
  } else if (kind === 'odd') {
    need('category', isNonEmpty, 'a non-empty string');
    need(
      'items',
      (v) =>
        isStrArray(v) &&
        v.length >= ODD_MIN_ITEMS &&
        v.length <= ODD_MAX_ITEMS &&
        v.every(isNonEmpty),
      `${ODD_MIN_ITEMS} to ${ODD_MAX_ITEMS} non-empty strings`,
    );
    need('odd', (v) => isNonEmpty(v) && isStrArray(item.items) && item.items.includes(v), 'one of the items');
    need('explanation', isNonEmpty, 'a non-empty string');
  } else if (kind === 'word') {
    need('category', isNonEmpty, 'a non-empty string');
    need('word', (v) => isStr(v) && /^[a-z]+$/.test(v), 'one word in lower-case letters a-z');
    if (item.clue !== undefined) need('clue', isNonEmpty, 'a non-empty string');
    if (item.acceptedAnswers !== undefined) need('acceptedAnswers', isStrArray, 'an array of strings');
  } else if (kind === 'prompt') {
    // Phase 14 party words; word rules (banned words, duplicates, coverage) are in partyRules.ts.
    need('category', isNonEmpty, 'a non-empty string');
    need('text', isNonEmpty, 'a non-empty string');
  } else {
    need('category', isNonEmpty, 'a non-empty string');
    need('prompt', isNonEmpty, 'a non-empty string');
    need('answer', (v) => typeof v === 'boolean', 'true or false');
    need('explanation', isNonEmpty, 'a non-empty string');
  }
}

/** Checks the shape of one parsed JSON file. Errors are prefixed with the file path. */
export function parseContentFile(
  raw: unknown,
  path: string,
  kind: BankKind,
  bank: string,
): { file: ContentFile | null; errors: string[] } {
  const errors: string[] = [];
  if (!isRec(raw)) return { file: null, errors: [`${path}: file must be a JSON object`] };
  if (raw.schema !== CONTENT_SCHEMA_VERSION) {
    errors.push(`${path}: schema must be ${CONTENT_SCHEMA_VERSION} (found ${String(raw.schema)})`);
  }
  if (raw.bank !== bank) errors.push(`${path}: bank must be "${bank}" (found ${String(raw.bank)})`);
  if (!Array.isArray(raw.items)) {
    errors.push(`${path}: "items" must be an array`);
    return { file: null, errors };
  }
  raw.items.forEach((item: unknown, i) => {
    if (!isRec(item)) {
      errors.push(`${path}: item #${i + 1} must be an object`);
      return;
    }
    const at = `${path}: ${isStr(item.id) && item.id ? `item "${item.id}"` : `item #${i + 1}`}`;
    checkFields(kind, item, at, errors);
    checkMeta(item, at, errors);
  });
  if (errors.length > 0) return { file: null, errors };
  return { file: raw as unknown as ContentFile, errors };
}
