import { useState } from 'react';
import { Crosshair, Send } from 'lucide-react';
import { Button } from '@/components/Button';
import type { Player } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { ownCells, targetCells } from './cellFaces';
import {
  FLEETS,
  coord,
  selectOwnView,
  selectTargetView,
  type BattleshipAction,
  type BattleshipState,
  type Shot,
} from './engine';
import { Grid } from './Grid';

interface Props {
  state: BattleshipState;
  me: Player;
  opponent: Player;
  dispatch: (playerId: string, action: BattleshipAction) => boolean;
}

function shotText(shot: Shot, state: BattleshipState): string {
  const where = coord(shot.row, shot.col);
  if (shot.sunk !== null)
    return `${where}: you sank the ${FLEETS[state.fleet!].ships[shot.sunk]!.name}!`;
  return shot.hit ? `${where}: hit!` : `${where}: miss.`;
}

/**
 * One player's turn: the other player's waters (only what my shots found) and my own fleet.
 * Aim at a square, then fire; after the shot, pass the device.
 */
export function BattleScreen({ state, me, opponent, dispatch }: Props) {
  const { play } = useSound();
  const [aim, setAim] = useState<number | null>(null);
  const target = selectTargetView(state, me.id);
  const fired = state.fired;
  const size = target.size;

  const fire = (cell: number) => {
    if (dispatch(me.id, { type: 'fire', row: Math.floor(cell / size), col: cell % size })) {
      setAim(null);
      play('tap');
    }
  };
  const pick = (row: number, col: number) => {
    const cell = row * size + col;
    // A second tap on the aimed square fires.
    if (aim === cell) fire(cell);
    else setAim(cell);
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <div aria-live="polite" className="flex min-h-touch flex-wrap items-center gap-3">
        {fired ? (
          <>
            <p className="text-xl font-bold">{shotText(fired, state)}</p>
            <Button onClick={() => dispatch(me.id, { type: 'endTurn' })}>
              <Send aria-hidden /> Done: pass the device to {opponent.name}
            </Button>
          </>
        ) : (
          <>
            <p className="font-bold text-slate-700">
              {aim === null
                ? `Pick a square in ${opponent.name}'s waters.`
                : `Aiming at ${coord(Math.floor(aim / size), aim % size)}.`}
            </p>
            <Button disabled={aim === null} onClick={() => aim !== null && fire(aim)}>
              <Crosshair aria-hidden />{' '}
              {aim === null ? 'Fire' : `Fire at ${coord(Math.floor(aim / size), aim % size)}`}
            </Button>
          </>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Grid
          title={`${opponent.name}'s waters`}
          size={size}
          cells={targetCells(target, aim, !fired)}
          onPick={fired ? undefined : pick}
        />
        <Grid title="Your fleet" size={size} cells={ownCells(selectOwnView(state, me.id))} />
      </div>
    </div>
  );
}
