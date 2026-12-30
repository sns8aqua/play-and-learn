import type { Rng } from '@/core/types';
import type { Question } from '@/core/questions/types';
import type { Difficulty } from '@/core/types';
import type { Continent, FlagItem } from './schema';

export interface Country {
  /** ISO 3166-1 alpha-2, lowercase; also the `flag-icons` file name. */
  code: string;
  name: string;
  continent: Continent;
  /** Tier by how recognisable the flag/country is to a typical family. */
  tier: Difficulty;
  fact: string;
}

export const toCountry = (item: FlagItem): Country => ({
  code: item.code,
  name: item.name,
  continent: item.continent,
  tier: item.difficulty,
  fact: item.fact,
});

/**
 * Distractor strategy:
 * - easy:   any 3 other countries, preferring different continents so options look clearly different.
 * - medium: 2 from the same continent + 1 from elsewhere.
 * - hard:   3 from the same continent (padded from elsewhere if the continent is too small).
 * Distractors never include the answer, and never share its name.
 */
export function pickDistractorsFrom(
  countries: readonly Country[],
  country: Country,
  rng: Rng,
  count = 3,
): Country[] {
  const others = countries.filter((c) => c.code !== country.code);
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

export function buildOptionsFrom(
  countries: readonly Country[],
  country: Country,
  rng: Rng,
): Question['options'] {
  return rng
    .shuffle([country, ...pickDistractorsFrom(countries, country, rng)])
    .map((c) => ({ id: c.code, label: c.name }));
}
