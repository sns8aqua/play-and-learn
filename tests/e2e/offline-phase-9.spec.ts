import { expect, test } from '@playwright/test';
import {
  goOffline,
  realErrors,
  startGamesOffline,
  trackErrors,
  type OfflineGame,
} from './helpers/offline';

// Phase 9 games offline (offline.spec.ts covers the eight launch games).
const GAMES: OfflineGame[] = [
  {
    name: 'Capital Cities',
    ready: (p) =>
      expect(p.getByRole('heading', { level: 2 })).toContainText('What is the capital of'),
  },
  {
    name: 'Continents Quiz',
    ready: (p) => expect(p.getByRole('heading', { level: 2 })).toContainText(/continent/i),
  },
  {
    name: 'Science Quiz',
    ready: (p) => expect(p.getByRole('group', { name: 'Answers' })).toBeVisible(),
  },
];

test('the Phase 9 quiz games work offline after the first load', async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await goOffline(page, context);
  await startGamesOffline(page, GAMES);
  await context.setOffline(false);
  expect(realErrors(errors)).toEqual([]);
});
