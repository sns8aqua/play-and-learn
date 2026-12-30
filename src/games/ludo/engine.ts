import { advanceTurn } from '@/core/turns';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';
import { FINISH, LAST_TRACK_STEP, SEATS_FOR, isSafeSquare, trackIndex } from './data/board';

export const DICE_SIDES = 6;
export const TOKENS_EACH = 4;
/** A six is needed to bring a token out of its yard. */
export const LEAVE_ROLL = 6;
/** Rolling this many sixes in a row ends the turn without moving. */
export const MAX_SIXES = 3;
/** Progress of a token still in its home yard. */
export const IN_YARD = -1;

/** One animated step: the token's progress after the step (`leave` puts it on its start square). */
export interface LudoStep {
  kind: 'leave' | 'walk';
  to: number;
}

export interface Capture {
  playerId: string;
  token: number;
  /** Progress the captured token had before it was sent home. */
  from: number;
}

/** A token move. The engine decides it all; the UI only plays the steps back, then settles. */
export interface LudoMove {
  playerId: string;
  token: number;
  roll: number;
  from: number;
  to: number;
  steps: LudoStep[];
  captured: Capture[];
}

/** What the last roll did, for the announcement under the board. */
export type LudoEvent =
  | { kind: 'moved'; playerId: string; roll: number; move: LudoMove }
  | { kind: 'noMove'; playerId: string; roll: number }
  | { kind: 'threeSixes'; playerId: string; roll: number };

export interface LudoState {
  order: string[];
  /** Board seat (0-3) of each player; two players sit opposite each other. */
  seats: Record<string, number>;
  /** Progress of each of a player's four tokens: -1 in the yard, 0..56 (56 = finished). */
  tokens: Record<string, number[]>;
  turn: number;
  /** A roll waiting for the player to pick a token (only when more than one can move). */
  rolled: number | null;
  /** Sixes rolled in a row by the player on turn. */
  sixes: number;
  /** Set between a move and `settle` while the UI animates it. Nobody may act meanwhile. */
  moving: LudoMove | null;
  last: LudoEvent | null;
  winnerId: string | null;
  finished: boolean;
}

export type LudoAction = { type: 'roll' } | { type: 'move'; token: number } | { type: 'settle' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): LudoState {
  const seats = SEATS_FOR[ctx.players.length];
  if (!seats) throw new RangeError('Ludo needs 2 to 4 players');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    seats: Object.fromEntries(ids.map((id, i) => [id, seats[i]!])),
    tokens: Object.fromEntries(ids.map((id) => [id, Array<number>(TOKENS_EACH).fill(IN_YARD)])),
    turn: 0,
    rolled: null,
    sixes: 0,
    moving: null,
    last: null,
    winnerId: null,
    finished: false,
  };
}

/** Where a token would end up with `roll`, or null when it cannot move (yard without a six, overshoot). */
export function targetOf(progress: number, roll: number): number | null {
  if (progress === IN_YARD) return roll === LEAVE_ROLL ? 0 : null;
  if (progress >= FINISH) return null;
  const to = progress + roll;
  return to > FINISH ? null : to; // exact roll to finish
}

/** Tokens of `playerId` that can move with `roll`, lowest first. */
export function movableTokens(state: LudoState, playerId: string, roll: number): number[] {
  return (state.tokens[playerId] ?? []).flatMap((p, i) => (targetOf(p, roll) === null ? [] : [i]));
}

/** Pure move plan: steps, and the opposing tokens sent home if it lands on an unsafe square. */
export function planMove(
  state: LudoState,
  playerId: string,
  token: number,
  roll: number,
): LudoMove | null {
  const from = state.tokens[playerId]?.[token];
  if (from === undefined) return null;
  const to = targetOf(from, roll);
  if (to === null) return null;
  const steps: LudoStep[] =
    from === IN_YARD
      ? [{ kind: 'leave', to: 0 }]
      : Array.from({ length: to - from }, (_, k) => ({ kind: 'walk' as const, to: from + k + 1 }));
  const captured: Capture[] = [];
  if (to <= LAST_TRACK_STEP) {
    const square = trackIndex(state.seats[playerId]!, to);
    if (!isSafeSquare(square)) {
      for (const other of state.order) {
        if (other === playerId) continue;
        state.tokens[other]!.forEach((p, i) => {
          if (p >= 0 && p <= LAST_TRACK_STEP && trackIndex(state.seats[other]!, p) === square)
            captured.push({ playerId: other, token: i, from: p });
        });
      }
    }
  }
  return { playerId, token, roll, from, to, steps, captured };
}

function applyMove(state: LudoState, move: LudoMove): LudoState {
  const tokens = { ...state.tokens };
  tokens[move.playerId] = tokens[move.playerId]!.map((p, i) => (i === move.token ? move.to : p));
  for (const c of move.captured) {
    tokens[c.playerId] = tokens[c.playerId]!.map((p, i) => (i === c.token ? IN_YARD : p));
  }
  return {
    ...state,
    tokens,
    rolled: null,
    moving: move,
    last: { kind: 'moved', playerId: move.playerId, roll: move.roll, move },
  };
}

/** Ends the turn: the next player rolls, with a fresh six count. */
const passTurn = (state: LudoState): LudoState => ({
  ...state,
  turn: advanceTurn(state.turn, state.order.length),
  rolled: null,
  sixes: 0,
});

function roll(state: LudoState, rng: Rng): LudoState {
  if (state.moving || state.rolled !== null) return state;
  const playerId = state.order[state.turn]!;
  const value = rng.int(DICE_SIDES) + 1;
  const sixes = value === LEAVE_ROLL ? state.sixes + 1 : 0;
  if (sixes >= MAX_SIXES) {
    return passTurn({ ...state, last: { kind: 'threeSixes', playerId, roll: value } });
  }
  const movable = movableTokens(state, playerId, value);
  if (movable.length === 0) {
    const shown: LudoState = { ...state, sixes, last: { kind: 'noMove', playerId, roll: value } };
    // A six still earns another roll, even when nothing could move.
    return value === LEAVE_ROLL ? shown : passTurn(shown);
  }
  if (movable.length === 1) {
    // Only one choice: play it straight away.
    return applyMove({ ...state, sixes }, planMove(state, playerId, movable[0]!, value)!);
  }
  return { ...state, sixes, rolled: value, last: null };
}

function move(state: LudoState, token: number): LudoState {
  if (state.moving || state.rolled === null) return state;
  const playerId = state.order[state.turn]!;
  if (!Number.isInteger(token)) return state;
  const plan = planMove(state, playerId, token, state.rolled);
  return plan ? applyMove(state, plan) : state;
}

function settle(state: LudoState): LudoState {
  const m = state.moving;
  if (!m) return state;
  const done = state.tokens[m.playerId]!.every((p) => p === FINISH);
  if (done) return { ...state, moving: null, winnerId: m.playerId, finished: true };
  const settled = { ...state, moving: null };
  // Extra turn on a six (the six count carries on, see MAX_SIXES).
  return m.roll === LEAVE_ROLL ? settled : passTurn(settled);
}

export function reducer(state: LudoState, action: LudoAction, ctx: { rng: Rng }): LudoState {
  if (state.finished) return state;
  switch (action.type) {
    case 'roll':
      return roll(state, ctx.rng);
    case 'move':
      return move(state, action.token);
    case 'settle':
      return settle(state);
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

export const selectCurrentPlayerId = (s: LudoState): string | null =>
  s.finished ? null : s.order[s.turn]!;

/** Live score: tokens each player has brought home. */
export const selectScores = (s: LudoState): Record<string, number> =>
  Object.fromEntries(s.order.map((id) => [id, s.tokens[id]!.filter((p) => p === FINISH).length]));

/** Tokens that may move now (empty unless a roll is waiting for a choice). */
export const selectChoices = (s: LudoState): number[] =>
  s.rolled === null || s.moving ? [] : movableTokens(s, s.order[s.turn]!, s.rolled);

export function selectResult(s: LudoState): GameOutcome | null {
  if (!s.finished || !s.winnerId) return null;
  return { winnerIds: [s.winnerId], scores: selectScores(s) };
}
