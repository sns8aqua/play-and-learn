import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// Phase 12 games, started offline from the precache (see helpers/offline.ts).
const GAMES: OfflineGame[] = [
  {
    name: 'Connect Four',
    ready: (p) => expect(p.getByRole('group', { name: 'Board' })).toBeVisible(),
  },
  {
    name: 'Ludo',
    ready: (p) => expect(p.getByRole('group', { name: 'Ludo board' })).toBeVisible(),
  },
  {
    name: 'Battleship',
    ready: (p) => expect(p.getByRole('region', { name: 'Choose the fleet' })).toBeVisible(),
  },
];

test('the Phase 12 games work offline after the first load', async ({ page, context }) => {
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  await context.setOffline(false);
  expect(realErrors(errors)).toEqual([]);
});
