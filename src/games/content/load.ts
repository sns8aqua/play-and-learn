import type { ContentFile, ContentItem, LoadedFile } from './schema';

/** Turns an eager `import.meta.glob` result into path-sorted loaded files. */
export function loadedFiles<T extends ContentItem>(
  modules: Record<string, ContentFile<T>>,
): LoadedFile<T>[] {
  return Object.entries(modules)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, file]) => ({ path, file }));
}
