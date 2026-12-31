import { useEffect } from 'react';
import { Feather, Rocket } from 'lucide-react';
import { Button } from '@/components/Button';
import type { GameViewProps } from '@/core/types';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { tenthsOf, type DodgerAction, type DodgerState, type Mode } from './engine';
import { DodgerRun } from './DodgerRun';

export function DodgerView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<DodgerState, DodgerAction>) {
  const mover = players.find((p) => p.id === currentPlayerId);
  const reduce = useReduceMotion();
  const choose = (mode: Mode) => mover && dispatch(mover.id, { type: 'chooseMode', mode });

  // Reduced motion (OS or in-app) turns calm mode on automatically: slower, fewer asteroids.
  const autoCalm = reduce && state.phase === 'mode' && mover !== undefined;
  useEffect(() => {
    if (autoCalm && mover) dispatch(mover.id, { type: 'chooseMode', mode: 'calm' });
  }, [autoCalm, mover, dispatch]);

  if (!mover) return null;
  if (state.phase === 'mode' || !state.mode) {
    if (autoCalm) return null;
    return (
      <div className="mx-auto flex max-w-md flex-col gap-3 text-center">
        <h2 className="text-xl font-bold sm:text-2xl">{mover.name}, pick a mode for everyone</h2>
        <Button autoFocus onClick={() => choose('normal')}>
          <Rocket aria-hidden /> Normal
        </Button>
        <Button variant="secondary" onClick={() => choose('calm')}>
          <Feather aria-hidden /> Calm: slower, fewer asteroids
        </Button>
      </div>
    );
  }

  const prev = players.find((p) => p.id === state.last?.playerId);
  return (
    <div className="flex flex-col gap-3">
      {reduce && state.mode === 'calm' && (
        <p className="text-center text-muted">Calm mode is on because reduced motion is on.</p>
      )}
      {prev && state.last && (
        <p className="text-center font-bold">
          {prev.name} survived {tenthsOf(state.last.steps).toFixed(1)} s.
        </p>
      )}
      <DodgerRun
        key={`${state.turn}:${state.seed}`}
        playerName={mover.name}
        seed={state.seed}
        mode={state.mode}
        lastTurn={state.turn === state.order.length - 1}
        onFinish={(log) => dispatch(mover.id, { type: 'finishRun', log })}
      />
    </div>
  );
}
