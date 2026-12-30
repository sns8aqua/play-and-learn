import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Flag, Play } from 'lucide-react';
import { Button } from '@/components/Button';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import type { GameViewProps, Player } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { GAP, gapTarget, moveTile, type SlideAction, type SlideState } from './engine';
import { GridPicker } from './GridPicker';
import { GoalPreview, SlideBoard } from './SlideBoard';

const plural = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;

function lastMessage(state: SlideState, players: Player[]): string {
  const last = state.last;
  const who = players.find((p) => p.id === last?.playerId);
  if (!last || !who) return 'Put the tiles in order from 1, with the gap at the end.';
  return last.solved
    ? `${who.name} solved it in ${plural(last.moves)}!`
    : `${who.name} stopped after ${plural(last.moves)}.`;
}

export function SlideView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<SlideState, SlideAction>) {
  const mover = players.find((p) => p.id === currentPlayerId);
  const [showGoal, setShowGoal] = useState(false);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const { play } = useSound();
  const lastSeen = useRef(state.last);
  useEffect(() => {
    if (state.last === lastSeen.current) return;
    lastSeen.current = state.last;
    if (state.last) play(state.last.solved ? 'correct' : 'incorrect');
  }, [state.last, play]);

  if (state.phase === 'size' || !state.size) {
    return (
      <GridPicker
        playerName={mover?.name ?? null}
        onPick={(size) => mover && dispatch(mover.id, { type: 'chooseSize', size })}
      />
    );
  }

  const send = (action: SlideAction) => mover && dispatch(mover.id, action);
  const n = state.size.n;
  /** Only legal moves are sent (and make a sound); the engine ignores the rest anyway. */
  const tryMove = (index: number | null) => {
    if (index === null || !moveTile(state.board, index, n)) return;
    play('tap');
    send({ type: 'tap', index });
  };

  if (state.phase === 'between') {
    return (
      <section
        aria-label="Next player"
        className="mx-auto flex max-w-md flex-col gap-4 text-center"
      >
        <p aria-live="polite" className="text-xl font-bold">
          {lastMessage(state, players)}
        </p>
        <p className="text-muted">
          {mover?.name}, it is your turn. You get the same puzzle. Can you use fewer moves?
        </p>
        <Button className="mx-auto" onClick={() => send({ type: 'begin' })}>
          <Play aria-hidden size={20} /> Start my puzzle
        </Button>
      </section>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 short:max-w-[calc(100dvh-14rem)]">
      <p aria-live="polite" className="min-h-6 text-center font-bold text-ink">
        {lastMessage(state, players)}
      </p>
      <p className="text-center text-lg">
        {mover?.name}:{' '}
        <span className="font-bold">{plural(state.moves[mover?.id ?? ''] ?? 0)}</span>
      </p>
      <SlideBoard
        board={state.board}
        n={n}
        disabled={!mover}
        onTap={tryMove}
        onSlide={(dir) => tryMove(gapTarget(state.board.indexOf(GAP), dir, n))}
      />
      {showGoal && <GoalPreview n={n} />}
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="secondary" aria-pressed={showGoal} onClick={() => setShowGoal((v) => !v)}>
          {showGoal ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
          {showGoal ? 'Hide the goal' : 'Show the goal'}
        </Button>
        <Button variant="secondary" onClick={() => setConfirmGiveUp(true)}>
          <Flag aria-hidden size={20} /> Give up
        </Button>
      </div>
      <ConfirmationDialog
        open={confirmGiveUp}
        title="Give up this puzzle?"
        message={
          players.length > 1
            ? 'Your attempt ends without a score and the next player starts.'
            : 'The game ends without a score.'
        }
        confirmLabel="Give up"
        cancelLabel="Keep trying"
        onCancel={() => setConfirmGiveUp(false)}
        onConfirm={() => {
          setConfirmGiveUp(false);
          send({ type: 'giveUp' });
        }}
      />
    </div>
  );
}
