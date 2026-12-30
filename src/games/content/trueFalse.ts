import { tfEntries } from './build';
import { loadedFiles } from './load';
import type { ContentFile, TfItem } from './schema';

const files = loadedFiles(
  import.meta.glob<ContentFile<TfItem>>('../../../content/true-or-false/*.json', {
    eager: true,
    import: 'default',
  }),
);

export const TF_ENTRIES = tfEntries('true-or-false', files);
export const TF_QUESTIONS = TF_ENTRIES.map((e) => e.question);
