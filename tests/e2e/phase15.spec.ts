import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

/** Test hook (e2e build only): game time runs this many times faster. Reactions stay real. */
async function speedUp(page: Page, speed: number) {
  await page.addInitScript((v) => {
    (window as unknown as { __palArcadeSpeed: number }).__palArcadeSpeed = v;
  }, speed);
}

async function startGame(page: Page, game: string, names: string[]) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await page.getByRole('button', { name: 'Start game' }).click();
}

/** No horizontal scrolling and every visible control at least 44 px in both directions. */
async function checkLayout(page: Page, scope: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal overflow').toBeLessThanOrEqual(0);
  const small = await page.evaluate((sel) => {
    return [...document.querySelectorAll<HTMLElement>(`${sel} button`)]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && (r.width < 44 || r.height < 44);
      })
      .map((el) => el.textContent);
  }, scope);
  expect(small, 'tap targets under 44 px').toEqual([]);
}

const result = (page: Page) => page.getByRole('region', { name: 'Result' });

test.describe('Reaction Time', () => {
  const pad = (page: Page) => page.getByRole('button', { name: /Start try|Wait|GO!|Get ready/ });

  /** One keyboard-only try: Space to start, wait for GO, a human-like pause, Space to tap. */
  async function tryOnce(page: Page, n: number) {
    await expect(pad(page)).toContainText(`Start try ${n}`);
    await expect(pad(page)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(pad(page)).toContainText('GO!');
    await page.waitForTimeout(150);
    await page.keyboard.press('Space');
    await expect(
      page
        .getByRole('listitem')
        .filter({ hasText: /\d+ ms|Too/ })
        .first()
        .or(result(page)),
    ).toBeVisible();
  }

  test('solo, keyboard only: five tries then a result with no winner', async ({ page }) => {
    const errors = trackErrors(page);
    await speedUp(page, 20);
    await startGame(page, 'Reaction Time', ['Ann']);
    for (let n = 1; n <= 5; n++) await tryOnce(page, n);
    await expect(result(page).getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');
    expect(errors).toEqual([]);
  });

  test('two players take turns; a false start is penalised', async ({ page }) => {
    const errors = trackErrors(page);
    await speedUp(page, 20);
    await startGame(page, 'Reaction Time', ['Ann', 'Ben']);
    await expect(pad(page)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(pad(page)).toContainText('Wait…');
    await page.keyboard.press('Space');
    await expect(page.getByText(/Too soon! A false start counts as 1500 ms/)).toBeVisible();
    for (let n = 2; n <= 5; n++) await tryOnce(page, n);
    await expect(page.getByText(/finished with an average of \d+ ms/)).toBeVisible();
    for (let n = 1; n <= 5; n++) await tryOnce(page, n);
    await expect(result(page).getByRole('heading', { level: 2 })).toHaveText(/wins!|tie/);
    expect(errors).toEqual([]);
  });

  test('opening the session Pause dialog voids the try in progress', async ({ page }) => {
    await speedUp(page, 1);
    await startGame(page, 'Reaction Time', ['Ann']);
    await expect(pad(page)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(pad(page)).toContainText('Wait…');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByText(/Paused, so that try did not count/)).toBeVisible();
    await expect(pad(page)).toContainText(/Start try 1|Get ready/);
  });

  test('375 px, reduced motion: pad fits, no flashing transition', async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await speedUp(page, 20);
    await startGame(page, 'Reaction Time', ['Ann']);
    await checkLayout(page, 'main');
    const box = await pad(page).boundingBox();
    expect(box!.width).toBeLessThanOrEqual(375);
    // Not a full-screen flash: the pad covers well under half of the viewport.
    expect((box!.width * box!.height) / (375 * 740)).toBeLessThan(0.5);
    const duration = await pad(page).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(duration)).toBeLessThan(0.01);
    await tryOnce(page, 1);
    expect(errors).toEqual([]);
  });
});
