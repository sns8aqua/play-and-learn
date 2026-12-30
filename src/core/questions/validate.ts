import { QUESTION_TYPES, type Question } from './types';

const DIFFS = ['easy', 'medium', 'hard'] as const;

export interface ValidationOptions {
  /** Minimum questions required per difficulty. */
  minPerDifficulty?: number;
}

/** Returns a list of human-readable problems; empty means valid. */
export function validateQuestions(
  questions: readonly Question[],
  { minPerDifficulty = 0 }: ValidationOptions = {},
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
    if (q.options.length < 2) errors.push(`${at}: needs at least 2 options`);
    const optIds = q.options.map((o) => o.id);
    if (new Set(optIds).size !== optIds.length) errors.push(`${at}: duplicate option ids`);
    const labels = q.options.map((o) => o.label.trim().toLowerCase());
    if (new Set(labels).size !== labels.length) errors.push(`${at}: duplicate option labels`);
    const correct = Array.isArray(q.correct) ? q.correct : [q.correct];
    if (correct.length === 0 || correct.some((c) => !optIds.includes(c))) {
      errors.push(`${at}: correct answer not in options`);
    }
    if (q.type === 'picture' && !q.image) errors.push(`${at}: picture question without image`);
  }
  for (const d of DIFFS) {
    const n = questions.filter((q) => q.difficulty === d).length;
    if (n < minPerDifficulty) errors.push(`only ${n} ${d} questions (need ${minPerDifficulty})`);
  }
  return errors;
}
