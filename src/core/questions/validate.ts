import type { Difficulty } from '../types';
import { arrangements, letterKey } from './scramble';
import { QUESTION_TYPES, type Question } from './types';

const DIFFS = ['easy', 'medium', 'hard'] as const;

export interface ValidationOptions {
  /** Minimum questions required per difficulty. */
  minPerDifficulty?: number;
  /** Every listed category must appear at least `minPerCategory` times in every difficulty. */
  categories?: readonly string[];
  minPerCategory?: number;
  /** Share of TRUE answers among the tf questions must be within 40-60% overall and per difficulty. */
  trueFalseBalance?: boolean;
  /** Questions that accept typed answers must carry at least this many hints. */
  minHints?: number;
  /** Word banks (Word Scramble): one typed word per question, shown scrambled. */
  words?: WordRules;
}

/** Rules for word banks. The single option is the answer; the prompt is a scramble of it. */
export interface WordRules {
  /** Inclusive answer length (letters) per difficulty. */
  length: Record<Difficulty, readonly [number, number]>;
  /**
   * Other real words checked for anagram collisions on top of the bank's own answers: when an
   * answer's letters also spell one of these, it must be listed in `acceptedAnswers`.
   */
  dictionary?: readonly string[];
}

/** Returns a list of human-readable problems; empty means valid. */
export function validateQuestions(
  questions: readonly Question[],
  {
    minPerDifficulty = 0,
    categories,
    minPerCategory = 1,
    trueFalseBalance = false,
    minHints = 0,
    words,
  }: ValidationOptions = {},
): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const q of questions) {
    const at = `question "${q.id}"`;
    if (!q.id) errors.push('question with missing id');
    if (ids.has(q.id)) errors.push(`${at}: duplicate id`);
    ids.add(q.id);
    if (!QUESTION_TYPES.includes(q.type)) errors.push(`${at}: unknown type "${q.type}"`);
    if (!DIFFS.includes(q.difficulty)) errors.push(`${at}: bad difficulty`);
    if (!q.prompt?.trim()) errors.push(`${at}: empty prompt`);
    if (!q.explanation?.trim()) errors.push(`${at}: empty explanation`);
    if (words) {
      if (q.options.length !== 1)
        errors.push(`${at}: a word question has exactly 1 option (the answer)`);
    } else if (q.options.length < 2) errors.push(`${at}: needs at least 2 options`);
    const optIds = q.options.map((o) => o.id);
    if (new Set(optIds).size !== optIds.length) errors.push(`${at}: duplicate option ids`);
    const labels = q.options.map((o) => o.label.trim().toLowerCase());
    if (new Set(labels).size !== labels.length) errors.push(`${at}: duplicate option labels`);
    const correct = Array.isArray(q.correct) ? q.correct : [q.correct];
    if (correct.length === 0 || correct.some((c) => !optIds.includes(c))) {
      errors.push(`${at}: correct answer not in options`);
    }
    if (minHints > 0 && (q.hints?.length ?? 0) < minHints) {
      errors.push(`${at}: needs at least ${minHints} hints`);
    }
    if (q.type === 'tf' && (optIds.length !== 2 || !optIds.includes('true'))) {
      errors.push(`${at}: true/false question must have options "true" and "false"`);
    }
    if (categories && !categories.includes(q.category)) {
      errors.push(`${at}: unexpected category "${q.category}"`);
    }
    if (q.type === 'picture' && !q.image) errors.push(`${at}: picture question without image`);
  }
  for (const d of DIFFS) {
    const n = questions.filter((q) => q.difficulty === d).length;
    if (n < minPerDifficulty) errors.push(`only ${n} ${d} questions (need ${minPerDifficulty})`);
  }
  if (categories) {
    for (const d of DIFFS) {
      for (const c of categories) {
        const n = questions.filter((q) => q.difficulty === d && q.category === c).length;
        if (n < minPerCategory)
          errors.push(`only ${n} ${d} "${c}" questions (need ${minPerCategory})`);
      }
    }
  }
  if (trueFalseBalance) {
    const check = (label: string, list: readonly Question[]) => {
      if (list.length === 0) return;
      const share = list.filter((q) => q.correct === 'true').length / list.length;
      if (share < 0.4 || share > 0.6) {
        errors.push(`${label}: ${Math.round(share * 100)}% of answers are TRUE (need 40-60%)`);
      }
    };
    // Only true/false questions count, so a bank mixing mcq and tf (Science Quiz) can use the rule.
    const tfs = questions.filter((q) => q.type === 'tf');
    check('overall', tfs);
    for (const d of DIFFS) {
      check(
        d,
        tfs.filter((q) => q.difficulty === d),
      );
    }
  }
  if (words) errors.push(...checkWords(questions, words));
  return errors;
}

const WORD = /^[a-z]+$/;

/**
 * Word bank rules: lower-case single words, length by difficulty, no duplicate answers, accepted
 * answers are other words with the same letters, every anagram collision with another known word is
 * accepted, the word can be scrambled, and the prompt is a valid scramble.
 */
function checkWords(questions: readonly Question[], rules: WordRules): string[] {
  const errors: string[] = [];
  const answerOf = (q: Question) => q.options[0]?.label ?? '';
  const known = new Map<string, Set<string>>();
  for (const w of [...questions.map(answerOf), ...(rules.dictionary ?? [])]) {
    const word = w.toLowerCase();
    known.set(letterKey(word), (known.get(letterKey(word)) ?? new Set()).add(word));
  }
  const seen = new Set<string>();
  for (const q of questions) {
    const word = answerOf(q);
    const at = `question "${q.id}"`;
    if (!WORD.test(word)) {
      errors.push(`${at}: the answer must be one word in lower-case letters a-z`);
      continue;
    }
    if (seen.has(word)) errors.push(`${at}: the word "${word}" is already in the bank`);
    seen.add(word);
    const [min, max] = rules.length[q.difficulty] ?? [0, Infinity];
    if (word.length < min || word.length > max) {
      errors.push(
        `${at}: "${word}" has ${word.length} letters (${q.difficulty} needs ${min}-${max})`,
      );
    }
    if (!q.acceptedAnswers) {
      errors.push(`${at}: a word question needs acceptedAnswers (may be empty)`);
      continue;
    }
    const accepted = q.acceptedAnswers.map((a) => a.toLowerCase());
    for (const a of accepted) {
      if (a === word || letterKey(a) !== letterKey(word)) {
        errors.push(`${at}: accepted answer "${a}" must be a different word with the same letters`);
      }
    }
    for (const other of known.get(letterKey(word)) ?? []) {
      if (other !== word && !accepted.includes(other)) {
        errors.push(
          `${at}: "${word}" can also be unscrambled to "${other}": accept it or choose another word`,
        );
      }
    }
    if (arrangements(word) <= 1 + new Set(accepted).size) {
      errors.push(`${at}: "${word}" cannot be scrambled into something that is not an answer`);
    }
    const shown = q.prompt;
    if (letterKey(shown) !== letterKey(word) || shown === word || accepted.includes(shown)) {
      errors.push(`${at}: the prompt must be a scramble of the answer`);
    }
  }
  return errors;
}
