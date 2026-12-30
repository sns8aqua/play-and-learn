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

// ---------------------------------------------------------------- Pattern Recall

const tiles = (page: Page) => page.getByRole('group', { name: 'Pattern tiles' });
const tile = (page: Page, name: string) => tiles(page).getByRole('button', { name, exact: true });

/** Reduced motion: reads the numbered pattern, says "I'm ready" and repeats it with the keyboard. */
async function repeatShownPattern(page: Page) {
  const items = await page
    .getByRole('list', { name: 'Pattern order' })
    .getByRole('listitem')
    .allTextContents();
  const names = items.map((t) => t.replace(/^\d+\.\s*/, ''));
  await page.getByRole('button', { name: "I'm ready" }).click();
  // Keyboard path: focus each tile and press Enter (the wrong press below uses a click).
  for (const name of names) await tile(page, name).press('Enter');
  return names;
}

/** Starts a turn, repeats `rounds` patterns correctly, then presses a wrong tile. */
async function playRecallTurn(page: Page, rounds: number, firstLength: number, tileCount: number) {
  await page.getByRole('button', { name: 'Start my turn' }).click();
  await expect(tiles(page).getByRole('button')).toHaveCount(tileCount);
  for (let r = 0; r < rounds; r++) {
    const names = await repeatShownPattern(page);
    expect(names).toHaveLength(firstLength + r);
  }
  const items = page.getByRole('list', { name: 'Pattern order' }).getByRole('listitem');
  await expect(items).toHaveCount(firstLength + rounds);
  const next = (await items.first().textContent())!.replace(/^\d+\.\s*/, '');
  await page.getByRole('button', { name: "I'm ready" }).click();
  const all = await tiles(page).getByRole('button').allTextContents();
  await tile(
    page,
    all.find((n) => n !== next)!,
  ).click();
}

test.describe('Pattern Recall', () => {
  test('two ages: 4 tiles from 1 for a young player, 6 from 2 for an adult; longest wins', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startGame(page, 'Pattern Recall', [
      { name: 'Kit', age: '4-6' },
      { name: 'Max', age: 'adult' },
    ]);
    for (let turn = 0; turn < 2; turn++) {
      const heading = await page.getByRole('heading', { name: /get ready!$/ }).textContent();
      const kid = heading!.startsWith('Kit');
      // Kit repeats 1, 2 and 3 tiles; Max repeats 2.
      await playRecallTurn(page, kid ? 3 : 1, kid ? 1 : 2, kid ? 4 : 6);
    }
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Kit wins!');
    expect(errors).toEqual([]);
  });

  test('solo: the longest sequence is the per-game best, with no variant', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startGame(page, 'Pattern Recall', [{ name: 'Sol', saved: true, age: '13+' }]);
    await playRecallTurn(page, 2, 2, 6); // repeats 2 and 3 tiles
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Sol!');
    await page.getByRole('link', { name: 'Leaderboard' }).first().click();
    await page.getByLabel('Game', { exact: true }).selectOption({ label: 'Pattern Recall' });
    await expect(page.getByLabel('Variant')).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Longest sequence' })).toBeVisible();
    const row = page.getByRole('table').getByRole('row', { name: /Sol/ });
    await expect(row.getByRole('cell').last()).toHaveText('3');
    expect(errors).toEqual([]);
  });

  test('full motion: tiles flash at most 3 times per second, then the player repeats', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await startGame(page, 'Pattern Recall', [{ name: 'Fay', age: 'adult' }]);
    // Records every tile that lights up, with a timestamp, from before the first flash.
    await page.evaluate(() => {
      const w = window as unknown as { __lit: { name: string; t: number }[] };
      w.__lit = [];
      new MutationObserver((records) => {
        for (const r of records) {
          const el = r.target as HTMLElement;
          if (el.dataset.lit === 'true') {
            w.__lit.push({ name: el.textContent!.trim(), t: performance.now() });
          }
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['data-lit'], subtree: true });
    });
    await page.getByRole('button', { name: 'Start my turn' }).click();
    await expect(page.getByText('Watch the pattern: 2 tiles.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Pattern order' })).toHaveCount(0);
    await expect(page.getByText('Your turn: tile 1 of 2.')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-lit="true"]')).toHaveCount(0);
    const lit = await page.evaluate(
      () => (window as unknown as { __lit: { name: string; t: number }[] }).__lit,
    );
    expect(lit).toHaveLength(2);
    for (const a of lit) {
      expect(lit.filter((b) => b.t >= a.t && b.t < a.t + 1000).length).toBeLessThanOrEqual(3);
    }
    for (const { name } of lit) await tile(page, name).click();
    await expect(page.getByText('Well done! Watch the pattern: 3 tiles.')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('six tiles stay large on a 375 px phone with no sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startGame(page, 'Pattern Recall', [{ name: 'Ann', age: 'adult' }]);
    await page.getByRole('button', { name: 'Start my turn' }).click();
    const boxes = await tiles(page)
      .getByRole('button')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    expect(boxes).toHaveLength(6);
    for (const b of boxes) expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(48);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
