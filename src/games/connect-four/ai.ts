import { BOT_RANDOMNESS, botLevel, chooseMove, type TwoPlayerGame } from '@/core/ai';
import type { Difficulty, Player, Rng } from '@/core/types';
import {
  CELLS,
  COLUMNS,
  CONNECT,
  DIRECTIONS,
  ROWS,
  cellIndex,
  type C4Action,
  type C4State,
} from './engine';

/**
 * Plies searched per level. Easy also plays a random column part of the time. Hard stays well
 * under 200 ms per move on a laptop (timings in the Phase 12 handoff notes).
 */
export const C4_DEPTH: Record<Difficulty, number> = { easy: 2, medium: 4, hard: 7 };

/** Centre columns first: they take part in the most lines, and good moves first prune more. */
export const CENTRE_FIRST = [3, 2, 4, 1, 5, 0, 6] as const;

/**
 * The search's own compact copy of the board: 0 empty, 1 / 2 the two sides. `last` is the cell
 * of the previous disc, so a win is checked only around it.
 */
export interface C4Position {
  cells: readonly number[];
  heights: readonly number[];
  toMove: 1 | 2;
  last: number;
  filled: number;
}

const inside = (r: number, c: number) => r >= 0 && r < ROWS && c >= 0 && c < COLUMNS;

function lastMoveWon(p: C4Position): boolean {
  if (p.last < 0) return false;
  const row = Math.floor(p.last / COLUMNS);
  const col = p.last % COLUMNS;
  const side = p.cells[p.last];
  for (const [dr, dc] of DIRECTIONS) {
    let n = 1;
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inside(r, c) && p.cells[cellIndex(r, c)] === side) {
        n++;
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (n >= CONNECT) return true;
  }
  return false;
}

/** Every line of four cells on the board (69 of them), computed once. */
const WINDOWS: readonly (readonly number[])[] = (() => {
  const out: number[][] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLUMNS; c++)
      for (const [dr, dc] of DIRECTIONS) {
        const end = [r + dr * (CONNECT - 1), c + dc * (CONNECT - 1)] as const;
        if (!inside(end[0], end[1])) continue;
        out.push(Array.from({ length: CONNECT }, (_, k) => cellIndex(r + dr * k, c + dc * k)));
      }
  return out;
})();
const CENTRE = Math.floor(COLUMNS / 2);
const THREE = 5;
const TWO = 2;
const CENTRE_DISC = 3;
/** Squashes the raw score into (-1, 1) as the search requires. */
const SQUASH = 60;

/** Open threes and twos for each side plus discs in the centre column, for the side to move. */
function evaluate(p: C4Position): number {
  const me = p.toMove;
  let score = 0;
  for (const w of WINDOWS) {
    let mine = 0;
    let theirs = 0;
    for (const i of w) {
      const v = p.cells[i];
      if (v === me) mine++;
      else if (v !== 0) theirs++;
    }
    if (theirs === 0) score += mine === 3 ? THREE : mine === 2 ? TWO : 0;
    else if (mine === 0) score -= theirs === 3 ? THREE : theirs === 2 ? TWO : 0;
  }
  for (let r = 0; r < ROWS; r++) {
    const v = p.cells[cellIndex(r, CENTRE)];
    if (v === me) score += CENTRE_DISC;
    else if (v !== 0) score -= CENTRE_DISC;
  }
  return score / (Math.abs(score) + SQUASH);
}

export const c4Game: TwoPlayerGame<C4Position, number> = {
  moves: (p) => (lastMoveWon(p) ? [] : CENTRE_FIRST.filter((c) => p.heights[c]! < ROWS)),
  play: (p, column) => {
    const row = ROWS - 1 - p.heights[column]!;
    const at = cellIndex(row, column);
    const cells = p.cells.slice();
    cells[at] = p.toMove;
    const heights = p.heights.slice();
    heights[column]! += 1;
    return { cells, heights, toMove: p.toMove === 1 ? 2 : 1, last: at, filled: p.filled + 1 };
  },
  // The previous mover made the line, so a win always counts against the side to move.
  result: (p) => (lastMoveWon(p) ? -1 : p.filled >= CELLS ? 0 : null),
  evaluate,
};

/** The engine state as a search position for the player to move. */
export function toPosition(state: C4State): C4Position {
  const mover = state.order[state.turn];
  const cells = state.board.map((id) => (id === null ? 0 : id === mover ? 1 : 2));
  const heights = Array.from(
    { length: COLUMNS },
    (_, c) => state.board.filter((id, i) => id !== null && i % COLUMNS === c).length,
  );
  return {
    cells,
    heights,
    toMove: 1,
    // The previous drop has already been judged by the engine (no win, or no state to play on).
    last: -1,
    filled: cells.filter((v) => v !== 0).length,
  };
}

/** The computer's column, or null when it is not its turn to drop (round over, other player). */
export function selectBotAction(
  state: C4State,
  ctx: { player: Player; rng: Rng },
): C4Action | null {
  if (state.finished || state.roundResult) return null;
  if (state.order[state.turn] !== ctx.player.id) return null;
  const level = botLevel(ctx.player);
  const column = chooseMove(c4Game, toPosition(state), {
    depth: C4_DEPTH[level],
    rng: ctx.rng,
    randomness: BOT_RANDOMNESS[level],
  });
  return column === null ? null : { type: 'drop', column };
}
