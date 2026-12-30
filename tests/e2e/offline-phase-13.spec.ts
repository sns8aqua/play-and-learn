import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// Phase 13 games, offline after the first load (their lazy chunks come from the precache).
const GAMES: OfflineGame[] = [
  {
    name: 'Sliding Puzzle',
    players: ['Una'],
    ready: async (p) => {
      await p.getByRole('button', { name: /Small/ }).click();
      await expect(p.getByRole('group', { name: 'Puzzle board' }).getByRole('button')).toHaveCount(
        8,
      );
      await p
        .getByRole('button', { name: /can slide/ })
        .first()
        .click();
      await expect(p.getByText('1 move', { exact: true })).toBeVisible();
    },
  },
  {
    name: 'Pattern Recall',
    players: ['Una'],
    ready: async (p) => {
      await p.getByRole('button', { name: 'Start my turn' }).click();
      await expect(p.getByRole('group', { name: 'Pattern tiles' }).getByRole('button')).toHaveCount(
        4, // guests default to ages 7-9
      );
    },
  },
];

test('Phase 13 games work offline after the first load', async ({ page, context }) => {
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  await context.setOffline(false);
  expect(realErrors(errors)).toEqual([]);
});
