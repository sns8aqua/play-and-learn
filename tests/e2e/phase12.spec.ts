import { expect, test, type Page } from '@playwright/test';

// Phase 12: the computer opponent in Tic-Tac-Toe and Connect Four, Ludo, Battleship.

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function openGame(page: Page, game: string) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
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
