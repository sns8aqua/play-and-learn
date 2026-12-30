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
  {
    name: 'Whack-a-Mole',
    players: ['Una'],
    ready: async (p) => {
      await p.getByRole('button', { name: "Start Una's turn" }).click();
      await expect(p.getByRole('group', { name: 'Mole holes' })).toBeVisible();
    },
  },
  {
    name: 'Space Dodger',
    players: ['Una'],
    ready: async (p) => {
      await p.getByRole('button', { name: /Calm/ }).click();
      await expect(p.getByRole('img', { name: /Space field/ })).toBeVisible();
    },
  },
];

test('the arcade games load and start offline', async ({ page, context }) => {
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  expect(realErrors(errors)).toEqual([]);
});
