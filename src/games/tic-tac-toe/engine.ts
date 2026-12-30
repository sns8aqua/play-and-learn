import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/** Best of three rounds; first to two wins ends early. Starter alternates each round. */
export const ROUNDS = 3;
export const WINS_NEEDED = 2;

export const WIN_LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

/** Cell holds the id of the player who marked it. */
export type Board = (string | null)[];

export interface RoundResult {
  winnerId: string | null;
  line: readonly number[] | null;
}

export interface TttState {
  order: [string, string];
  board: Board;
  /** Index into `order` of the player to move (or to start the next round once a round is over). */
  turn: 0 | 1;
  round: number;
  wins: Record<string, number>;
  /** Set once the current round has ended; cleared by `nextRound`. */
  roundResult: RoundResult | null;
  finished: boolean;
}

export type TttAction = { type: 'place'; cell: number } | { type: 'nextRound' };

export function findWinner(board: Board): { winnerId: string; line: readonly number[] } | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const id = board[a];
    if (id && id === board[b] && id === board[c]) return { winnerId: id, line };
  }
  return null;
}

export const isBoardFull = (board: Board): boolean => board.every((c) => c !== null);

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): TttState {
  if (ctx.players.length !== 2) throw new RangeError('Tic-Tac-Toe needs exactly 2 players');
  const [a, b] = ctx.players as [Player, Player];
  return {
    order: [a.id, b.id],
    board: Array<string | null>(9).fill(null),
    turn: 0,
    round: 1,
    wins: { [a.id]: 0, [b.id]: 0 },
    roundResult: null,
    finished: false,
  };
}

const other = (t: 0 | 1): 0 | 1 => (t === 0 ? 1 : 0);

export function reducer(state: TttState, action: TttAction): TttState {
  if (state.finished) return state;
  if (action.type === 'place') {
    const { cell } = action;
    if (state.roundResult) return state;
    if (!Number.isInteger(cell) || cell < 0 || cell > 8 || state.board[cell] !== null) return state;
    const mover = state.order[state.turn];
    const board = state.board.map((c, i) => (i === cell ? mover : c));
    const win = findWinner(board);
    if (win) {
      return {
        ...state,
        board,
        wins: { ...state.wins, [mover]: state.wins[mover]! + 1 },
        roundResult: { winnerId: win.winnerId, line: win.line },
      };
    }
    if (isBoardFull(board)) return { ...state, board, roundResult: { winnerId: null, line: null } };
    return { ...state, board, turn: other(state.turn) };
  }
  // nextRound
  if (!state.roundResult) return state;
  const decided = Object.values(state.wins).some((w) => w >= WINS_NEEDED);
  if (decided || state.round >= ROUNDS) return { ...state, finished: true };
  // The starter alternates: round 1 starts with order[0], round 2 with order[1], ...
  const nextStarter: 0 | 1 = state.round % 2 === 0 ? 0 : 1;
  return {
    ...state,
    board: Array<string | null>(9).fill(null),
    round: state.round + 1,
    roundResult: null,
    turn: nextStarter,
  };
}

/**
 * Null between rounds as well as at the end: nobody is "on turn" while the round result shows,
 * so anyone (also the human facing the computer) may start the next round, and the computer
 * never skips the result screen.
 */
export const selectCurrentPlayerId = (s: TttState): string | null =>
  s.finished || s.roundResult ? null : s.order[s.turn];

export const selectScores = (s: TttState): Record<string, number> => s.wins;

export function selectResult(s: TttState): GameOutcome | null {
  if (!s.finished) return null;
  const [a, b] = s.order;
  const wa = s.wins[a]!;
  const wb = s.wins[b]!;
  return {
    winnerIds: wa === wb ? [] : [wa > wb ? a : b],
    scores: s.wins,
  };
}
