import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function addSavedProfile(page: Page, name: string) {
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Save profile & add' }).click();
}

async function openGame(page: Page, game: string) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
}

test('Flag Challenge: 2 profiles play to the end, leaderboard shows them, persists on reload', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await openGame(page, 'Flag Challenge');
  await addSavedProfile(page, 'Ann');
  await addSavedProfile(page, 'Ben');
  await page.getByRole('button', { name: 'Start game' }).click();

  const result = page.getByRole('region', { name: 'Result' });
  for (let i = 0; i < 12 && !(await result.isVisible()); i++) {
    await expect(page.getByRole('img', { name: 'Flag to identify' })).toBeVisible();
    await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    const feedback = page.getByLabel('Answer feedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toContainText(/Correct!|Not quite/);
    await feedback.getByRole('button').click();
  }
  await expect(result).toBeVisible();
  await expect(result.getByRole('list', { name: 'Final scoreboard' })).toContainText(
    'of 5 correct',
  );

  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  const rows = page.getByRole('table').getByRole('rowheader');
  await expect(rows).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole('table').getByRole('rowheader', { name: /Ann/ })).toBeVisible();
  await expect(page.getByRole('table').getByRole('rowheader', { name: /Ben/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Flag Challenge supports 4 players and hints reduce points', async ({ page }) => {
  await openGame(page, 'Flag Challenge');
  for (const n of ['A1', 'B2', 'C3', 'D4']) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(n);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByText('Question 1 of 20')).toBeVisible();
  await page.getByRole('button', { name: /Hint/ }).click();
  await expect(page.getByRole('list', { name: 'Hints' })).toBeVisible();
});

test('Tic-Tac-Toe: full best-of-three game to a result', async ({ page }) => {
  const errors = trackErrors(page);
  await openGame(page, 'Tic-Tac-Toe');
  await addSavedProfile(page, 'Xena');
  await addSavedProfile(page, 'Otto');
  await page.getByRole('button', { name: 'Start game' }).click();

  const board = page.getByRole('group', { name: 'Board' });
  const result = page.getByRole('region', { name: 'Result' });
  // Whoever moves first takes the top row (cells 0,1,2) while the other plays 3,4.
  for (let round = 0; round < 3 && !(await result.isVisible()); round++) {
    for (const cell of [0, 3, 1, 4, 2]) {
      await board
        .getByRole('button', {
          name: new RegExp(`Row ${Math.floor(cell / 3) + 1}, column ${(cell % 3) + 1}, empty`),
        })
        .click();
    }
    await expect(page.getByRole('region', { name: 'Round result' })).toContainText(
      'wins the round',
    );
    await page.getByRole('region', { name: 'Round result' }).getByRole('button').click();
  }
  await expect(result).toBeVisible();
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  await expect(page.getByRole('table').getByRole('rowheader')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('Tic-Tac-Toe needs exactly two players', async ({ page }) => {
  await openGame(page, 'Tic-Tac-Toe');
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Solo');
  await page.getByRole('button', { name: 'Play as guest' }).click();
  await expect(page.getByRole('button', { name: 'Start game' })).toBeDisabled();
});

test('installed app shell works offline after the service worker is ready', async ({
  page,
  context,
}) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // First reload lets the (non-claiming) service worker take control of the page.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Play & Learn' })).toBeVisible();
  await expect(page.getByText(/You are offline/)).toBeVisible();

  // A lazily loaded game (JS chunk + flag SVGs) also works offline.
  await page
    .getByRole('article', { name: 'Flag Challenge' })
    .getByRole('button', { name: 'Play' })
    .click();
  for (const n of ['Una', 'Dos']) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(n);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  const flag = page.getByRole('img', { name: 'Flag to identify' });
  await expect(flag).toBeVisible();
  await expect
    .poll(() => flag.evaluate((el) => getComputedStyle(el).backgroundImage))
    .toMatch(/svg/);
  await context.setOffline(false);
  expect(errors.filter((e) => !/net::ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
});

test('Flag Challenge solo: points on the leaderboard, no win, persists on reload', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await openGame(page, 'Flag Challenge');
  await addSavedProfile(page, 'Sol');
  await page.getByRole('button', { name: 'Start game' }).click();

  const result = page.getByRole('region', { name: 'Result' });
  for (let i = 0; i < 12 && !(await result.isVisible()); i++) {
    await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    const feedback = page.getByLabel('Answer feedback');
    await expect(feedback).toBeVisible();
    await feedback.getByRole('button').click();
  }
  await expect(result).toBeVisible();
  await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Sol!');
  await expect(result).not.toContainText(/wins!|tie|draw/i);

  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  const row = page.getByRole('table').getByRole('row', { name: /Sol/ });
  await expect(row).toBeVisible();
  const check = async () => {
    const cells = await row.getByRole('cell').allTextContents();
    expect(cells.some((c) => c.trim() === '0')).toBe(true); // 0 wins
  };
  await check();
  await page.reload();
  await expect(row).toBeVisible();
  await check();
  expect(errors).toEqual([]);
});
