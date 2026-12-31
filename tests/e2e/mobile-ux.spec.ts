import { expect, test, type Locator, type Page } from '@playwright/test';

// iPhone 13 viewport: the game screen must work without scrolling (R2-UX-3).
const PHONE = { width: 390, height: 664 };

async function inViewport(el: Locator) {
  const box = (await el.boundingBox())!;
  return box.y >= 0 && box.y + box.height <= PHONE.height;
}

async function startFlagChallenge(page: Page, names: string[]) {
  await page.setViewportSize(PHONE);
  await page.goto('/play/flag-challenge');
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Save profile & add' }).click();
  }
  // Start sits at the bottom of a long setup page, so the page is scrolled when it is pressed.
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
}

test('a 4-player game fits a phone: controls and all four answers without scrolling', async ({
  page,
}) => {
  await startFlagChallenge(page, ['Alexandrina Wolf', 'Maximilian Stone', 'Mia', 'Leo']);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // The app bar gives way to the game's own controls.
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(0);
  for (const name of ['Pause', 'Restart', 'Exit']) {
    expect(await inViewport(page.getByRole('button', { name, exact: true }))).toBe(true);
  }
  const answers = page.getByRole('group', { name: 'Answers' }).getByRole('button');
  await expect(answers).toHaveCount(4);
  for (const a of await answers.all()) expect(await inViewport(a)).toBe(true);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // After answering, the verdict's Next button is brought into view.
  await answers.first().click();
  const next = page.getByRole('button', { name: 'Next player' });
  await expect(next).toBeVisible();
  await expect.poll(() => inViewport(next)).toBe(true);

  // Leaving the game brings the app bar back.
  await page.getByRole('button', { name: 'Exit', exact: true }).click();
  await page.getByRole('button', { name: 'Leave game' }).click();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
});

test('settings switches are drawn switches that toggle by tap', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/settings');
  const sound = page.getByRole('switch', { name: /Sound/ });
  await expect(sound).not.toBeChecked();
  // The visible switch is a 56x32 track, not a bare native checkbox.
  const box = (await sound.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(56);
  expect(box.height).toBeGreaterThanOrEqual(32);
  await sound.click();
  await expect(sound).toBeChecked();
  await page.getByText('Read aloud', { exact: true }).click();
  await expect(page.getByRole('switch', { name: /Read aloud/ })).toBeChecked();
});

test('Smaller text shrinks the page but keeps 16px text boxes and 44px targets', async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto('/settings');
  const rootPx = () =>
    page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  expect(await rootPx()).toBe(16);
  await page.getByText('Smaller', { exact: true }).click();
  expect(await rootPx()).toBe(14);
  await page.reload();
  expect(await rootPx()).toBe(14);

  // Every control on Settings still has a 44px target.
  const small = await page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLElement>('main button, main select, main [role="switch"]')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height < 44).length,
  );
  expect(small).toBe(0);

  // iPhones zoom into text boxes under 16px.
  await page.goto('/play/flag-challenge');
  await page.getByRole('button', { name: /Add new player/ }).click();
  const box = await page
    .getByLabel('Name')
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(box).toBeGreaterThanOrEqual(16);

  await page.goto('/settings');
  await page.getByText('Bigger', { exact: true }).click();
  expect(await rootPx()).toBe(18);
});

test('the add-player form fits a phone with Save in view', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/play/flag-challenge');
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Pia');
  expect(await inViewport(page.getByRole('button', { name: 'Save profile & add' }))).toBe(true);
  // Avatar and colour are one tap away.
  await expect(page.getByRole('radiogroup', { name: 'Avatar' })).toBeHidden();
  await page.getByText('Avatar and colour').click();
  await expect(page.getByRole('radiogroup', { name: 'Avatar' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Colour' })).toBeVisible();
});

test('Home offers Play again for a game just played', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Play again' })).toHaveCount(0);
  await startFlagChallenge(page, ['Pia']);
  await page.getByRole('button', { name: 'Exit', exact: true }).click();
  await page.getByRole('button', { name: 'Leave game' }).click();
  await expect(page).toHaveURL(/\/$/);
  const again = page.getByRole('link', { name: 'Play Flag Challenge again' });
  await expect(again).toBeVisible();
  await page.screenshot({ path: 'test-results/play-again.png' });
  await again.click();
  await expect(page).toHaveURL(/\/play\/flag-challenge$/);
  await expect(page.getByRole('button', { name: /Add new player/ })).toBeVisible();
});
