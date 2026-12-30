import type { Difficulty, Rng } from '../types';

/**
 * A two-player, alternating, perfect-information game as seen by the computer opponent.
 * Game folders write a small adapter over their own engine (Tic-Tac-Toe, Connect Four); this
 * module knows nothing about any particular game. Everything is pure: no clock, seeded Rng only.
 */
export interface TwoPlayerGame<S, M> {
  /** Legal moves for the side to move, best guesses first (helps pruning). Empty when over. */
  moves(state: S): readonly M[];
  play(state: S, move: M): S;
  /**
   * Final result from the point of view of the side to move: 1 won, -1 lost, 0 draw,
   * null while the game is still going.
   */
  result(state: S): -1 | 0 | 1 | null;
  /**
   * Optional estimate for a position where the search stops early, from the side to move's
   * point of view, strictly between -1 and 1. Treated as 0 when absent.
   */
  evaluate?(state: S): number;
}

/** A decided game outranks any estimate; quicker wins and slower losses rank higher. */
export const WIN_SCORE = 1000;
const ESTIMATE_SCALE = 100;

function negamax<S, M>(
  game: TwoPlayerGame<S, M>,
  state: S,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
): number {
  const r = game.result(state);
  if (r !== null) return r === 0 ? 0 : r * (WIN_SCORE - ply);
  if (depth <= 0) return (game.evaluate?.(state) ?? 0) * ESTIMATE_SCALE;
  const moves = game.moves(state);
  if (moves.length === 0) return 0;
  let best = -Infinity;
  let a = alpha;
  for (const m of moves) {
    const v = -negamax(game, game.play(state, m), depth - 1, -beta, -a, ply + 1);
    if (v > best) best = v;
    if (v > a) a = v;
    if (a >= beta) break;
  }
  return best;
}

/** Score of every legal move for the side to move, searched `depth` plies deep (1 = this move only). */
export function scoreMoves<S, M>(
  game: TwoPlayerGame<S, M>,
  state: S,
  depth: number,
): { move: M; score: number }[] {
  return game.moves(state).map((move) => ({
    move,
    score: -negamax(game, game.play(state, move), depth - 1, -Infinity, Infinity, 1),
  }));
}

export interface BotOptions {
  /** Plies to search, at least 1. Use a large number (e.g. 9 for Tic-Tac-Toe) for a full search. */
  depth: number;
  rng: Rng;
  /** Chance (0..1) of playing a random legal move instead of the best one. */
  randomness?: number;
}

/**
 * Picks the computer's move: usually the best-scoring move (ties broken by the seeded rng),
 * sometimes a random legal move when `randomness` is set. Null when there is no legal move.
 * Same state + same rng sequence = same move.
 */
export function chooseMove<S, M>(game: TwoPlayerGame<S, M>, state: S, opts: BotOptions): M | null {
  if (game.result(state) !== null) return null;
  const moves = game.moves(state);
  if (moves.length === 0) return null;
  if (opts.randomness && opts.rng.next() < opts.randomness) return opts.rng.pick(moves);
  const scored = scoreMoves(game, state, Math.max(1, opts.depth));
  const top = Math.max(...scored.map((s) => s.score));
  return opts.rng.pick(scored.filter((s) => s.score === top)).move;
}

/**
 * Shared strength ladder. Easy plays a random move part of the time (so children can win);
 * medium and hard never blunder on purpose and differ only in the search depth a game chooses.
 */
export const BOT_RANDOMNESS: Record<Difficulty, number> = { easy: 0.4, medium: 0, hard: 0 };

/** The level a computer player plays at: its difficulty, medium when unset. */
export const botLevel = (player: { difficulty?: Difficulty }): Difficulty =>
  player.difficulty ?? 'medium';
