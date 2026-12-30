import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';
import { solve } from '../../src/games/sliding-puzzle/testSolver';

// Phase 13: Sliding Puzzle and Pattern Recall journeys.

interface Seat {
  name: string;
  /** Saved profiles appear on the leaderboard; guests do not. */
  saved?: boolean;
  age?: string;
}

async function startGame(page: Page, game: string, seats: Seat[]) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  for (const seat of seats) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(seat.name);
    if (seat.age) await page.getByLabel('Age group').selectOption(seat.age);
    await page
      .getByRole('button', { name: seat.saved ? 'Save profile & add' : 'Play as guest' })
      .click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
}

// ---------------------------------------------------------------- Sliding Puzzle

/** Reads the board from the tiles' accessible names ("Tile 5, row 1, column 2..."). */
async function readBoard(page: Page) {
  const labels = await page
    .getByRole('group', { name: 'Puzzle board' })
    .getByRole('button')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!));
  const n = Math.round(Math.sqrt(labels.length + 1));
  const board = Array<number>(n * n).fill(0);
  for (const label of labels) {
    const [, tile, row, col] = /Tile (\d+), row (\d+), column (\d+)/.exec(label)!;
    board[(Number(row) - 1) * n + Number(col) - 1] = Number(tile);
  }
  return { board, n };
}

const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' } as const;

/** Solves the current attempt with the keyboard (arrow keys move the gap). Returns the move count. */
async function solveWithKeys(page: Page) {
  const { board, n } = await readBoard(page);
  const path = solve(board, n, { weight: n === 3 ? 1 : 3 })!;
  expect(path).not.toBeNull();
  await page.getByRole('group', { name: 'Puzzle board' }).focus();
  for (const dir of path) await page.keyboard.press(KEY[dir]);
  return path.length;
}

test.describe('Sliding Puzzle', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('solo 3x3 and 4x4 bests show per variant on the leaderboard', async ({ page }) => {
    const errors = trackErrors(page);
    await startGame(page, 'Sliding Puzzle', [{ name: 'Ann', saved: true }]);
    await page.getByRole('button', { name: /Small/ }).click();
    await page.getByRole('button', { name: 'Show the goal' }).click();
    await expect(page.getByRole('img', { name: /Goal: tiles 1 to 8/ })).toBeVisible();
    const small = await solveWithKeys(page);
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');

    await result.getByRole('button', { name: 'Play again' }).click();
    await page.getByRole('button', { name: /Big/ }).click();
    const big = await solveWithKeys(page);
    await expect(result).toBeVisible();

    await page.getByRole('link', { name: 'Leaderboard' }).first().click();
    await page.getByLabel('Game', { exact: true }).selectOption({ label: 'Sliding Puzzle' });
    const variant = page.getByLabel('Variant');
    await expect(variant.getByRole('option')).toHaveText(['All variants', '3x3', '4x4']);
    // Mixed variants: no best column.
    await expect(page.getByText('Pick a variant to see the best for each one.')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Moves' })).toHaveCount(0);

    const row = page.getByRole('table').getByRole('row', { name: /Ann/ });
    await variant.selectOption('3x3');
    await expect(page.getByRole('columnheader', { name: 'Moves' })).toBeVisible();
    await expect(row.getByRole('cell').last()).toHaveText(String(small));
    await variant.selectOption('4x4');
    await expect(row.getByRole('cell').last()).toHaveText(String(big));

    await page.reload();
    await page.getByLabel('Game', { exact: true }).selectOption({ label: 'Sliding Puzzle' });
    await page.getByLabel('Variant').selectOption('3x3');
    await expect(row.getByRole('cell').last()).toHaveText(String(small));
    expect(errors).toEqual([]);
  });

  test('two players solve the same puzzle in turn; a give-up loses', async ({ page }) => {
    const errors = trackErrors(page);
    await startGame(page, 'Sliding Puzzle', [{ name: 'Ann' }, { name: 'Ben' }]);
    await page.getByRole('button', { name: /Small/ }).click();
    const first = await readBoard(page);
    // The first player taps one tile (touch path), then finishes with the keyboard.
    await page
      .getByRole('button', { name: /can slide/ })
      .first()
      .click();
    await solveWithKeys(page);
    await expect(page.getByText(/solved it in \d+ moves?!/)).toBeVisible();
    await page.getByRole('button', { name: /Start my puzzle/ }).click();
    expect(await readBoard(page)).toEqual(first); // same start for everyone
    await page.getByRole('button', { name: 'Give up' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Give up' }).click();
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText(/ wins!$/);
    expect(errors).toEqual([]);
  });

  test('4x4 tiles stay at least 48 px on a 375 px phone with no sideways scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await startGame(page, 'Sliding Puzzle', [{ name: 'Ann' }]);
    await page.getByRole('button', { name: /Big/ }).click();
    const boxes = await page
      .getByRole('group', { name: 'Puzzle board' })
      .getByRole('button')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    expect(boxes).toHaveLength(15);
    for (const b of boxes) expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(48);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
