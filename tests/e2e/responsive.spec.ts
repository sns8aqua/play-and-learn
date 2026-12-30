import { expect, test, type Page } from '@playwright/test';

const WIDTHS = [360, 375, 414, 768, 1024, 1280];
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of WIDTHS) {
  test(`no horizontal overflow on setup and in-game screens at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page
      .getByRole('article', { name: 'Tic-Tac-Toe' })
      .getByRole('button', { name: 'Play' })
      .click();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    for (const n of ['Ann', 'Ben']) {
      await page.getByRole('button', { name: /Add new player/ }).click();
      await page.getByLabel('Name').fill(n);
      await page.getByRole('button', { name: 'Play as guest' }).click();
    }
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Start game' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
