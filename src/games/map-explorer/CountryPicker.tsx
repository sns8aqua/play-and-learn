import { useId, useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { MAP_COUNTRIES } from './data/countries';
import { searchCountries } from './search';

/** Results shown at once; the player keeps typing to narrow down. */
const MAX_RESULTS = 8;

/**
 * Keyboard and screen-reader path (and for anyone who cannot tap tiny countries): search the
 * same countries that are on the map and pick one. Picking dispatches the same answer as a tap.
 */
export function CountryPicker({ onPick }: { onPick: (code: string) => void }) {
  const [query, setQuery] = useState('');
  const inputId = useId();
  const all = useMemo(() => searchCountries(query), [query]);
  const shown = all.slice(0, MAX_RESULTS);
  return (
    <section aria-label="Find it in a list" className="flex flex-col gap-2">
      <label htmlFor={inputId} className="flex items-center gap-2 font-bold text-slate-700">
        <Search aria-hidden size={18} /> Or type the country name
      </label>
      <input
        id={inputId}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value.slice(0, 40))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && all.length === 1) onPick(all[0]!.id);
        }}
        className="min-h-touch rounded-2xl border-2 border-slate-300 bg-surface px-4 text-lg"
        placeholder="For example: Kenya"
      />
      <p aria-live="polite" className="text-sm text-slate-600">
        {query.trim() === ''
          ? `Type to search ${MAP_COUNTRIES.length} countries.`
          : all.length === 0
            ? 'No country matches.'
            : all.length > shown.length
              ? `${all.length} matches, showing ${shown.length}. Keep typing to narrow down.`
              : `${all.length} ${all.length === 1 ? 'match' : 'matches'}.`}
      </p>
      {shown.length > 0 && (
        <ul aria-label="Matching countries" className="grid gap-2 sm:grid-cols-2">
          {shown.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onPick(c.id)}
                className="flex min-h-touch w-full items-center gap-2 rounded-2xl bg-surface px-4 text-left text-lg font-bold text-brand-700 ring-2 ring-brand-500 hover:bg-brand-50"
              >
                <MapPin aria-hidden size={18} /> {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
