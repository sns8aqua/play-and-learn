import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GODS, TRADITION_LABEL } from '@/learn/spirituality/content';
import type { Tradition } from '@/learn/spirituality/types';
import { BackLink, ContentImage } from './parts';

const FILTERS: { id: 'all' | Tradition; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tamil', label: 'Tamil' },
  { id: 'hindu', label: 'Hindu' },
];

export function GodsPage() {
  const [filter, setFilter] = useState<'all' | Tradition>('all');
  // "both" belongs under Tamil and under Hindu; the Tamil filter shows tamil + both, Hindu shows hindu + both.
  const shown = GODS.filter(
    (g) => filter === 'all' || g.tradition === filter || g.tradition === 'both',
  );
  return (
    <div className="flex flex-col gap-5">
      <BackLink to="/spirituality" label="Spirituality" />
      <h1 className="text-3xl font-bold sm:text-4xl text-spirit-700">Gods &amp; Goddesses</h1>
      <div role="group" aria-label="Filter by tradition" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`min-h-touch rounded-full px-4 font-bold ${
              filter === f.id ? 'bg-spirit-500 text-white' : 'bg-spirit-100 text-spirit-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((g) => (
          <li key={g.id}>
            <Link
              to={`/spirituality/gods/${g.id}`}
              className="flex h-full flex-col gap-2 rounded-card bg-surface p-3 shadow-card"
            >
              <ContentImage kind="gods" id={g.id} alt={g.visual} fallback={g.name} />
              <div className="px-1 pb-1">
                <h2 className="text-xl font-bold sm:text-2xl">{g.name}</h2>
                <p lang="ta" className="text-spirit-700">
                  {g.tamilName}
                </p>
                <p className="text-muted">{g.title}</p>
                <p className="mt-1 text-xs font-bold uppercase text-slate-500">
                  {TRADITION_LABEL[g.tradition]}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
