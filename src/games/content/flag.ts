import { countriesFrom, flagEntries } from './build';
import { loadedFiles } from './load';
import type { ContentFile, FlagItem } from './schema';

/** Flag Challenge content: bundled at build time (offline, precached by the service worker). */
const files = loadedFiles(
  import.meta.glob<ContentFile<FlagItem>>(
    '../../../content/flag-challenge/*.json',
    { eager: true, import: 'default' },
  ),
);

export const FLAG_ENTRIES = flagEntries('flag-challenge', files);
export const FLAG_QUESTIONS = FLAG_ENTRIES.map((e) => e.question);
export const COUNTRIES = countriesFrom(files);
