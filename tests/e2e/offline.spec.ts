import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// The launch games. Release 2 phases add their own `offline-<phase>.spec.ts` with the same
// helpers instead of editing this list, so parallel branches do not conflict.

/** What proves each game rendered after its lazy chunk loaded from the precache. */
const GAMES: OfflineGame[] = [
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
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);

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
  expect(realErrors(errors)).toEqual([]);
});
