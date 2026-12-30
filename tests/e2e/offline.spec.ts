import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** What proves each game rendered after its lazy chunk loaded from the precache. */
const GAMES: { name: string; ready: (p: Page) => Promise<void> }[] = [
  {
    name: 'Flag Challenge',
    ready: async (p) => {
      const flag = p.getByRole('img', { name: 'Flag to identify' });
      await expect(flag).toBeVisible();
      await expect
        .poll(() => flag.evaluate((el) => getComputedStyle(el).backgroundImage))
        .toMatch(/svg/);
    },
  },
  {
    name: 'Guess the Country',
    ready: (p) => expect(p.getByRole('article', { name: 'Question' })).toBeVisible(),
  },
  {
    name: 'Trivia Battle',
    ready: (p) => expect(p.getByRole('article', { name: 'Question' })).toBeVisible(),
  },
  {
    name: 'True or False',
    ready: (p) => expect(p.getByRole('article', { name: 'Question' })).toBeVisible(),
  },
  {
    name: 'Odd One Out',
    ready: (p) => expect(p.getByRole('article', { name: 'Question' })).toBeVisible(),
  },
  {
    name: 'Tic-Tac-Toe',
    ready: (p) => expect(p.getByRole('group', { name: 'Board' })).toBeVisible(),
  },
  {
    name: 'Snakes and Ladders',
    ready: (p) => expect(p.getByRole('group', { name: 'Game board' })).toBeVisible(),
  },
  {
    name: 'Memory Match',
    ready: async (p) => {
      await p.getByRole('button', { name: /Small/ }).click();
      await expect(p.getByRole('group', { name: 'Memory cards' })).toBeVisible();
    },
  },
];

test('all eight games and the sound chunk work offline after the first load', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // lets the non-claiming service worker take control
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  for (const game of GAMES) {
    await page.goto('/');
    await expect(page.getByText(/You are offline/)).toBeVisible();
    await page
      .getByRole('article', { name: game.name })
      .getByRole('button', { name: 'Play' })
      .click();
    for (const n of ['Una', 'Dos']) {
      await page.getByRole('button', { name: /Add new player/ }).click();
      await page.getByLabel('Name').fill(n);
      await page.getByRole('button', { name: 'Play as guest' }).click();
    }
    await page.getByRole('button', { name: 'Start game' }).click();
    await game.ready(page);
  }

  // Sound is synthesised in a lazily loaded chunk that must also be precached.
  await page.goto('/settings');
  await page.getByRole('switch', { name: /Sound/ }).check();
  await page.getByRole('button', { name: 'Play a sample sound' }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        performance.getEntriesByType('resource').some((r) => r.name.includes('synth')),
      ),
    )
    .toBe(true);

  await context.setOffline(false);
  expect(errors.filter((e) => !/net::ERR_INTERNET_DISCONNECTED/.test(e))).toEqual([]);
});
