import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';
import { CONFIG_BY_AGE, MAX_SEQUENCE, type RecallConfig } from './data/tiles';

/**
 * Rules (Simon style): on your turn the game plays a sequence of tiles and you repeat it. Each
 * correct repeat adds one tile and plays it again; a mistake ends your turn. Players take one
 * turn each, in order. Longest correctly repeated sequence wins (ties share; nobody repeating
 * anything is a draw). Solo play ends with no winner and "longest sequence" as the metric.
 *
 * The engine stores the sequence and the input index only. The UI plays the sequence back with
 * its own timing (schedule.ts) and dispatches `watched` when the playback is over.
 */
export interface RecallState {
  order: string[];
  /** Index in `order` of the player whose turn it is. Each player gets one turn. */
  turn: number;
  /** Tile count and start length per player (from their age group). */
  configs: Record<string, RecallConfig>;
  /** 'ready': waiting for the player to begin. 'watch': UI playback. 'repeat': player input. */
  phase: 'ready' | 'watch' | 'repeat';
  /** Tile indexes of the current player's sequence. */
  sequence: number[];
  /** Index in `sequence` the player must press next. */
  input: number;
  /** Increments on every new playback, so the UI can restart its timers. */
  round: number;
  /** Longest correctly repeated sequence per player. */
  best: Record<string, number>;
  /** What just happened, for announcements and sounds. */
  last: { playerId: string; kind: 'round' | 'wrong' | 'perfect'; length: number } | null;
  finished: boolean;
}

export type RecallAction =
  /** The player starts their turn (also the user gesture that allows sound). */
  | { type: 'begin' }
  /** The UI finished playing the sequence back. */
  | { type: 'watched' }
  | { type: 'press'; tile: number };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): RecallState {
  if (ctx.players.length < 1) throw new RangeError('Pattern Recall needs at least 1 player');
  const ids = ctx.players.map((p) => p.id);
  return {
    order: ids,
    turn: 0,
    configs: Object.fromEntries(ctx.players.map((p) => [p.id, CONFIG_BY_AGE[p.ageGroup]])),
    phase: 'ready',
    sequence: [],
    input: 0,
    round: 0,
    best: Object.fromEntries(ids.map((id) => [id, 0])),
    last: null,
    finished: false,
  };
}

export const currentConfig = (s: RecallState): RecallConfig => s.configs[s.order[s.turn]!]!;

function endTurn(state: RecallState, kind: 'wrong' | 'perfect'): RecallState {
  const player = state.order[state.turn]!;
  const last = { playerId: player, kind, length: state.best[player]! };
  const base = { ...state, last, sequence: [], input: 0 };
  if (state.turn === state.order.length - 1) return { ...base, finished: true };
  return { ...base, phase: 'ready', turn: state.turn + 1 };
}

function press(state: RecallState, tile: number, rng: Rng): RecallState {
  const { tiles } = currentConfig(state);
  if (!Number.isInteger(tile) || tile < 0 || tile >= tiles) return state;
  if (tile !== state.sequence[state.input]) return endTurn(state, 'wrong');
  if (state.input + 1 < state.sequence.length) return { ...state, input: state.input + 1 };
  // The whole sequence was repeated.
  const player = state.order[state.turn]!;
  const length = state.sequence.length;
  const repeated = { ...state, best: { ...state.best, [player]: length } };
  if (length >= MAX_SEQUENCE) return endTurn(repeated, 'perfect');
  return {
    ...repeated,
    phase: 'watch',
    sequence: [...state.sequence, rng.int(tiles)],
    input: 0,
    round: state.round + 1,
    last: { playerId: player, kind: 'round', length },
  };
}

export function reducer(state: RecallState, action: RecallAction, ctx: { rng: Rng }): RecallState {
  if (state.finished) return state;
  switch (action.type) {
    case 'begin': {
      if (state.phase !== 'ready') return state;
      const { tiles, start } = currentConfig(state);
      return {
        ...state,
        phase: 'watch',
        sequence: Array.from({ length: start }, () => ctx.rng.int(tiles)),
        input: 0,
        round: state.round + 1,
        last: null,
      };
    }
    case 'watched':
      return state.phase === 'watch' ? { ...state, phase: 'repeat' } : state;
    case 'press':
      return state.phase === 'repeat' ? press(state, action.tile, ctx.rng) : state;
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

export const selectCurrentPlayerId = (s: RecallState): string | null =>
  s.finished ? null : s.order[s.turn]!;

export const selectScores = (s: RecallState): Record<string, number> => s.best;

export function selectResult(s: RecallState): GameOutcome | null {
  if (!s.finished) return null;
  const top = Math.max(...s.order.map((id) => s.best[id]!));
  const solo = s.order.length === 1;
  return {
    winnerIds: solo || top === 0 ? [] : s.order.filter((id) => s.best[id] === top),
    scores: s.best,
    metricLabel: 'Longest sequence',
    metrics: s.best,
    // No variant: tile count follows each player's age group, so a profile's own bests stay
    // comparable; a game-level variant could not describe a mixed-age lineup anyway.
  };
}
