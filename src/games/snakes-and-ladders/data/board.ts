/** Classic 10x10 board. Square 1 is bottom-left; rows alternate direction (boustrophedon). */
export const BOARD_SIZE = 100;
export const BOARD_COLUMNS = 10;

/** Bottom of ladder -> top. Net climb 179 squares. */
export const LADDERS: Readonly<Record<number, number>> = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
};

/** Head of snake -> tail. Net drop 177 squares, so the board is balanced. */
export const SNAKES: Readonly<Record<number, number>> = {
  17: 7,
  54: 34,
  62: 29,
  64: 60,
  87: 36,
  93: 73,
  95: 75,
  98: 79,
};

/** Where a player ends up after landing on `square` (itself when nothing is there). */
export function jumpFrom(square: number): { to: number; kind: 'ladder' | 'snake' } | null {
  const up = LADDERS[square];
  if (up !== undefined) return { to: up, kind: 'ladder' };
  const down = SNAKES[square];
  if (down !== undefined) return { to: down, kind: 'snake' };
  return null;
}

/** Grid position of a square: row 0 is the bottom row, column 0 the left edge. */
export function squareCell(square: number): { row: number; col: number } {
  const index = square - 1;
  const row = Math.floor(index / BOARD_COLUMNS);
  const offset = index % BOARD_COLUMNS;
  return { row, col: row % 2 === 0 ? offset : BOARD_COLUMNS - 1 - offset };
}

/** Centre of a square in a 100x100 viewBox (row 0 is drawn at the bottom). Square 0 is the start strip under the board. */
export function squareCentre(square: number): { x: number; y: number } {
  if (square < 1) return { x: 6, y: 103 }; // the start strip below square 1
  const { row, col } = squareCell(square);
  return { x: col * 10 + 5, y: (9 - row) * 10 + 5 };
}
