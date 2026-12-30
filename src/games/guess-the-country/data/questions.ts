import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';
import { buildOptionsFrom } from '../../content/countries';
import { COUNTRIES } from '../../content/flag';
import { GUESS_QUESTIONS } from '../../content/guess';

export { GUESS_QUESTIONS };

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

/** Re-rolls the options of a pooled question using the session rng. */
export function freshenGuess(question: Question, rng: Rng): Question {
  const country = BY_CODE.get(String(question.correct));
  return country ? { ...question, options: buildOptionsFrom(COUNTRIES, country, rng) } : question;
}
