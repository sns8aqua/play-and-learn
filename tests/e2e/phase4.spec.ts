import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const LEVELS = ['easy', 'medium', 'hard', 'easy'] as const;

/** Opens a game, adds `n` guests with mixed difficulties and starts. */
async function startGame(page: Page, game: string, n: number, perPlayer = 5) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  const names = ['Ann', 'Ben', 'Cy', 'Di'].slice(0, n);
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  for (const [i, name] of names.entries()) {
    await page.getByLabel(`Difficulty for ${name}`).selectOption(LEVELS[i]!);
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  return names.length * perPlayer;
}

/** Plays `total` questions, picking `pick(page)` each time, and checks the result screen. */
async function playThrough(page: Page, total: number, pick: (page: Page) => Promise<void>) {
  const result = page.getByRole('region', { name: 'Result' });
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText(`Question ${i} of ${total}`)).toBeVisible();
    await pick(page);
    const feedback = page.getByLabel('Answer feedback');
    await expect(feedback).toContainText(/Correct!|Not quite/);
    await expect(feedback).toContainText(/earns \d+ points/);
    await feedback.getByRole('button').click();
  }
  await expect(result).toBeVisible();
  await expect(result.getByRole('list', { name: 'Final scoreboard' })).toContainText('correct');
}

const firstAnswer = (page: Page) =>
  page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();

for (const n of [2, 4]) {
  test(`Trivia Battle: ${n} players with mixed difficulties play to a result`, async ({ page }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, 'Trivia Battle', n);
    await playThrough(page, total, firstAnswer);
    expect(errors).toEqual([]);
  });

  test(`True or False: ${n} players with mixed difficulties play to a result`, async ({ page }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, 'True or False', n);
    await playThrough(page, total, async (p) => {
      await expect(p.getByRole('group', { name: 'Answers' }).getByRole('button')).toHaveCount(2);
      await p.getByRole('button', { name: 'True', exact: false }).first().click();
    });
    expect(errors).toEqual([]);
  });

  test(`Guess the Country: ${n} players use hints, options and typed answers`, async ({ page }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, 'Guess the Country', n, 4);
    let i = 0;
    await playThrough(page, total, async (p) => {
      i++;
      if (i % 3 === 0) {
        await p.getByRole('button', { name: /Hint/ }).click();
        await expect(p.getByRole('list', { name: 'Hints' })).toBeVisible();
      }
      if (i % 2 === 0) {
        await p.getByLabel('Or type the country').fill('Atlantis');
        await p.getByRole('button', { name: 'Submit answer' }).click();
      } else {
        await firstAnswer(p);
      }
    });
    expect(errors).toEqual([]);
  });
}

for (const [game, perPlayer] of [
  ['Trivia Battle', 5],
  ['True or False', 5],
  ['Guess the Country', 4],
] as const) {
  test(`${game}: solo play reaches a result without a winner`, async ({ page }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, game, 1, perPlayer);
    await playThrough(page, total, async (p) => {
      await p.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    });
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toContainText('Great round, Ann!');
    await expect(result).not.toContainText(/wins!|tie|draw/i);
    expect(errors).toEqual([]);
  });
}
