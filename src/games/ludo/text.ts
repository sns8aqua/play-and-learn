import type { Player } from '@/core/types';
import { FINISH } from './data/board';
import { IN_YARD, LEAVE_ROLL, type LudoEvent, type LudoState } from './engine';

/** A token's place in words. */
export function where(progress: number): string {
  if (progress === IN_YARD) return 'in the yard';
  if (progress >= FINISH) return 'home';
  return `${progress} of ${FINISH} steps`;
}

/** What a token choice will do, for its button. */
export function choiceLabel(progress: number, roll: number): string {
  if (progress === IN_YARD) return 'bring it out';
  if (progress + roll >= FINISH) return `move ${roll} and reach home`;
  return `move ${roll} (now ${progress} of ${FINISH} steps)`;
}

const nameOf = (players: Player[], id: string) => players.find((p) => p.id === id)?.name ?? '';

/** The announcement for the last roll. */
export function describeEvent(e: LudoEvent, players: Player[]): string {
  const name = nameOf(players, e.playerId);
  const again = e.roll === LEAVE_ROLL ? ' Roll again!' : '';
  switch (e.kind) {
    case 'threeSixes':
      return `${name} rolled three sixes in a row, so the turn is over.`;
    case 'noMove':
      return `${name} rolled ${e.roll}: no token can move.${again}`;
    case 'moved': {
      const m = e.move;
      const what =
        m.from === IN_YARD
          ? 'brought a token out'
          : m.to >= FINISH
            ? `moved token ${m.token + 1} home`
            : `moved token ${m.token + 1} ${m.roll} squares`;
      const caught = m.captured
        .map(
          (c) => ` Caught ${nameOf(players, c.playerId)}'s token ${c.token + 1}: back to the yard!`,
        )
        .join('');
      return `${name} rolled ${e.roll} and ${what}.${caught}${again}`;
    }
    default:
      return assertNever(e);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled event ${JSON.stringify(x)}`);
}

/** The line under the board right now. */
export function statusLine(state: LudoState, players: Player[], rolling: boolean): string {
  if (rolling) return 'Rolling...';
  if (state.rolled !== null)
    return `${nameOf(players, state.order[state.turn]!)} rolled ${state.rolled}. Pick a token to move.`;
  if (state.last) return describeEvent(state.last, players);
  return 'Roll a 6 to bring a token out. Bring all four tokens home to win.';
}
