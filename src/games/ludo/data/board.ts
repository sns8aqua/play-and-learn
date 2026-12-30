/**
 * Ludo board geometry on a 15 x 15 grid ([row, column], row 0 at the top). Pure data.
 *
 * The shared track has 52 squares and runs clockwise. Seat 0 sits top-left, seat 1 top-right,
 * seat 2 bottom-right, seat 3 bottom-left. Each seat enters the track on its own start square,
 * walks 50 more squares (51 in all), turns into its own 5-square home column and finishes in the
 * centre: 57 steps from start to finish, counted as progress 0..56.
 */
export type Cell = readonly [row: number, column: number];

export const TRACK_LENGTH = 52;
export const SEATS = 4;
/** Last progress value on the shared track (the square before the home column). */
export const LAST_TRACK_STEP = 50;
export const HOME_COLUMN_LENGTH = 5;
/** Progress of a finished token. */
export const FINISH = LAST_TRACK_STEP + HOME_COLUMN_LENGTH + 1; // 56
/** Track index of each seat's start square (where a token lands when it leaves home). */
export const START_SQUARE: readonly number[] = [0, 13, 26, 39];
/** Steps after the start square of the safe "star" square in each quarter. */
const STAR_OFFSET = 8;
/** Safe squares (track indexes): the four start squares and the four stars. Nobody is captured there. */
export const SAFE_SQUARES: readonly number[] = START_SQUARE.flatMap((s) => [s, s + STAR_OFFSET]);

/** Straight runs of the track, clockwise from seat 0's start square at [6, 1]. */
const RUNS: readonly { from: Cell; dir: Cell; length: number }[] = [
  { from: [6, 1], dir: [0, 1], length: 5 },
  { from: [5, 6], dir: [-1, 0], length: 6 },
  { from: [0, 7], dir: [0, 1], length: 2 },
  { from: [1, 8], dir: [1, 0], length: 5 },
  { from: [6, 9], dir: [0, 1], length: 6 },
  { from: [7, 14], dir: [1, 0], length: 2 },
  { from: [8, 13], dir: [0, -1], length: 5 },
  { from: [9, 8], dir: [1, 0], length: 6 },
  { from: [14, 7], dir: [0, -1], length: 2 },
  { from: [13, 6], dir: [-1, 0], length: 5 },
  { from: [8, 5], dir: [0, -1], length: 6 },
  { from: [7, 0], dir: [-1, 0], length: 2 },
];

/** The 52 track squares in walking order (index 0 = seat 0's start square). */
export const TRACK: readonly Cell[] = RUNS.flatMap(({ from, dir, length }) =>
  Array.from({ length }, (_, k): Cell => [from[0] + dir[0] * k, from[1] + dir[1] * k]),
);

/** Each seat's home column, from the entrance to the square before the centre. */
export const HOME_COLUMNS: readonly (readonly Cell[])[] = [
  [1, 2, 3, 4, 5].map((c): Cell => [7, c]),
  [1, 2, 3, 4, 5].map((r): Cell => [r, 7]),
  [13, 12, 11, 10, 9].map((c): Cell => [7, c]),
  [13, 12, 11, 10, 9].map((r): Cell => [r, 7]),
];

/** Top-left corner of each seat's 6 x 6 home yard. */
export const YARD_ORIGIN: readonly Cell[] = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];

/** Where finished tokens rest: the seat's triangle in the 3 x 3 centre. */
export const FINISH_CELL: readonly Cell[] = [
  [7, 6],
  [6, 7],
  [7, 8],
  [8, 7],
];

/** Seats used for each player count: two players sit opposite each other. */
export const SEATS_FOR: Record<number, readonly number[]> = {
  2: [0, 2],
  3: [0, 1, 2],
  4: [0, 1, 2, 3],
};

/** Track index of a token of `seat` at shared-track progress 0..50. */
export const trackIndex = (seat: number, progress: number): number =>
  (START_SQUARE[seat]! + progress) % TRACK_LENGTH;

export const isSafeSquare = (index: number): boolean => SAFE_SQUARES.includes(index);

/** The four token spots inside a yard, as offsets from its corner (centre points). */
const YARD_SPOTS: readonly (readonly [number, number])[] = [
  [2, 2],
  [2, 4],
  [4, 2],
  [4, 4],
];

/**
 * Centre point (x, y in grid units) where a token is drawn: its yard spot (progress -1), a track
 * square, a home-column square or the seat's finish triangle.
 */
export function tokenPoint(
  seat: number,
  progress: number,
  token: number,
): { x: number; y: number } {
  const centre = ([r, c]: Cell) => ({ x: c + 0.5, y: r + 0.5 });
  if (progress < 0) {
    const [r0, c0] = YARD_ORIGIN[seat]!;
    const [dr, dc] = YARD_SPOTS[token % YARD_SPOTS.length]!;
    return { x: c0 + dc, y: r0 + dr };
  }
  if (progress <= LAST_TRACK_STEP) return centre(TRACK[trackIndex(seat, progress)]!);
  if (progress < FINISH) return centre(HOME_COLUMNS[seat]![progress - LAST_TRACK_STEP - 1]!);
  return centre(FINISH_CELL[seat]!);
}
