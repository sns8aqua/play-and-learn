import { Play } from 'lucide-react';
import { Button } from '@/components/Button';
import type { GameViewProps, Player } from '@/core/types';
import { TURN_MS, scoreOf, secondsLeft, type WhackAction, type WhackState } from './engine';
import { WhackGrid } from './WhackGrid';
import { useWhackClock } from './useWhackClock';

function feedback(state: WhackState, players: Player[], mover: Player): string {
  const last = state.last;
  const who = players.find((p) => p.id === last?.playerId);
  if (!last || !who) return 'Whack the moles. Leave the flowers alone!';
  if (last.kind === 'timeup') {
    return `Time's up! ${who.name} scored ${scoreOf(state.tally[who.id]!)}. ${mover.name}, you're next.`;
  }
  if (last.kind === 'hit') return 'Whack! Got one.';
  if (last.kind === 'decoy') return 'Oops, that was a flower: minus one.';
  return 'Missed: that hole was empty.';
}

export function WhackView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<WhackState, WhackAction>) {
  const mover = players.find((p) => p.id === currentPlayerId);
  const act = (a: WhackAction) => {
    if (mover) dispatch(mover.id, a);
  };
  const paused = useWhackClock(state, act);
  if (!mover) return null;
  const tally = state.tally[mover.id]!;
  const message = feedback(state, players, mover);

  if (state.phase === 'ready') {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 text-center">
        <p aria-live="polite" className="text-lg font-bold">
          {message}
        </p>
        <p>
          {mover.name}, you have {TURN_MS / 1000} seconds. Tap a mole, or press its number key
          (1-9). Arrow keys and Space work too.
        </p>
        <Button autoFocus onClick={() => act({ type: 'start' })}>
          <Play aria-hidden /> Start {mover.name}'s turn
        </Button>
      </div>
    );
  }

  const left = secondsLeft(state);
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <div className="flex items-center justify-between gap-3 font-bold">
        <span role="timer" aria-label="Seconds left">
          {left} s left{paused ? ' (paused)' : ''}
        </span>
        <span>
          Hits {tally.hits} · Flowers {tally.decoys}
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-surface-soft" aria-hidden>
        <div
          className="h-full origin-left bg-arcade-500"
          style={{ transform: `scaleX(${Math.max(0, 1 - state.elapsedMs / TURN_MS)})` }}
        />
      </div>
      <p aria-live="polite" className="min-h-7 text-center font-bold">
        {message}
      </p>
      <WhackGrid
        key={`${state.turn}:${state.seed}`}
        holes={state.holes}
        onWhack={(hole) => act({ type: 'whack', hole })}
      />
    </div>
  );
}
