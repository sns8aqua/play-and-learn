import { expect, test, type Page } from '@playwright/test';

// Release 2 platform work (Phase 12 item 1, Phase 13 item 1). Uses the e2e-only Dummy Game,
// which declares computer support and lets a bot simply draw on its turn.

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('one person plays against the computer; the computer is never on the leaderboard', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.goto('/play/dummy-game');
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Ann');
  await page.getByRole('button', { name: 'Save profile & add' }).click();
  await page.getByLabel('Play against the computer').check();
  await page.getByLabel('Computer strength').selectOption('easy');
  await page.getByRole('button', { name: 'Start game' }).click();

  const scoreboard = page.getByRole('list', { name: 'Scoreboard' });
  await expect(scoreboard).toContainText('Computer');
  // The human draws on their turns only; the computer takes its own turns.
  for (let i = 0; i < 20; i++) {
    if (await page.getByRole('region', { name: 'Result' }).count()) break;
    const mine = page.getByRole('button', { name: 'Draw for Ann', exact: true });
    if (await mine.isVisible()) await mine.click();
    // The computer is thinking, or its move just ended the game (R2-QA-2: waiting for "thinking"
    // alone failed whenever the computer's last move finished the game).
    else
      await expect(
        page
          .getByText('Computer is thinking…')
          .or(mine)
          .or(page.getByRole('region', { name: 'Result' })),
      ).toBeVisible();
    await page.waitForTimeout(300);
  }
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible({ timeout: 10_000 });

  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  const rows = page.getByRole('table').getByRole('rowheader');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Ann');
  await expect(page.getByRole('table')).not.toContainText('Computer');
  expect(errors).toEqual([]);
});

test('an old version 1 save keeps its totals after the upgrade', async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('pal:v1:history')) return;
    const profile = {
      id: 'p1',
      name: 'Old',
      avatar: '🦊',
      colour: '#ef4444',
      ageGroup: 'adult',
      createdAt: 1,
    };
    const rec = {
      id: 'r1',
      gameId: 'memory-match',
      finishedAt: Date.now() - 1000,
      metricLabel: 'Moves',
      lowerIsBetter: true,
      participants: [{ profileId: 'p1', name: 'Old', score: 6, won: false, metric: 9 }],
    };
    localStorage.setItem(
      'pal:v1:profiles',
      JSON.stringify({ state: { profiles: [profile] }, version: 1 }),
    );
    localStorage.setItem(
      'pal:v1:history',
      JSON.stringify({
        state: {
          records: [rec],
          aggregates: { p1: { wins: 4, games: 7, points: 80, bestByGame: { 'memory-match': 9 } } },
        },
        version: 1,
      }),
    );
  });
  await page.goto('/leaderboard');
  const row = page.getByRole('table').getByRole('row', { name: /Old/ });
  await expect(row).toContainText('80');
  await expect(row).toContainText('7');
  await expect(page.getByText(/damaged/)).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pal:v1:history')!));
  expect(saved.version).toBe(2);
  expect(saved.state.aggregates.p1.bestByGame).toEqual({});
  expect(errors).toEqual([]);
});
