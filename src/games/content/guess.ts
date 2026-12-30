import { guessEntries } from './build';
import { COUNTRIES } from './flag';
import { loadedFiles } from './load';
import type { ContentFile, GuessItem } from './schema';

const files = loadedFiles(
  import.meta.glob<ContentFile<GuessItem>>('../../../content/guess-the-country/*.json', {
    eager: true,
    import: 'default',
  }),
);

export const GUESS_ENTRIES = guessEntries('guess-the-country', files, COUNTRIES);
export const GUESS_QUESTIONS = GUESS_ENTRIES.map((e) => e.question);
