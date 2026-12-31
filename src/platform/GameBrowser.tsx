import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { GameCard } from '@/components/GameCard';
import { EmptyState } from '@/components/EmptyState';
import { CATEGORY_META } from '@/components/categories';
import { GAME_CATEGORIES, type GameCategory, type GameDefinition } from '@/core/types';

interface Props {
  games: GameDefinition[];
  /** Show the category filter (Home only). */
  showCategoryFilter?: boolean;
}

export function GameBrowser({ games, showCategoryFilter = false }: Props) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GameCategory | 'all'>('all');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games.filter(
      (g) =>
        (category === 'all' || g.category === category) &&
        (!q || g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q)),
    );
  }, [games, query, category]);

  const available = visible.filter((g) => g.status === 'playable');
  const soon = visible.filter((g) => g.status === 'planned');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          aria-label="Search games"
          placeholder="Search games"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-touch w-full rounded-2xl border-2 border-edge-strong bg-surface px-4 text-base sm:max-w-sm"
        />
        {showCategoryFilter && (
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value as GameCategory | 'all')}
            className="min-h-touch rounded-2xl border-2 border-edge-strong bg-surface px-4 text-base"
          >
            <option value="all">All categories</option>
            {GAME_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_META[c].label}
              </option>
            ))}
          </select>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<SearchX size={36} aria-hidden />}
          title="No games found"
          message="Try a different search or category."
        />
      ) : (
        <>
          <Section
            title="Available"
            games={available}
            empty="No games are playable yet. Check back soon!"
            onPlay={(g) => navigate(`/play/${g.id}`)}
          />
          <Section title="Coming soon" games={soon} />
        </>
      )}
    </div>
  );
}

function Section({
  title,
  games,
  empty,
  onPlay,
}: {
  title: string;
  games: GameDefinition[];
  empty?: string;
  onPlay?: (game: GameDefinition) => void;
}) {
  if (games.length === 0 && !empty) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-3 text-xl font-bold sm:text-2xl">{title}</h2>
      {games.length === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {games.map((g) => (
            <GameCard key={g.id} game={g} onPlay={onPlay} />
          ))}
        </div>
      )}
    </section>
  );
}
