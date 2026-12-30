import { Trophy } from 'lucide-react';
import { Button } from '@/components/Button';
import { PlayerCard } from '@/components/PlayerCard';
import type { GameOutcome, Player } from '@/core/types';

interface Props {
  players: Player[];
  outcome: GameOutcome;
  /** Ids of players who beat their previous best. */
  personalBests?: string[];
  onRestart: () => void;
  onExit: () => void;
}

export function GameResult({ players, outcome, personalBests = [], onRestart, onExit }: Props) {
  const winners = players.filter((p) => outcome.winnerIds.includes(p.id));
  const ranked = [...players].sort(
    (a, b) => (outcome.scores[b.id] ?? 0) - (outcome.scores[a.id] ?? 0),
  );
  const solo = players.length === 1;
  const headline = solo
    ? `Great round, ${players[0]!.name}!`
    : winners.length === 1
      ? `${winners[0]!.name} wins!`
      : winners.length > 1
        ? `It's a tie: ${winners.map((w) => w.name).join(' & ')}!`
        : "It's a draw!";
  return (
    <section aria-label="Result" className="mx-auto flex max-w-xl flex-col gap-5 text-center">
      <Trophy size={56} className="mx-auto text-amber-500" aria-hidden />
      <h2 className="text-4xl font-bold [overflow-wrap:anywhere]">{headline}</h2>
      <p className="text-lg text-slate-600">
        {solo
          ? 'Every game helps you learn something new. Can you beat your score next time?'
          : 'Great playing, everyone! Every game helps you learn something new.'}
      </p>
      {solo && personalBests.includes(players[0]!.id) && (
        <p role="status" className="text-lg font-bold text-emerald-700">
          New personal best!
        </p>
      )}
      <ol aria-label="Final scoreboard" className="flex flex-col gap-2 text-left">
        {ranked.map((p) => {
          const c = outcome.correct?.[p.id];
          return (
            <li key={p.id}>
              <PlayerCard
                player={p}
                subtitle={
                  c ? `${c.correct} of ${c.total} correct` : p.profileId ? undefined : 'Guest'
                }
              >
                <span className="text-right">
                  <span className="block font-display text-2xl font-bold">
                    {outcome.scores[p.id] ?? 0}
                  </span>
                  <span className="text-xs text-slate-600">points earned</span>
                </span>
              </PlayerCard>
            </li>
          );
        })}
      </ol>
      {players.every((p) => !p.profileId) && (
        <p className="text-sm text-slate-600">
          Only guests played, so this game was not saved to the leaderboard.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={onRestart}>Play again</Button>
        <Button variant="secondary" onClick={onExit}>
          Back to games
        </Button>
      </div>
    </section>
  );
}
