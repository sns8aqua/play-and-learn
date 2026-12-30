import type { GameDefinition } from '@/core/types';
import { CategoryChip } from './CategoryChip';
import { Button } from './Button';
import { GameIcon } from './GameIcon';
import { CATEGORY_META } from './categories';
import { Users, Clock } from 'lucide-react';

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
  return (
    <article
      aria-label={game.name}
      className={`pal-game-card flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card ${playable ? 'pal-lift' : 'outline-2 -outline-offset-2 outline-dashed outline-edge-strong'}`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${m.soft} ${m.text}`}
        >
          <GameIcon name={game.icon} size={30} />
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-xl font-bold leading-tight">{game.name}</h3>
          <CategoryChip category={game.category} />
        </div>
      </div>
      <p className="text-base text-muted">{game.description}</p>
      <div className="flex gap-4 text-sm text-muted">
        <span className="inline-flex items-center gap-1">
          <Users size={16} aria-hidden /> {players} players
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock size={16} aria-hidden /> ~{game.estMinutes} min
        </span>
      </div>
      {playable ? (
        <Button onClick={() => onPlay?.(game)}>Play</Button>
      ) : (
        <span className="inline-block self-start rounded-full bg-surface-soft px-3 py-1 text-sm font-bold text-muted">
          Coming soon
        </span>
      )}
    </article>
  );
}
