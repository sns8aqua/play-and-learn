import { expect, test, type Page } from '@playwright/test';

// Uses the test-only Dummy Game, registered only in the `--mode e2e` build.

async function addGuest(page: Page, name: string) {
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Save profile & add' }).click();
}

async function playToEnd(page: Page) {
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
  for (let i = 0; i < 40; i++) {
    const draw = page.getByRole('button', { name: /^Draw for(?!.*out of turn)/ });
    if (!(await draw.count())) break;
    await draw.first().click();
  }
}

for (const n of [2, 4]) {
  test(`dummy game with ${n} players records to leaderboard and survives reload`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await page
      .getByRole('article', { name: 'Dummy Game' })
      .getByRole('button', { name: 'Play' })
      .click();
    const names = ['Ann', 'Ben', 'Cy', 'Di'].slice(0, n);
    for (const name of names) await addGuest(page, name);
    await page.getByRole('button', { name: 'Start game' }).click();

    await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
    await playToEnd(page);
    await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();

    await page.getByRole('link', { name: 'Leaderboard' }).first().click();
    const rows = page.getByRole('table').getByRole('rowheader');
    await expect(rows).toHaveCount(n);

    await page.reload();
    await expect(page.getByRole('table').getByRole('rowheader')).toHaveCount(n);
    for (const name of names) {
      await expect(
        page.getByRole('table').getByRole('rowheader', { name: new RegExp(name) }),
      ).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test('guests are not recorded; settings reset clears saved data', async ({ page }) => {
  await page.goto('/play/dummy-game');
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Gus');
  await page.getByRole('button', { name: 'Play as guest' }).click();
  await addGuest(page, 'Sam');
  await page.getByRole('button', { name: 'Start game' }).click();
  await playToEnd(page);
  await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  await expect(page.getByRole('rowheader')).toHaveCount(1);
  await expect(page.getByRole('rowheader', { name: /Sam/ })).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: /Reset all data/ }).click();
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await page.reload();
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  await expect(page.getByText('No games recorded yet')).toBeVisible();
});

test('unavailable game route shows a friendly message', async ({ page }) => {
  // Release 2 makes every registry game playable, so use an id that is not in the registry.
  // (Planned games without a load function take the same branch in PlayPage.)
  await page.goto('/play/not-a-real-game');
  await expect(page.getByText("This game isn't available")).toBeVisible();
});
