import type { Question } from './types';

/** Answer id recorded when a typed answer does not match (so no option is highlighted as chosen). */
export const TYPED_WRONG = '__typed_wrong__';

/**
 * Normalises free text for comparison: lower-case, accents and punctuation removed, a leading
 * "the" dropped, "&" read as "and", whitespace collapsed.
 */
export function normalizeAnswer(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '')
    .replace(/\s+/g, ' ');
}

/** True if `text` equals the correct option label or any accepted alias, after normalisation. */
export function matchesTypedAnswer(question: Question, text: string): boolean {
  const given = normalizeAnswer(text);
  if (!given) return false;
  const correctIds = [question.correct].flat();
  const labels = question.options.filter((o) => correctIds.includes(o.id)).map((o) => o.label);
  return [...labels, ...(question.acceptedAnswers ?? [])].some((a) => normalizeAnswer(a) === given);
}
