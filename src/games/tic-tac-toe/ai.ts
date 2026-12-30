import { BOT_RANDOMNESS, botLevel, chooseMove, type TwoPlayerGame } from '@/core/ai';
import type { Difficulty, Player, Rng } from '@/core/types';
import { findWinner, type Board, type TttAction, type TttState } from './engine';

/**
 * Search depth per level. Hard searches the whole game (9 plies, never loses). Medium looks two
 * plies ahead: it takes a win and blocks a threat but does not see forks. Easy uses the same
 * depth as medium and plays a random move part of the time (`BOT_RANDOMNESS`).
 */
export const TTT_DEPTH: Record<Difficulty, number> = { easy: 2, medium: 2, hard: 9 };

/** Centre, then corners, then edges: good moves first helps the alpha-beta pruning. */
const ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7] as const;

/** The position as the search sees it: the board and who moves next. */
export interface TttPosition {
  board: Board;
  toMove: string;
  other: string;
}

export const tttGame: TwoPlayerGame<TttPosition, number> = {
  moves: (s) => (findWinner(s.board) ? [] : ORDER.filter((i) => s.board[i] === null)),
  play: (s, cell) => ({
    board: s.board.map((c, i) => (i === cell ? s.toMove : c)),
    toMove: s.other,
    other: s.toMove,
  }),
  result: (s) => {
    const win = findWinner(s.board);
    if (win) return win.winnerId === s.toMove ? 1 : -1;
    return s.board.every((c) => c !== null) ? 0 : null;
  },
};

/** The computer's move, or null when it is not its turn to place a mark (round over). */
export function selectBotAction(
  state: TttState,
  ctx: { player: Player; rng: Rng },
): TttAction | null {
  if (state.finished || state.roundResult) return null;
  const toMove = state.order[state.turn];
  if (toMove !== ctx.player.id) return null;
  const other = state.order[state.turn === 0 ? 1 : 0];
  const level = botLevel(ctx.player);
  const cell = chooseMove(
    tttGame,
    { board: state.board, toMove, other },
    { depth: TTT_DEPTH[level], rng: ctx.rng, randomness: BOT_RANDOMNESS[level] },
  );
  return cell === null ? null : { type: 'place', cell };
}
