import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// Phase 10: Map Explorer's lazy chunk (engine, view and the bundled world map) loads from the
// precache. Separate from offline.spec.ts so parallel phases do not conflict.
const GAMES: OfflineGame[] = [
  {
    name: 'Map Explorer',
    players: ['Una'],
    ready: async (p) => {
      await expect(p.getByRole('group', { name: /^World map/ })).toBeVisible();
      // The whole map is there: every country path drawn, then answer through the list.
      await expect.poll(() => p.locator('svg path[data-code]').count()).toBeGreaterThan(200);
      await p.getByLabel('Or type the country name').fill('Brazil');
      await p
        .getByRole('list', { name: 'Matching countries' })
        .getByRole('button', { name: 'Brazil', exact: true })
        .click();
      await expect(p.getByRole('region', { name: 'Answer feedback' })).toBeVisible();
    },
  },
];

test('Map Explorer and its world map work offline after the first load', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  await context.setOffline(false);
  expect(realErrors(errors)).toEqual([]);
});
