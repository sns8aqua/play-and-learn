import type { Player } from '@/core/types';
import { PlayerCard } from './PlayerCard';

interface Props {
  players: Player[];
  scores: Record<string, number>;
  currentPlayerId: string | null;
}

export function Scoreboard({ players, scores, currentPlayerId }: Props) {
  return (
    <ul aria-label="Scoreboard" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {players.map((p) => (
        <li key={p.id}>
          <PlayerCard
            player={p}
            highlight={p.id === currentPlayerId}
            subtitle={p.profileId ? undefined : 'Guest'}
          >
            <span className="font-display text-2xl font-bold" aria-label={`${p.name} score`}>
              {scores[p.id] ?? 0}
            </span>
          </PlayerCard>
        </li>
      ))}
    </ul>
  );
}
