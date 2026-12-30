import { continentEntries } from './continentBuild';
import type { ContentEntry } from './build';
import { COUNTRIES } from './flag';
import { loadedFiles } from './load';
import type { ContentFile, ContinentItem } from './schema';

/** Continents Quiz content: bundled at build time into the game's lazy chunk. */
const files = loadedFiles(
  import.meta.glob<ContentFile<ContinentItem>>('../../../content/continents-quiz/*.json', {
    eager: true,
    import: 'default',
  }),
);

const rank = { easy: 0, medium: 1, hard: 2 } as const;
/** Banks split across files are ordered by difficulty, then id. */
export const CONTINENT_ENTRIES: ContentEntry[] = continentEntries(
  'continents-quiz',
  files,
  COUNTRIES,
).sort(
  (a, b) =>
    rank[a.question.difficulty] - rank[b.question.difficulty] ||
    a.question.id.localeCompare(b.question.id, 'en', { numeric: true }),
);
export const CONTINENT_QUESTIONS = CONTINENT_ENTRIES.map((e) => e.question);
