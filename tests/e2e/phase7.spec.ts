import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

// Phase 7 platform journeys: backup/restore, reset-with-confirm, corrupted storage, persistence.
// Uses the test-only Dummy Game (registered in the `--mode e2e` build) for a fast recorded game.

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function playSavedGame(page: Page, names: string[]) {
  await page.goto('/play/dummy-game');
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Save profile & add' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
  for (let i = 0; i < 40; i++) {
    const draw = page.getByRole('button', { name: /^Draw for(?!.*out of turn)/ });
    if (!(await draw.count())) break;
    await draw.first().click();
  }
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
}

async function leaderboardNames(page: Page) {
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  return page.getByRole('table').getByRole('rowheader');
}

test('backup export, reset, then restore brings the leaderboard back', async ({ page }, info) => {
  const errors = trackErrors(page);
  await playSavedGame(page, ['Ann', 'Ben']);
  await page.getByRole('link', { name: 'Settings' }).first().click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const file = info.outputPath('backup.json');
  await (await download).saveAs(file);
  const backup = JSON.parse(await readFile(file, 'utf8')) as { profiles: unknown[] };
  expect(backup.profiles).toHaveLength(2);

  await page.getByRole('button', { name: /Reset all data/ }).click();
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await expect(page.getByText('All data was erased.')).toBeVisible();
  await expect(await leaderboardNames(page)).toHaveCount(0);

  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByLabel('Backup file').setInputFiles(file);
  await page.getByRole('button', { name: 'Replace data' }).click();
  await expect(page.getByText('Backup restored.')).toBeVisible();

  const rows = await leaderboardNames(page);
  await expect(rows).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole('table').getByRole('rowheader')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('an invalid backup file is rejected and nothing changes', async ({ page }, info) => {
  const errors = trackErrors(page);
  await playSavedGame(page, ['Ann', 'Ben']);
  await page.getByRole('link', { name: 'Settings' }).first().click();
  const bad = info.outputPath('bad.json');
  await writeFile(bad, '{"not":"a backup"}');
  await page.getByLabel('Backup file').setInputFiles(bad);
  await expect(page.getByRole('alert')).toContainText('Nothing was changed');
  await expect(page.getByRole('button', { name: 'Replace data' })).toHaveCount(0);
  await expect(await leaderboardNames(page)).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('reset asks first: cancel keeps the data, confirm erases it', async ({ page }) => {
  const errors = trackErrors(page);
  await playSavedGame(page, ['Ann', 'Ben']);
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: /Reset all data/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Erase everything?');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(await leaderboardNames(page)).toHaveCount(2);

  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: /Reset all data/ }).click();
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await page.reload();
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  await expect(page.getByText('No games recorded yet')).toBeVisible();
  expect(errors).toEqual([]);
});

test('corrupted storage is quarantined, the app starts fresh and says so', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('pal:v1:profiles', '{not json');
    localStorage.setItem('pal:v1:history', JSON.stringify({ state: { records: 7 }, version: 1 }));
  });
  await page.reload();
  await expect(page.getByText(/saved data was damaged/).first()).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => k.startsWith('pal:corrupt:')).length).toBeGreaterThanOrEqual(1);
  // The app is usable: a fresh game can still be recorded after recovery.
  await playSavedGame(page, ['Zed', 'Yan']);
  await expect(await leaderboardNames(page)).toHaveCount(2);
  await expect(page.getByRole('main')).toBeVisible();
  // Expected console noise is none: corruption is handled, not thrown.
  expect(errors).toEqual([]);
});

test('QA-1: the result screen fits a 375px phone with the longest player names', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/play/dummy-game');
  for (const name of ['WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWV']) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
  for (let i = 0; i < 40; i++) {
    const draw = page.getByRole('button', { name: /^Draw for(?!.*out of turn)/ });
    if (!(await draw.count())) break;
    await draw.first().click();
  }
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('QA-2: the turn banner wraps long names inside a 375px screen', async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/play/dummy-game');
  for (const name of ['WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWV']) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  const banner = page
    .getByRole('status')
    .filter({ hasText: /'s turn$/ })
    .locator('span')
    .last();
  await expect(banner).toBeVisible();
  // Wait out the slide-in so the box is measured at rest.
  await expect
    .poll(async () => (await banner.boundingBox())!.x + (await banner.boundingBox())!.width)
    .toBeLessThanOrEqual(375);
  expect(errors).toEqual([]);
});

test('QA-3: the Tic-Tac-Toe symbol legend wraps long names inside a 375px screen', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/play/tic-tac-toe');
  for (const name of ['WWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWWWV']) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  const items = page.getByRole('list', { name: 'Symbols' }).getByRole('listitem');
  await expect(items).toHaveCount(2);
  for (const i of [0, 1]) {
    await expect
      .poll(async () => {
        const b = (await items.nth(i).boundingBox())!;
        return b.x + b.width;
      })
      .toBeLessThanOrEqual(375);
  }
  expect(errors).toEqual([]);
});
