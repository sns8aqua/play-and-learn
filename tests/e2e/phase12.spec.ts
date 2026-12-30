import { expect, test, type Page } from '@playwright/test';

// Phase 12: the computer opponent in Tic-Tac-Toe and Connect Four, Ludo, Battleship.

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function addGuests(page: Page, names: string[]) {
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
}

async function openGame(page: Page, game: string) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
}

async function startGame(page: Page, game: string, names: string[]) {
  await openGame(page, game);
  await addGuests(page, names);
  await page.getByRole('button', { name: 'Start game' }).click();
}

/** One saved profile against the computer at `level`. */
async function startAgainstComputer(page: Page, game: string, level: string) {
  await openGame(page, game);
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Ann');
  await page.getByRole('button', { name: 'Save profile & add' }).click();
  await page.getByLabel('Play against the computer').check();
  await page.getByLabel('Computer strength').selectOption(level);
  await page.getByRole('button', { name: 'Start game' }).click();
}

async function expectComputerNotOnLeaderboard(page: Page) {
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  const rows = page.getByRole('table').getByRole('rowheader');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Ann');
  await expect(page.getByRole('table')).not.toContainText('Computer');
}

const result = (page: Page) => page.getByRole('region', { name: 'Result', exact: true });

test.describe('Tic-Tac-Toe against the computer', () => {
  test('one person plays a whole game against the hard computer', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startAgainstComputer(page, 'Tic-Tac-Toe', 'hard');
    await expect(page.getByRole('list', { name: 'Scoreboard' })).toContainText('Computer');
    const board = page.getByRole('group', { name: 'Board' });
    const empty = board.getByRole('button', { name: /empty$/ });
    for (let i = 0; i < 80 && !(await result(page).isVisible()); i++) {
      const next = page.getByRole('region', { name: 'Round result' }).getByRole('button');
      if (await next.isVisible()) await next.click();
      else if (await page.getByText("Ann's turn").isVisible()) {
        const cell = empty.first();
        if (await cell.isEnabled()) await cell.click();
      } else await page.waitForTimeout(200);
    }
    await expect(result(page)).toBeVisible();
    // Hard never loses: the human cannot have won the game.
    await expect(result(page).getByRole('heading', { level: 2 })).not.toHaveText('Ann wins!');
    await expectComputerNotOnLeaderboard(page);
    expect(errors).toEqual([]);
  });
});

test.describe('Connect Four', () => {
  const column = (page: Page, n: number) =>
    page
      .getByRole('group', { name: 'Board' })
      .getByRole('button', { name: new RegExp(`^Column ${n},`) });

  test('a whole best-of-three game played with the keyboard alone', async ({ page }) => {
    const errors = trackErrors(page);
    await startGame(page, 'Connect Four', ['Ann', 'Ben']);
    await expect(page.getByRole('list', { name: 'Discs' })).toContainText('Star =');
    /** Moves focus to column `n` with Home and arrow keys, then drops with Enter or Space. */
    const dropWithKeys = async (n: number, key: 'Enter' | 'Space') => {
      await page.keyboard.press('Home');
      for (let i = 1; i < n; i++) await page.keyboard.press('ArrowRight');
      await expect(column(page, n)).toBeFocused();
      await page.keyboard.press(key);
    };
    await column(page, 1).focus();
    // The round's starter stacks four in column 1 while the other player answers in column 2.
    for (let round = 1; round <= 3 && !(await result(page).isVisible()); round++) {
      for (const n of [1, 2, 1, 2, 1, 2, 1]) await dropWithKeys(n, n === 1 ? 'Enter' : 'Space');
      const roundResult = page.getByRole('region', { name: 'Round result' });
      await expect(roundResult).toContainText('wins the round');
      await expect(page.locator('[data-win]')).toHaveCount(4);
      const next = roundResult.getByRole('button');
      await next.focus();
      await page.keyboard.press('Enter');
      if (round < 3 && !(await result(page).isVisible())) await column(page, 1).focus();
    }
    await expect(result(page)).toBeVisible();
    await expect(result(page).getByRole('heading', { level: 2 })).toHaveText(/ wins!$/);
    expect(errors).toEqual([]);
  });

  test('one person plays against the computer, which is never recorded', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startAgainstComputer(page, 'Connect Four', 'medium');
    let sawThinking = false;
    for (let i = 0; i < 200 && !(await result(page).isVisible()); i++) {
      const next = page.getByRole('region', { name: 'Round result' }).getByRole('button');
      if (await next.isVisible()) await next.click();
      else if (await page.getByText("Ann's turn").isVisible()) {
        const open = page
          .getByRole('group', { name: 'Board' })
          .locator('button:not([aria-disabled="true"])');
        if ((await open.count()) > 0) await open.nth(i % (await open.count())).click();
      } else {
        sawThinking ||= await page.getByText('Computer is thinking…').isVisible();
        await page.waitForTimeout(150);
      }
    }
    expect(sawThinking).toBe(true);
    await expect(result(page)).toBeVisible();
    await expectComputerNotOnLeaderboard(page);
    expect(errors).toEqual([]);
  });

  test('the board is legible at 375px and every column is a 48px target', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await startGame(page, 'Connect Four', ['Ann', 'Ben']);
    const board = page.getByRole('group', { name: 'Board' });
    const box = (await board.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    for (let n = 1; n <= 7; n++) {
      const c = (await column(page, n).boundingBox())!;
      expect(c.width).toBeGreaterThanOrEqual(48);
      expect(c.height).toBeGreaterThanOrEqual(48);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    await column(page, 4).click();
    await expect(board.locator('[data-owner]:not([data-owner=""])')).toHaveCount(1);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'test-results/connect-four-375.png', fullPage: true });
  });
});
