import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// Phase 15 arcade games, played offline from the precache (see helpers/offline.ts).
const GAMES: OfflineGame[] = [
  {
    name: 'Reaction Time',
    players: ['Una'],
    ready: (p) => expect(p.getByRole('button', { name: /Start try 1/ })).toBeVisible(),
  },
];

test('the arcade games load and start offline', async ({ page, context }) => {
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  expect(realErrors(errors)).toEqual([]);
});
