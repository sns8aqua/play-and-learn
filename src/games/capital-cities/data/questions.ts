// Content lives in content/capital-cities/capitals.json; see docs/CONTENT.md.
import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';
import { capitalOptions } from '../../content/capitalBuild';
import { CAPITAL_CITIES, CAPITAL_QUESTIONS } from '../../content/capitalCities';

export { CAPITAL_CITIES, CAPITAL_QUESTIONS };

const BY_CODE = new Map(CAPITAL_CITIES.map((c) => [c.code, c]));

/** Re-rolls the wrong capitals of a pooled question using the session rng. */
export function freshenCapital(question: Question, rng: Rng): Question {
  const city = BY_CODE.get(String(question.correct));
  return city ? { ...question, options: capitalOptions(CAPITAL_CITIES, city, rng) } : question;
}
