import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

/** Phase 14 party games: each lazy chunk (and the shared party-words content) loads offline. */
const GAMES: OfflineGame[] = [
  {
    name: 'Rock Paper Scissors',
    ready: async (p) => {
      await p.getByRole('button', { name: /Best of 3/ }).click();
      await expect(p.getByRole('heading', { name: /^Pass the device to / })).toBeVisible();
    },
  },
  {
    name: 'Hot Potato',
    ready: (p) => expect(p.getByRole('button', { name: /Light the fuse/ })).toBeVisible(),
  },
  {
    name: 'Charades',
    ready: async (p) => {
      await p.getByRole('button', { name: /show my choice/ }).click();
      await expect(p.getByRole('region', { name: 'Your secret word' })).toBeVisible();
    },
  },
  {
    name: 'Pictionary',
    ready: async (p) => {
      await p.getByRole('button', { name: /show my choice/ }).click();
      await p.getByRole('button', { name: /Start the timer/ }).click();
      await expect(p.getByRole('img', { name: /Drawing board/ })).toBeVisible();
    },
  },
];

test('the four party games work offline after the first load', async ({ page, context }) => {
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  await context.setOffline(false);
  expect(realErrors(errors)).toEqual([]);
});
