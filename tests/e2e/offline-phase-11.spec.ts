import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// Phase 11 games: their lazy chunks (engine, view and bundled content) must come from the precache.
const GAMES: OfflineGame[] = [
  {
    name: 'Word Scramble',
    ready: async (p) => {
      await expect(p.getByRole('article', { name: 'Word puzzle' })).toBeVisible();
      await expect(p.getByText(/^Scrambled letters: [A-Z]( [A-Z])+$/)).toBeAttached();
    },
  },
];

test('Phase 11 games start and play offline after the first load', async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  await page.getByRole('button', { name: 'Give up' }).click();
  await expect(page.getByLabel('Answer feedback')).toContainText('The answer is');
  await context.setOffline(false);
  expect(realErrors(errors)).toEqual([]);
});
