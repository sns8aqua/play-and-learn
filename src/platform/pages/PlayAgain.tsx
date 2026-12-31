import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_META } from '@/components/categories';
import { GameIcon } from '@/components/GameIcon';
import { recentlyPlayed } from '@/core/recent';
import { GAMES } from '@/games/registry';
import { useUsageStore } from '@/platform/stores/usageStore';

/** Home shortcut to the games this device played lately. Hidden until something was played. */
export function PlayAgain() {
  const days = useUsageStore((s) => s.days);
  const [now] = useState(() => Date.now());
  const ids = recentlyPlayed({ days }, now, (id) =>
    GAMES.some((g) => g.id === id && g.status === 'playable'),
  );
  const games = ids.map((id) => GAMES.find((g) => g.id === id)!);
  if (games.length === 0) return null;
  return (
    <section aria-label="Play again">
      <h2 className="mb-2 text-xl font-bold sm:text-2xl">Play again</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {games.map((g) => {
          const m = CATEGORY_META[g.category];
          return (
            <li key={g.id} className="min-w-0">
              <Link
                to={`/play/${g.id}`}
                aria-label={`Play ${g.name} again`}
                className="pal-lift flex min-h-touch items-center gap-2 rounded-2xl bg-surface p-2 pr-3 font-bold shadow-card"
              >
                <span
                  aria-hidden
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${m.soft} ${m.text}`}
                >
                  <GameIcon name={g.icon} size={22} />
                </span>
                <span className="line-clamp-2 min-w-0 leading-tight">{g.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
