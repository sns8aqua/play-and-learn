import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';
import { buildOptionsFrom, pickDistractorsFrom } from '../../content/countries';
import { FLAG_QUESTIONS } from '../../content/flag';
import { COUNTRIES, type Country } from './countries';

export { FLAG_QUESTIONS };

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
export const countryByCode = (code: string): Country | undefined => BY_CODE.get(code);

export const pickDistractors = (country: Country, rng: Rng, count = 3): Country[] =>
  pickDistractorsFrom(COUNTRIES, country, rng, count);

export const buildOptions = (country: Country, rng: Rng): Question['options'] =>
  buildOptionsFrom(COUNTRIES, country, rng);

/** Re-rolls the options of a pooled question using the session rng. */
export function freshenQuestion(question: Question, rng: Rng): Question {
  const country = BY_CODE.get(question.image ?? '');
  return country ? { ...question, options: buildOptions(country, rng) } : question;
}
