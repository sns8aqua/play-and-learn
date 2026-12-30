import { useReduceMotion } from '@/platform/motion/useMotion';
import { Dice, ROLL_MS } from '@/components/Dice';
import { useState } from 'react';
import type { GameViewProps } from '@/core/types';
import { Board } from './Board';
import type { Move, SnlAction, SnlState } from './engine';
import { useMoveAnimation } from './useMoveAnimation';

function describe(name: string, m: Move): string {
  if (m.bounced)
    return `${name} rolled ${m.roll}, but needs an exact roll to finish. Stays on ${m.from}.`;
  const jump = m.steps.at(-1);
  const tail =
    jump?.kind === 'ladder'
      ? ` and climbed a ladder up to ${m.to}!`
      : jump?.kind === 'snake'
        ? ` and slid down a snake to ${m.to}!`
        : ` and moved to ${m.to}.`;
  return `${name} rolled ${m.roll}${tail}`;
}

/** Board, die and roll button. All outcomes come from the engine; this only animates them. */
export function SnlView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<SnlState, SnlAction>) {
  const reduce = useReduceMotion();
  const mover = players.find((p) => p.id === currentPlayerId);
  const moving = state.moving;
  const [rolling, setRolling] = useState(false);
  const shownSquare = useMoveAnimation(
    moving,
    reduce,
    () => {
      if (mover) dispatch(mover.id, { type: 'settle' });
    },
    reduce ? 0 : ROLL_MS,
  );
  const squares = { ...state.positions };
  if (moving && shownSquare !== null) squares[moving.playerId] = shownSquare;
  const who = players.find((p) => p.id === state.last?.playerId);

  return (
    // Short landscape: the board is capped to the viewport height and the controls sit beside it.
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 short:max-w-none short:flex-row short:items-start">
      <div className="w-full short:w-[min(66%,calc(100dvh-4rem))] short:shrink-0">
        <Board
          players={players}
          squares={squares}
          movingId={moving?.playerId ?? null}
          animate={!reduce}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 short:min-w-0 short:flex-1 short:flex-col short:items-start">
        <Dice
          value={state.last?.roll ?? null}
          disabled={!mover || moving !== null}
          label={mover ? `Roll dice (${mover.name})` : 'Roll dice'}
          onRollingChange={setRolling}
          onRoll={() => mover && dispatch(mover.id, { type: 'roll' })}
        />
        <p aria-live="polite" className="min-h-12 flex-1 basis-48 font-bold text-slate-700">
          {rolling
            ? 'Rolling...'
            : state.last && who
              ? describe(who.name, state.last)
              : 'Roll the dice to start. Ladders help you up, snakes slide you down.'}
        </p>
      </div>
      {state.exactRoll && (
        <p className="text-sm text-slate-600">Exact roll needed: you must land on 100 exactly.</p>
      )}
    </div>
  );
}
