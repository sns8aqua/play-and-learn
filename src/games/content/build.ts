import { scrambleWord } from '@/core/questions/scramble';
import type { Question } from '@/core/questions/types';
import { createRng } from '@/core/rng';
import type { Difficulty } from '@/core/types';
import { buildOptionsFrom, toCountry, type Country } from './countries';
// Phase 9 builders
import { capitalEntries } from './capitalBuild';
import { continentEntries } from './continentBuild';
import { mixedEntries } from './mixedBuild';
import type {
  BankKind,
  CapitalItem,
  ContentFile,
  ContinentItem,
  ContentItem,
  FlagItem,
  GuessItem,
  ItemMeta,
  LoadedFile,
  McqItem,
  MixedItem,
  OddItem,
  PromptItem,
  ReviewMeta,
  TfItem,
  WordItem,
} from './schema';

/** Fixed seeds: the pooled (validated) questions are built the same way every time. */
const FLAG_SEED = 20240601;
const GUESS_SEED = 20240602;
const GUESS_POINTS: Record<Difficulty, number> = { easy: 20, medium: 25, hard: 30 };
const DIFFICULTY_RANK: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

/** A built question together with the review metadata of the item it came from. */
export interface ContentEntry {
  bank: string;
  /** Path of the content file the item lives in. */
  file: string;
  question: Question;
  review: ReviewMeta;
  volatile: boolean;
  recheckBy?: string;
}

export interface BankDef {
  id: string;
  kind: BankKind;
  /** 'file': keep file/item order. 'id': order by difficulty, then id (for banks split across files). */
  order: 'file' | 'id';
}

const entry = (
  bank: string,
  file: string,
  item: ItemMeta,
  question: Question,
): ContentEntry => ({
  bank,
  file,
  question,
  review: item.review,
  volatile: item.volatile,
  ...(item.recheckBy ? { recheckBy: item.recheckBy } : {}),
});

const itemsOf = <T extends ContentItem>(files: readonly LoadedFile<T>[]) =>
  files.flatMap(({ path, file }) => file.items.map((item) => ({ path, item })));

export const countriesFrom = (files: readonly LoadedFile<FlagItem>[]): Country[] =>
  itemsOf(files).map(({ item }) => toCountry(item));

export function flagEntries(
  bank: string,
  files: readonly LoadedFile<FlagItem>[],
): ContentEntry[] {
  const countries = countriesFrom(files);
  const rng = createRng(FLAG_SEED);
  return itemsOf(files).map(({ path, item }) => {
    const country = toCountry(item);
    const question: Question = {
      id: item.id,
      category: 'flags',
      type: 'picture',
      difficulty: item.difficulty,
      prompt: 'Which country does this flag belong to?',
      image: country.code,
      options: buildOptionsFrom(countries, country, rng),
      correct: country.code,
      explanation: `${country.name} (${country.continent}). ${country.fact}`,
      hints: [`It is in ${country.continent}.`, `The name starts with "${country.name[0]}".`],
    };
    return entry(bank, path, item, question);
  });
}

export function guessEntries(
  bank: string,
  files: readonly LoadedFile<GuessItem>[],
  countries: readonly Country[],
): ContentEntry[] {
  const byCode = new Map(countries.map((c) => [c.code, c]));
  const rng = createRng(GUESS_SEED);
  return itemsOf(files).map(({ path, item }) => {
    const country = byCode.get(item.code);
    if (!country) throw new Error(`${path}: item "${item.id}" uses unknown country code ${item.code}`);
    const question: Question = {
      id: item.id,
      category: 'countries',
      type: 'clue',
      difficulty: item.difficulty,
      prompt: `Which country am I? Clue 1: ${item.clues[0]}`,
      options: buildOptionsFrom(countries, country, rng),
      correct: item.code,
      explanation: `It is ${country.name} (${country.continent}). ${country.fact}`,
      points: GUESS_POINTS[item.difficulty],
      hints: item.clues.slice(1).map((c, i) => `Clue ${i + 2}: ${c}`),
      acceptedAnswers: [...item.acceptedAnswers],
    };
    return entry(bank, path, item, question);
  });
}

export function mcqEntries(bank: string, files: readonly LoadedFile<McqItem>[]): ContentEntry[] {
  return itemsOf(files).map(({ path, item }) => {
    const question: Question = {
      id: item.id,
      category: item.category,
      type: 'mcq',
      difficulty: item.difficulty,
      prompt: item.prompt,
      options: item.options.map((o) => ({ id: o.id, label: o.label })),
      correct: item.correct,
      explanation: item.explanation,
      ...(item.hints?.length ? { hints: [...item.hints] } : {}),
    };
    return entry(bank, path, item, question);
  });
}

export function tfEntries(bank: string, files: readonly LoadedFile<TfItem>[]): ContentEntry[] {
  return itemsOf(files).map(({ path, item }) => {
    const question: Question = {
      id: item.id,
      category: item.category,
      type: 'tf',
      difficulty: item.difficulty,
      prompt: item.prompt,
      options: [
        { id: 'true', label: 'True' },
        { id: 'false', label: 'False' },
      ],
      correct: item.answer ? 'true' : 'false',
      explanation: item.explanation,
    };
    return entry(bank, path, item, question);
  });
}

export const ODD_PROMPT = 'Which one does not belong?';

/** Option ids are positional (a, b, c, ...); the engine shuffles their order each time a question is asked. */
export function oddEntries(bank: string, files: readonly LoadedFile<OddItem>[]): ContentEntry[] {
  return itemsOf(files).map(({ path, item }) => {
    const options = item.items.map((label, i) => ({ id: String.fromCharCode(97 + i), label }));
    const question: Question = {
      id: item.id,
      category: item.category,
      type: 'mcq',
      difficulty: item.difficulty,
      prompt: ODD_PROMPT,
      options,
      correct: options[item.items.indexOf(item.odd)]!.id,
      explanation: item.explanation,
    };
    return entry(bank, path, item, question);
  });
}

// ---------------------------------------------------------------- Word Scramble (Phase 11)

const WORD_SEED = 20240611;
/** The single option of a word question: the answer the player types. */
export const WORD_OPTION_ID = 'word';

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * The prompt is the scrambled word (seeded here so the validated pool is stable; the engine
 * re-scrambles with the session rng each time a word is asked). Hints: first letter, then the clue.
 */
export function wordEntries(bank: string, files: readonly LoadedFile<WordItem>[]): ContentEntry[] {
  const rng = createRng(WORD_SEED);
  return itemsOf(files).map(({ path, item }) => {
    const accepted = [...(item.acceptedAnswers ?? [])];
    const question: Question = {
      id: item.id,
      category: item.category,
      type: 'mcq',
      difficulty: item.difficulty,
      prompt: scrambleWord(item.word, rng, accepted),
      options: [{ id: WORD_OPTION_ID, label: item.word }],
      correct: WORD_OPTION_ID,
      explanation: item.clue
        ? `${capitalise(item.word)}: ${item.clue}`
        : `${capitalise(item.word)} is one of the ${item.category} words.`,
      hints: [
        `The word starts with "${item.word.charAt(0).toUpperCase()}".`,
        ...(item.clue ? [`Clue: ${item.clue}`] : []),
      ],
      acceptedAnswers: accepted,
    };
    return entry(bank, path, item, question);
  });
}

// ----------------------------------------------------------------

// ---- Phase 14: prompt banks (party words) ----

/**
 * A party word as a Question, so the shared validator, stats and reports work unchanged. The two
 * options mirror the game's buttons; the games themselves read the words through partyWords.ts.
 */
export const PROMPT_OPTIONS = [
  { id: 'got-it', label: 'Got it' },
  { id: 'skip', label: 'Skip' },
] as const;

export function promptEntries(
  bank: string,
  files: readonly LoadedFile<PromptItem>[],
): ContentEntry[] {
  return itemsOf(files).map(({ path, item }) => {
    const question: Question = {
      id: item.id,
      category: item.category,
      type: 'mcq',
      difficulty: item.difficulty,
      prompt: item.text,
      options: PROMPT_OPTIONS.map((o) => ({ ...o })),
      correct: 'got-it',
      explanation: `Act it out or draw it (${item.category}).`,
    };
    return entry(bank, path, item, question);
  });
}

const naturalId = (a: ContentEntry, b: ContentEntry) =>
  DIFFICULTY_RANK[a.question.difficulty] - DIFFICULTY_RANK[b.question.difficulty] ||
  a.question.id.localeCompare(b.question.id, 'en', { numeric: true });

/** Builds the entries of one bank. `countries` is the flag bank's country list (guess clues use it). */
export function bankEntries(
  def: BankDef,
  files: readonly LoadedFile[],
  countries: readonly Country[],
): ContentEntry[] {
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
  const as = <T extends ContentItem>() => sorted as unknown as LoadedFile<T>[];
  let entries: ContentEntry[];
  switch (def.kind) {
    case 'flag':
      entries = flagEntries(def.id, as<FlagItem>());
      break;
    case 'guess':
      entries = guessEntries(def.id, as<GuessItem>(), countries);
      break;
    case 'mcq':
      entries = mcqEntries(def.id, as<McqItem>());
      break;
    case 'tf':
      entries = tfEntries(def.id, as<TfItem>());
      break;
    case 'odd':
      entries = oddEntries(def.id, as<OddItem>());
      break;
    // Phase 9 kinds
    case 'capital':
      entries = capitalEntries(def.id, as<CapitalItem>(), countries);
      break;
    case 'continent':
      entries = continentEntries(def.id, as<ContinentItem>(), countries);
      break;
    case 'mixed':
      entries = mixedEntries(def.id, as<MixedItem>());
      break;
    // Phase 11 kinds
    case 'word':
      entries = wordEntries(def.id, as<WordItem>());
      break;
    // Phase 14 kinds
    case 'prompt':
      entries = promptEntries(def.id, as<PromptItem>());
      break;
  }
  return def.order === 'id' ? entries.sort(naturalId) : entries;
}

export type { ContentFile };
