import { MAP_COUNTRIES, type MapCountry } from './data/countries';

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Countries whose name starts with the query first, then those containing it. */
export function searchCountries(query: string, list: readonly MapCountry[] = MAP_COUNTRIES) {
  const q = fold(query);
  if (!q) return [];
  const named = list.map((c) => ({ c, n: fold(c.name) }));
  return [
    ...named.filter((x) => x.n.startsWith(q)),
    ...named.filter((x) => !x.n.startsWith(q) && x.n.includes(q)),
  ].map((x) => x.c);
}
