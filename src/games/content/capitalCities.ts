import { capitalCitiesFrom, capitalEntries } from './capitalBuild';
import { COUNTRIES } from './flag';
import { loadedFiles } from './load';
import type { CapitalItem, ContentFile } from './schema';

/** Capital Cities content: bundled at build time into the game's lazy chunk. */
const files = loadedFiles(
  import.meta.glob<ContentFile<CapitalItem>>('../../../content/capital-cities/*.json', {
    eager: true,
    import: 'default',
  }),
);

export const CAPITAL_ENTRIES = capitalEntries('capital-cities', files, COUNTRIES);
export const CAPITAL_QUESTIONS = CAPITAL_ENTRIES.map((e) => e.question);
export const CAPITAL_CITIES = capitalCitiesFrom(files, COUNTRIES);
