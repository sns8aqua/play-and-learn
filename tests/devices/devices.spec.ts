import { expect, test, type Page } from '@playwright/test';

// Exploratory pass on emulated devices: each journey must finish with a clean console and no
// horizontal overflow. Uses the e2e build (dice hook, dummy game).

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function noOverflow(page: Page) {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
}

async function start(page: Page, game: string, names: string[]) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await noOverflow(page);
  await page.getByRole('button', { name: 'Start game' }).click();
}

test('home, settings and leaderboard render without overflow or errors', async ({ page }) => {
  const errors = trackErrors(page);
  for (const path of ['/', '/settings', '/leaderboard']) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await noOverflow(page);
  }
  expect(errors).toEqual([]);
});

test('Snakes and Ladders: scripted solo game finishes', async ({ page }) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // keeps 14 animated rolls inside the timeout
  await page.addInitScript(() => {
    (window as unknown as { __palDice: number[] }).__palDice = Array<number>(200).fill(6);
  });
  await start(page, 'Snakes and Ladders', ['Ann']);
  await expect(page.getByRole('group', { name: 'Game board' })).toBeVisible();
  await noOverflow(page);
  const result = page.getByRole('region', { name: 'Result' });
  for (let i = 0; i < 100 && !(await result.isVisible()); i++) {
    await page
      .getByRole('button', { name: /Roll dice/ })
      .click({ timeout: 3000 })
      .catch(() => undefined);
  }
  await expect(result).toBeVisible();
  expect(errors).toEqual([]);
});

test('Trivia Battle: two players answer to a result', async ({ page }) => {
  const errors = trackErrors(page);
  await start(page, 'Trivia Battle', ['Ann', 'Ben']);
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Question ${i} of 10`)).toBeVisible();
    await noOverflow(page);
    await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    await page.getByLabel('Answer feedback').getByRole('button').click();
  }
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Memory Match: flip two cards, board fits the screen', async ({ page }) => {
  const errors = trackErrors(page);
  await start(page, 'Memory Match', ['Ann', 'Ben']);
  await page.getByRole('button', { name: /Huge/ }).click();
  const cards = page.getByRole('group', { name: 'Memory cards' }).getByRole('button');
  await expect(cards).toHaveCount(30);
  await noOverflow(page);
  await cards.nth(0).click();
  await cards.nth(1).click();
  await expect(page.getByRole('button', { name: /face down/ }).first()).toBeVisible();
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('Tic-Tac-Toe: a round is playable by touch or mouse', async ({ page }) => {
  const errors = trackErrors(page);
  await start(page, 'Tic-Tac-Toe', ['Xena', 'Otto']);
  const board = page.getByRole('group', { name: 'Board' });
  for (const cell of [0, 3, 1, 4, 2]) {
    await board
      .getByRole('button', {
        name: new RegExp(`Row ${Math.floor(cell / 3) + 1}, column ${(cell % 3) + 1}, empty`),
      })
      .click();
  }
  await expect(page.getByRole('region', { name: 'Round result' })).toContainText('wins the round');
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test('storage persists across a reload on this engine', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/play/dummy-game');
  for (const name of ['Ann', 'Ben']) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Save profile & add' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
  for (let i = 0; i < 40; i++) {
    const draw = page.getByRole('button', { name: /^Draw for(?!.*out of turn)/ });
    if (!(await draw.count())) break;
    await draw.first().click();
  }
  await page.goto('/leaderboard');
  await page.reload();
  await expect(page.getByRole('table').getByRole('rowheader')).toHaveCount(2);
  expect(errors).toEqual([]);
});
