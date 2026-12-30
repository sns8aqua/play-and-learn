import { useCallback } from 'react';
import type { GameViewProps } from '@/core/types';
import type { MathAction, MathState } from './engine';
import { RoundIntro } from './RoundIntro';
import { SprintRound } from './SprintRound';

/** Turn-based timed rounds on one shared screen: hand over, press Start, sprint, next player. */
export function MathView({
  state,
  players,
  currentPlayerId,
  dispatch,
  paused = false,
}: GameViewProps<MathState, MathAction>) {
  const player = players.find((p) => p.id === currentPlayerId);
  const id = player?.id;
  const act = useCallback((action: MathAction) => id && dispatch(id, action), [dispatch, id]);
  if (!player) return null;
  const prevId = state.turn > 0 ? state.order[state.turn - 1] : undefined;
  const prev = players.find((p) => p.id === prevId);
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold text-slate-600">
        Round {state.turn + 1} of {state.order.length} · {player.name}&apos;s turn
      </p>
      {state.phase === 'ready' ? (
        <RoundIntro
          player={player}
          seconds={state.roundSeconds[player.id]!}
          difficulty={state.difficulties[player.id]!}
          previous={prev ? { name: prev.name, correct: state.tally[prev.id]!.correct } : null}
          onStart={() => act({ type: 'start' })}
        />
      ) : (
        <SprintRound state={state} player={player} paused={paused} act={act} />
      )}
    </div>
  );
}
