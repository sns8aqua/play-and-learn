import type { GameDefinition } from '@/core/types';
import { CategoryChip } from './CategoryChip';
import { Button } from './Button';
import { GameIcon } from './GameIcon';
import { CATEGORY_META } from './categories';
import { Users, Clock, Play } from 'lucide-react';

interface Props {
  game: GameDefinition;
  /** Called when Play is pressed. Only rendered for playable games. */
  onPlay?: (game: GameDefinition) => void;
}

export function GameCard({ game, onPlay }: Props) {
  const m = CATEGORY_META[game.category];
  const playable = game.status === 'playable';
  const players =
    game.minPlayers === game.maxPlayers
      ? `${game.minPlayers}`
      : `${game.minPlayers}–${game.maxPlayers}`;
  // Phones: a compact row (icon, text, Play on the right) so several games fit on one screen.
  // From `sm` up: the full card (icon and title, then description, details and a wide Play).
  return (
    <article
      aria-label={game.name}
      className={`pal-game-card grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-card bg-surface p-3 shadow-card sm:grid-cols-[auto_minmax(0,1fr)] sm:content-start sm:gap-y-3 sm:p-4 ${playable ? 'pal-lift' : 'outline-2 -outline-offset-2 outline-dashed outline-edge-strong'}`}
    >
      <span
        className={`row-span-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:row-span-1 sm:h-14 sm:w-14 ${m.soft} ${m.text}`}
      >
        <GameIcon name={game.icon} size={28} />
      </span>
      <div className="min-w-0 self-end sm:self-center">
        <h3 className="truncate text-lg leading-tight font-bold sm:text-xl">{game.name}</h3>
        <span className="hidden sm:inline">
          <CategoryChip category={game.category} />
        </span>
      </div>
      <div className="col-start-2 row-start-2 flex min-w-0 flex-col gap-1 self-start sm:col-span-2 sm:col-start-1 sm:gap-3">
        <p className="line-clamp-2 text-sm leading-snug text-muted sm:line-clamp-none sm:text-base sm:leading-normal">
          {game.description}
        </p>
        <div className="flex flex-wrap gap-x-4 text-sm text-muted">
          <span className="inline-flex items-center gap-1">
            <Users size={16} aria-hidden /> {players} players
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={16} aria-hidden /> ~{game.estMinutes} min
          </span>
        </div>
      </div>
      <div className="col-start-3 row-span-2 row-start-1 sm:col-span-2 sm:col-start-1 sm:row-span-1 sm:row-start-3 sm:grid">
        {playable ? (
          <Button aria-label="Play" onClick={() => onPlay?.(game)} className="px-3 sm:px-5">
            <Play aria-hidden fill="currentColor" size={22} />
            <span className="hidden sm:inline">Play</span>
          </Button>
        ) : (
          <span className="inline-block rounded-full bg-surface-soft px-3 py-1 text-center text-sm font-bold text-muted sm:self-start sm:justify-self-start">
            Coming soon
          </span>
        )}
      </div>
    </article>
  );
}
