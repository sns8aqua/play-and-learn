import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';
import { BOARD_SIZE, jumpFrom } from './data/board';

export const DICE_SIDES = 6;
/** Rough average roll, used to project turns for players who did not reach the end. */
const AVERAGE_ROLL = 3.5;

/** One animated step of a move: walking one square, or sliding along a snake / ladder. */
export interface MoveStep {
  kind: 'walk' | 'snake' | 'ladder';
  from: number;
  to: number;
}

/** What a roll did. The engine decides it all; the UI only plays the steps back. */
export interface Move {
  playerId: string;
  roll: number;
  from: number;
  to: number;
  steps: MoveStep[];
  /** Exact-roll rule: the roll was too high, so the token did not move. */
  bounced: boolean;
}

export interface SnlState {
  order: string[];
  turn: number;
  positions: Record<string, number>;
  /** Rolls taken per player. */
  turns: Record<string, number>;
  exactRoll: boolean;
  /** Set between `roll` and `settle`: the move being animated. Nobody may roll meanwhile. */
  moving: Move | null;
  /** The most recent move, kept after it settles so the UI can announce it. */
  last: Move | null;
  winnerId: string | null;
  finished: boolean;
}

export type SnlAction = { type: 'roll' } | { type: 'settle' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): SnlState {
  if (ctx.players.length < 1) throw new RangeError('Snakes and Ladders needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    turn: 0,
    positions: Object.fromEntries(ids.map((id) => [id, 0])),
    turns: Object.fromEntries(ids.map((id) => [id, 0])),
    exactRoll: ctx.settings.snakesExactRoll === true,
    moving: null,
    last: null,
    winnerId: null,
    finished: false,
  };
}

/** Pure move calculation for a token on `from` that rolled `roll`. */
export function planMove(playerId: string, from: number, roll: number, exactRoll: boolean): Move {
  const target = from + roll;
  if (exactRoll && target > BOARD_SIZE) {
    return { playerId, roll, from, to: from, steps: [], bounced: true };
  }
  const landing = Math.min(target, BOARD_SIZE);
  const steps: MoveStep[] = [];
  for (let sq = from + 1; sq <= landing; sq++) steps.push({ kind: 'walk', from: sq - 1, to: sq });
  let to = landing;
  const jump = jumpFrom(landing);
  if (jump) {
    steps.push({ kind: jump.kind, from: landing, to: jump.to });
    to = jump.to;
  }
  return { playerId, roll, from, to, steps, bounced: false };
}

export function reducer(state: SnlState, action: SnlAction, ctx: { rng: Rng }): SnlState {
  if (state.finished) return state;
  if (action.type === 'roll') {
    if (state.moving) return state; // still animating the previous roll
    const playerId = state.order[state.turn]!;
    const roll = ctx.rng.int(DICE_SIDES) + 1;
    const move = planMove(playerId, state.positions[playerId]!, roll, state.exactRoll);
    return {
      ...state,
      positions: { ...state.positions, [playerId]: move.to },
      turns: { ...state.turns, [playerId]: state.turns[playerId]! + 1 },
      moving: move,
      last: move,
    };
  }
  if (action.type === 'settle') {
    if (!state.moving) return state;
    const { playerId, to } = state.moving;
    if (to === BOARD_SIZE) return { ...state, moving: null, winnerId: playerId, finished: true };
    return { ...state, moving: null, turn: advanceTurn(state.turn, state.order.length) };
  }
  return assertNever(action);
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

export const selectCurrentPlayerId = (s: SnlState): string | null =>
  s.finished ? null : s.order[s.turn]!;

/** The scoreboard shows progress: the square each token is on. */
export const selectScores = (s: SnlState): Record<string, number> => s.positions;

/**
 * Metric "fewest turns". The winner's value is their real turn count. Players who did not finish
 * get a projected finish (turns so far plus the distance left at an average roll), so a loss can
 * never record an impossibly low "best".
 */
export function selectResult(s: SnlState): GameOutcome | null {
  if (!s.finished || !s.winnerId) return null;
  const solo = s.order.length === 1;
  const metrics = Object.fromEntries(
    s.order.map((id) => [
      id,
      id === s.winnerId
        ? s.turns[id]!
        : s.turns[id]! + Math.ceil((BOARD_SIZE - s.positions[id]!) / AVERAGE_ROLL),
    ]),
  );
  return {
    winnerIds: solo ? [] : [s.winnerId],
    scores: s.positions,
    metricLabel: 'Turns',
    metrics,
    lowerIsBetter: true,
  };
}
