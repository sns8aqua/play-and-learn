import { createRng } from '@/core/rng';
import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';
import { COUNTRIES, type Country } from './countries';

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
export const countryByCode = (code: string): Country | undefined => BY_CODE.get(code);

/**
 * Distractor strategy:
 * - easy:   any 3 other countries, preferring different continents so options look clearly different.
 * - medium: 2 from the same continent + 1 from elsewhere.
 * - hard:   3 from the same continent (padded from elsewhere if the continent is too small).
 * Distractors never include the answer, and never share its name.
 */
export function pickDistractors(country: Country, rng: Rng, count = 3): Country[] {
  const others = COUNTRIES.filter((c) => c.code !== country.code);
  const same = rng.shuffle(others.filter((c) => c.continent === country.continent));
  const other = rng.shuffle(others.filter((c) => c.continent !== country.continent));
  const sameWanted = country.tier === 'easy' ? 0 : country.tier === 'medium' ? 2 : count;
  const picked = [...same.slice(0, sameWanted)];
  for (const c of [...other, ...same.slice(sameWanted)]) {
    if (picked.length >= count) break;
    picked.push(c);
  }
  return picked.slice(0, count);
}

export function buildOptions(country: Country, rng: Rng): Question['options'] {
  return rng
    .shuffle([country, ...pickDistractors(country, rng)])
    .map((c) => ({ id: c.code, label: c.name }));
}

function toQuestion(country: Country, rng: Rng): Question {
  return {
    id: `flag-${country.code}`,
    category: 'flags',
    type: 'picture',
    difficulty: country.tier,
    prompt: 'Which country does this flag belong to?',
    image: country.code,
    options: buildOptions(country, rng),
    correct: country.code,
    explanation: `${country.name} (${country.continent}). ${country.fact}`,
    hints: [`It is in ${country.continent}.`, `The name starts with "${country.name[0]}".`],
  };
}

/** Full pool with a fixed seed so content validation is stable. Options are re-rolled when a question is asked. */
export const FLAG_QUESTIONS: Question[] = (() => {
  const rng = createRng(20240601);
  return COUNTRIES.map((c) => toQuestion(c, rng));
})();

/** Re-rolls the options of a pooled question using the session rng. */
export function freshenQuestion(question: Question, rng: Rng): Question {
  const country = BY_CODE.get(question.image ?? '');
  return country ? { ...question, options: buildOptions(country, rng) } : question;
}
