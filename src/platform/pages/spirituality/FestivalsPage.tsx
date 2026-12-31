import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FAITH_LABEL, FESTIVALS } from '@/learn/spirituality/content';
import type { Faith } from '@/learn/spirituality/types';
import { BackLink, ContentImage } from './parts';

const FILTERS: { id: 'all' | Faith; label: string }[] = [
  { id: 'all', label: 'All' },
  ...(Object.keys(FAITH_LABEL) as Faith[]).map((id) => ({ id, label: FAITH_LABEL[id] })),
];

export function FestivalsPage() {
  const [filter, setFilter] = useState<'all' | Faith>('all');
  const shown = FESTIVALS.filter((f) => filter === 'all' || f.faith === filter);
  return (
    <div className="flex flex-col gap-5">
      <BackLink to="/spirituality" label="Spirituality" />
      <h1 className="text-3xl font-bold sm:text-4xl text-spirit-700">Festivals of India</h1>
      <div role="group" aria-label="Filter by faith" className="flex flex-wrap gap-2">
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
        {shown.map((f) => (
          <li key={f.id}>
            <Link
              to={`/spirituality/festivals/${f.id}`}
              className="flex h-full flex-col gap-2 rounded-card bg-surface p-3 shadow-card"
            >
              <ContentImage kind="festivals" id={f.id} alt={f.visual} fallback={f.name} />
              <div className="px-1 pb-1">
                <h2 className="text-xl font-bold sm:text-2xl">{f.name}</h2>
                <p className="text-muted">{f.summary}</p>
                <p className="mt-1 text-sm font-bold text-spirit-700">{f.when}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
