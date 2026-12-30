import { expect, test } from '@playwright/test';

const ROUTES = [
  ['/', 'Play & Learn'],
  ['/geography', 'Geography Explorer'],
  ['/general', 'General Knowledge'],
  ['/board', 'Board Games'],
  ['/brain', 'Brain Games'],
  ['/party', 'Party Games'],
  ['/arcade', 'Arcade'],
  ['/leaderboard', 'Leaderboard'],
  ['/settings', 'Settings'],
] as const;

for (const [path, heading] of ROUTES) {
  test(`route ${path} renders without console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

for (const width of [375, 1280]) {
  test(`home has no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('mobile menu opens, navigates and closes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Open menu' });
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
  // The page behind the menu does not scroll while it is open.
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
  await menu
    .getByRole('navigation', { name: 'Main mobile' })
    .getByRole('link', { name: 'Arcade' })
    .click();
  await expect(page).toHaveURL(/\/arcade$/);
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');

  await button.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});
