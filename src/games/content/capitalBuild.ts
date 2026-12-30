import type { Question, QuestionOption } from '@/core/questions/types';
import { createRng } from '@/core/rng';
import type { Rng } from '@/core/types';
import type { ContentEntry } from './build';
import { pickDistractorsFrom, type Country } from './countries';
import type { CapitalItem, LoadedFile } from './schema';

/** Fixed seed: the pooled (validated) questions are built the same way every time. */
const CAPITAL_SEED = 20261230;

/** A capital joined with its country from the flag bank. `country.tier` is the capital's difficulty. */
export interface CapitalCity {
  code: string;
  capital: string;
  country: Country;
}

/** "St. Lucia" <-> "Saint Lucia": both spellings count when typed (the "." is dropped by normalising). */
export function saintVariants(name: string): string[] {
  const variants = [name];
  if (/\bSt\.?(?=\s)/.test(name)) variants.push(name.replace(/\bSt\.?(?=\s)/g, 'Saint'));
  if (/\bSaint\b/.test(name)) variants.push(name.replace(/\bSaint\b/g, 'St.'));
  return variants;
}

/** Every typed spelling accepted besides the capital itself: aliases plus their "St."/"Saint" variants. */
export function capitalAnswers(capital: string, aliases: readonly string[]): string[] {
  const all = [capital, ...aliases].flatMap(saintVariants);
  return [...new Set(all)].filter((a) => a !== capital);
}

/** Joins capital items with the flag bank's countries; an unknown country code is a content error. */
export function capitalCitiesFrom(
  files: readonly LoadedFile<CapitalItem>[],
  countries: readonly Country[],
): CapitalCity[] {
  const byCode = new Map(countries.map((c) => [c.code, c]));
  return files.flatMap(({ path, file }) =>
    file.items.map((item) => {
      const country = byCode.get(item.code);
      if (!country) {
        throw new Error(`${path}: item "${item.id}" uses unknown country code ${item.code}`);
      }
      return { code: item.code, capital: item.capital, country: { ...country, tier: item.difficulty } };
    }),
  );
}

/**
 * The answer plus three other capitals, with the Flag Challenge rules: easy picks capitals from
 * other continents, medium two from the same continent, hard three from the same continent.
 */
export function capitalOptions(
  cities: readonly CapitalCity[],
  city: CapitalCity,
  rng: Rng,
): QuestionOption[] {
  const byCode = new Map(cities.map((c) => [c.code, c.capital]));
  const distractors = pickDistractorsFrom(
    cities.map((c) => c.country),
    city.country,
    rng,
  );
  return rng
    .shuffle([city.country, ...distractors])
    .map((c) => ({ id: c.code, label: byCode.get(c.code)! }));
}

export function capitalEntries(
  bank: string,
  files: readonly LoadedFile<CapitalItem>[],
  countries: readonly Country[],
): ContentEntry[] {
  const cities = capitalCitiesFrom(files, countries);
  const rng = createRng(CAPITAL_SEED);
  const items = files.flatMap(({ path, file }) => file.items.map((item) => ({ path, item })));
  return items.map(({ path, item }, i) => {
    const city = cities[i]!;
    const name = `${item.withThe ? 'the ' : ''}${city.country.name}`;
    const question: Question = {
      id: item.id,
      category: 'capitals',
      type: 'mcq',
      difficulty: item.difficulty,
      prompt: `What is the capital of ${name}?`,
      options: capitalOptions(cities, city, rng),
      correct: item.code,
      explanation: `${item.capital} is the capital of ${name}, in ${city.country.continent}. ${item.fact}`,
      hints: [`It starts with "${item.capital[0]}".`],
      acceptedAnswers: capitalAnswers(item.capital, item.acceptedAnswers),
    };
    return {
      bank,
      file: path,
      question,
      review: item.review,
      volatile: item.volatile,
      ...(item.recheckBy ? { recheckBy: item.recheckBy } : {}),
    };
  });
}
