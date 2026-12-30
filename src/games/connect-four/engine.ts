import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/** Classic 7 columns by 6 rows; four in a line wins. Best of three rounds like Tic-Tac-Toe. */
export const COLUMNS = 7;
export const ROWS = 6;
export const CELLS = COLUMNS * ROWS;
export const CONNECT = 4;
export const ROUNDS = 3;
export const WINS_NEEDED = 2;

/** Row-major, row 0 at the top. A cell holds the id of the player whose disc is there. */
export type Board = (string | null)[];

export interface Drop {
  column: number;
  /** Row the disc came to rest on (0 = top). The UI animates the fall from above the board. */
  row: number;
  playerId: string;
}

export interface RoundResult {
  winnerId: string | null;
  /** Cell indexes of the winning line (four or more in a row), null for a draw. */
  line: number[] | null;
}

export interface C4State {
  order: [string, string];
  board: Board;
  /** Index into `order` of the player to drop next. */
  turn: 0 | 1;
  round: number;
  wins: Record<string, number>;
  last: Drop | null;
  roundResult: RoundResult | null;
  finished: boolean;
}

export type C4Action = { type: 'drop'; column: number } | { type: 'nextRound' };

export const cellIndex = (row: number, column: number): number => row * COLUMNS + column;

/** Lowest free row in a column, or -1 when the column is full. */
export function landingRow(board: Board, column: number): number {
  for (let row = ROWS - 1; row >= 0; row--) if (board[cellIndex(row, column)] === null) return row;
  return -1;
}

export const isColumnFull = (board: Board, column: number): boolean =>
  landingRow(board, column) === -1;

/** Directions to look along: right, down, down-right, down-left. */
export const DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const inside = (row: number, column: number) =>
  row >= 0 && row < ROWS && column >= 0 && column < COLUMNS;

/** The run of the disc at (row, column) in one direction, both ways, as cell indexes. */
function runThrough(
  board: Board,
  row: number,
  column: number,
  [dr, dc]: readonly [number, number],
) {
  const id = board[cellIndex(row, column)];
  const cells = [cellIndex(row, column)];
  for (const sign of [1, -1]) {
    let r = row + dr * sign;
    let c = column + dc * sign;
    while (inside(r, c) && board[cellIndex(r, c)] === id) {
      cells.push(cellIndex(r, c));
      r += dr * sign;
      c += dc * sign;
    }
  }
  return cells.sort((a, b) => a - b);
}

/** The winning line through the disc at (row, column), if that disc completed one. */
export function winningLine(board: Board, row: number, column: number): number[] | null {
  if (board[cellIndex(row, column)] === null) return null;
  for (const dir of DIRECTIONS) {
    const run = runThrough(board, row, column, dir);
    if (run.length >= CONNECT) return run;
  }
  return null;
}

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): C4State {
  if (ctx.players.length !== 2) throw new RangeError('Connect Four needs exactly 2 players');
  const [a, b] = ctx.players as [Player, Player];
  return {
    order: [a.id, b.id],
    board: Array<string | null>(CELLS).fill(null),
    turn: 0,
    round: 1,
    wins: { [a.id]: 0, [b.id]: 0 },
    last: null,
    roundResult: null,
    finished: false,
  };
}

const other = (t: 0 | 1): 0 | 1 => (t === 0 ? 1 : 0);

function drop(state: C4State, column: number): C4State {
  if (state.roundResult) return state;
  if (!Number.isInteger(column) || column < 0 || column >= COLUMNS) return state;
  const row = landingRow(state.board, column);
  if (row === -1) return state; // full column: rejected, same player still to move
  const mover = state.order[state.turn];
  const at = cellIndex(row, column);
  const board = state.board.map((c, i) => (i === at ? mover : c));
  const last: Drop = { column, row, playerId: mover };
  const line = winningLine(board, row, column);
  if (line) {
    return {
      ...state,
      board,
      last,
      wins: { ...state.wins, [mover]: state.wins[mover]! + 1 },
      roundResult: { winnerId: mover, line },
    };
  }
  if (board.every((c) => c !== null)) {
    return { ...state, board, last, roundResult: { winnerId: null, line: null } };
  }
  return { ...state, board, last, turn: other(state.turn) };
}

function nextRound(state: C4State): C4State {
  if (!state.roundResult) return state;
  const decided = Object.values(state.wins).some((w) => w >= WINS_NEEDED);
  if (decided || state.round >= ROUNDS) return { ...state, finished: true };
  // The starter alternates: round 1 starts with order[0], round 2 with order[1], ...
  return {
    ...state,
    board: Array<string | null>(CELLS).fill(null),
    round: state.round + 1,
    last: null,
    roundResult: null,
    turn: state.round % 2 === 0 ? 0 : 1,
  };
}

export function reducer(state: C4State, action: C4Action): C4State {
  if (state.finished) return state;
  switch (action.type) {
    case 'drop':
      return drop(state, action.column);
    case 'nextRound':
      return nextRound(state);
    default:
      return assertNever(action);
  }
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}

/** Null between rounds too: nobody is on turn while the round result shows. */
export const selectCurrentPlayerId = (s: C4State): string | null =>
  s.finished || s.roundResult ? null : s.order[s.turn];

export const selectScores = (s: C4State): Record<string, number> => s.wins;

export function selectResult(s: C4State): GameOutcome | null {
  if (!s.finished) return null;
  const [a, b] = s.order;
  const wa = s.wins[a]!;
  const wb = s.wins[b]!;
  return { winnerIds: wa === wb ? [] : [wa > wb ? a : b], scores: s.wins };
}
