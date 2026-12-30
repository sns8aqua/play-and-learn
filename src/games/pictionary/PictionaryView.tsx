import { useState } from 'react';
import { ActingRound } from '@/components/party/ActingRound';
import type { GameViewProps } from '@/core/types';
import { DrawingCanvas } from './DrawingCanvas';
import { DrawingToolbar } from './DrawingToolbar';
import type { PictionaryAction, PictionaryState } from './engine';
import { COLOURS, SIZES, clear, undo, visibleStrokes, type DrawOp } from './strokes';

type Props = GameViewProps<PictionaryState, PictionaryAction>;

/** One turn: the drawing and tool choice survive "Got it" -> "Back", and vanish with the turn. */
function PictionaryTurn({ state, players, dispatch, paused = false }: Props) {
  const [ops, setOps] = useState<readonly DrawOp[]>([]);
  const [colour, setColour] = useState<string>(COLOURS[0].value);
  const [size, setSize] = useState<number>(SIZES[1].value);
  const stage = (
    <>
      <p className="text-center text-lg font-bold">Draw it! No letters or numbers.</p>
      <DrawingCanvas ops={ops} onChange={setOps} style={{ colour, size }} />
      <DrawingToolbar
        colour={colour}
        size={size}
        canUndo={ops.length > 0}
        canClear={visibleStrokes(ops).length > 0}
        onColour={setColour}
        onSize={setSize}
        onUndo={() => setOps(undo)}
        onClear={() => setOps(clear)}
      />
    </>
  );
  return (
    <ActingRound
      state={state}
      players={players}
      dispatch={dispatch}
      paused={paused}
      instructions="Draw it so the others can guess. No letters, numbers or talking."
      stage={stage}
    />
  );
}

export function PictionaryView(props: Props) {
  // A new turn starts with a blank board: the old drawing is dropped from memory. (`turnsTaken`
  // already counts the current turn once it is revealed.)
  const { turnsTaken, phase } = props.state;
  const turnKey = phase === 'reveal' || phase === 'finished' ? turnsTaken - 1 : turnsTaken;
  return <PictionaryTurn key={turnKey} {...props} />;
}
