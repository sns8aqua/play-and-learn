import type { Question, QuestionOption } from '@/core/questions/types';
import { createRng } from '@/core/rng';
import type { Rng } from '@/core/types';
import type { ContentEntry } from './build';
import type { Country } from './countries';
import { WORLD_CONTINENTS, type ContinentItem, type LoadedFile, type WorldContinent } from './schema';

/** Fixed seed: the pooled (validated) questions are built the same way every time. */
const CONTINENT_SEED = 20261231;
const OPTION_COUNT = 4;

/** Stable option id for a continent ("North America" -> "north-america"). */
export const continentId = (continent: WorldContinent): string =>
  continent.toLowerCase().replace(/\s+/g, '-');

const BY_ID = new Map(WORLD_CONTINENTS.map((c) => [continentId(c), c]));
export const continentById = (id: string): WorldContinent | undefined => BY_ID.get(id);

/** The answer plus three other continents, in random order. */
export function continentOptions(answer: WorldContinent, rng: Rng): QuestionOption[] {
  const others = rng.shuffle(WORLD_CONTINENTS.filter((c) => c !== answer)).slice(0, OPTION_COUNT - 1);
  return rng.shuffle([answer, ...others]).map((c) => ({ id: continentId(c), label: c }));
}

/**
 * Builds Continents Quiz questions. A country item (`code`) shows that country's flag and must
 * agree with the flag bank's continent, so the two banks can never contradict each other.
 */
export function continentEntries(
  bank: string,
  files: readonly LoadedFile<ContinentItem>[],
  countries: readonly Country[],
): ContentEntry[] {
  const byCode = new Map(countries.map((c) => [c.code, c]));
  const rng = createRng(CONTINENT_SEED);
  return files.flatMap(({ path, file }) =>
    file.items.map((item) => {
      if (item.code !== undefined) {
        const country = byCode.get(item.code);
        if (!country) throw new Error(`${path}: item "${item.id}" uses unknown country code ${item.code}`);
        if (country.continent !== item.continent) {
          throw new Error(
            `${path}: item "${item.id}" says ${item.continent} but the flag bank says ${country.continent}`,
          );
        }
      }
      const question: Question = {
        id: item.id,
        category: item.category,
        type: item.code ? 'picture' : 'mcq',
        difficulty: item.difficulty,
        prompt: item.prompt,
        ...(item.code ? { image: item.code } : {}),
        options: continentOptions(item.continent, rng),
        correct: continentId(item.continent),
        explanation: item.explanation,
      };
      return {
        bank,
        file: path,
        question,
        review: item.review,
        volatile: item.volatile,
        ...(item.recheckBy ? { recheckBy: item.recheckBy } : {}),
      };
    }),
  );
}
