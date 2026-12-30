/**
 * Test-only sliding puzzle solver and parity check. Used by unit tests (solvability over many
 * seeds) and by Playwright (to finish real games). Never imported by the game, so it does not
 * ship. Self-contained on purpose: Playwright imports it without the app's path aliases.
 */
export type GapMove = 'up' | 'down' | 'left' | 'right';

const STEPS: readonly { dir: GapMove; dr: number; dc: number }[] = [
  { dir: 'up', dr: -1, dc: 0 },
  { dir: 'down', dr: 1, dc: 0 },
  { dir: 'left', dr: 0, dc: -1 },
  { dir: 'right', dr: 0, dc: 1 },
];

/**
 * Classic parity rule. Odd width: solvable iff the inversion count is even. Even width: solvable
 * iff inversions + (row of the gap counted from the bottom, 1-based) is odd.
 */
export function isSolvable(board: readonly number[], n: number): boolean {
  const tiles = board.filter((v) => v !== 0);
  let inversions = 0;
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) if (tiles[i]! > tiles[j]!) inversions++;
  }
  if (n % 2 === 1) return inversions % 2 === 0;
  const gapRowFromBottom = n - Math.floor(board.indexOf(0) / n);
  return (inversions + gapRowFromBottom) % 2 === 1;
}

function manhattan(board: readonly number[], n: number): number {
  let sum = 0;
  for (let i = 0; i < board.length; i++) {
    const v = board[i]!;
    if (v === 0) continue;
    const goal = v - 1;
    sum += Math.abs(Math.floor(i / n) - Math.floor(goal / n)) + Math.abs((i % n) - (goal % n));
  }
  return sum;
}

interface Node {
  board: number[];
  gap: number;
  g: number;
  f: number;
  path: GapMove[];
}

/** Minimal binary heap on `f`. */
class Heap {
  private items: Node[] = [];
  get size() {
    return this.items.length;
  }
  push(node: Node) {
    const a = this.items;
    a.push(node);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p]!.f <= a[i]!.f) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }
  pop(): Node {
    const a = this.items;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.f < a[m]!.f) m = l;
        if (r < a.length && a[r]!.f < a[m]!.f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}

/**
 * Gap moves that solve `board`, or null if none was found within `maxNodes`. `weight` 1 is plain
 * A* (optimal, fine for 3x3); a larger weight trades optimality for speed on 4x4.
 */
export function solve(
  board: readonly number[],
  n: number,
  { weight = 1, maxNodes = 500_000 } = {},
): GapMove[] | null {
  const seen = new Set<string>();
  const heap = new Heap();
  const startBoard = [...board];
  heap.push({
    board: startBoard,
    gap: startBoard.indexOf(0),
    g: 0,
    f: weight * manhattan(startBoard, n),
    path: [],
  });
  let expanded = 0;
  while (heap.size > 0 && expanded < maxNodes) {
    const node = heap.pop();
    const key = node.board.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    expanded++;
    const h = manhattan(node.board, n);
    if (h === 0) return node.path;
    const row = Math.floor(node.gap / n);
    const col = node.gap % n;
    for (const s of STEPS) {
      const r = row + s.dr;
      const c = col + s.dc;
      if (r < 0 || r >= n || c < 0 || c >= n) continue;
      const target = r * n + c;
      const next = [...node.board];
      next[node.gap] = next[target]!;
      next[target] = 0;
      if (seen.has(next.join(','))) continue;
      const g = node.g + 1;
      heap.push({
        board: next,
        gap: target,
        g,
        f: g + weight * manhattan(next, n),
        path: [...node.path, s.dir],
      });
    }
  }
  return null;
}
