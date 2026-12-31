import type { Player } from '@/core/types';
import { ScorePop } from './motion/ScorePop';
import { PlayerCard } from './PlayerCard';

interface Props {
  players: Player[];
  scores: Record<string, number>;
  currentPlayerId: string | null;
}

export function Scoreboard({ players, scores, currentPlayerId }: Props) {
  return (
    <ul
      aria-label="Scoreboard"
      // Two across even on phones, so four players take two short rows instead of four tall ones.
      className={`grid gap-2 ${players.length > 1 ? 'grid-cols-2' : ''} lg:grid-cols-4`}
    >
      {players.map((p) => (
        <li key={p.id}>
          <PlayerCard
            compact
            player={p}
            highlight={p.id === currentPlayerId}
            subtitle={p.profileId ? undefined : 'Guest'}
          >
            <ScorePop value={scores[p.id] ?? 0} label={`${p.name} score`} />
          </PlayerCard>
        </li>
      ))}
    </ul>
  );
}
