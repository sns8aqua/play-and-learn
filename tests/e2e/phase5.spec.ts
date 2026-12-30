import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Test hook (e2e build only): scripted dice values, consumed one per roll. */
async function scriptDice(page: Page, values: number[]) {
  await page.addInitScript((v) => {
    (window as unknown as { __palDice: number[] }).__palDice = v;
  }, values);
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

const NAMES = ['Ann', 'Ben', 'Cy', 'Di'];

// All sixes: a lap of ladders and one snake that ends exactly on 100 after 14 rolls per player.
const SIXES = Array<number>(200).fill(6);

async function rollUntilResult(page: Page, max = 200) {
  const result = page.getByRole('region', { name: 'Result' });
  for (let i = 0; i < max && !(await result.isVisible()); i++) {
    await page
      .getByRole('button', { name: /Roll dice/ })
      .click({ timeout: 3000 })
      .catch(() => undefined);
  }
  return result;
}

test.describe('Snakes and Ladders', () => {
  for (const n of [2, 3, 4]) {
    test(`${n} players play a scripted game to a winner`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await scriptDice(page, SIXES);
      await startGame(page, 'Snakes and Ladders', NAMES.slice(0, n));
      await expect(page.getByRole('group', { name: 'Game board' })).toBeVisible();
      await expect(page.getByRole('img', { name: 'Dice not rolled yet' })).toBeVisible();

      const result = await rollUntilResult(page);
      await expect(result).toBeVisible();
      await expect(result.getByRole('heading', { level: 2 })).toContainText(/ wins!$/);
      expect(errors).toEqual([]);
    });
  }

  test('solo play finishes with no winner', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scriptDice(page, SIXES);
    await startGame(page, 'Snakes and Ladders', ['Ann']);
    const result = await rollUntilResult(page);
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');
    await expect(result).not.toContainText(/wins!|tie|draw/i);
    expect(errors).toEqual([]);
  });

  test('the roll button is disabled while a token is moving, then the turn passes', async ({
    page,
  }) => {
    await scriptDice(page, [6, 6, 6]);
    await startGame(page, 'Snakes and Ladders', ['Ann', 'Ben']);
    const roll = page.getByRole('button', { name: /Roll dice/ });
    const before = await roll.textContent();
    await roll.click();
    await expect(roll).toBeDisabled();
    await expect(page.getByRole('img', { name: 'Dice shows 6' })).toBeVisible();
    await expect(roll).toBeEnabled({ timeout: 5000 });
    expect(await roll.textContent()).not.toEqual(before); // the other player is up
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: /rolled 6/ })).toBeVisible();
  });

  test('the board is legible and fits at 375px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await scriptDice(page, SIXES);
    await startGame(page, 'Snakes and Ladders', ['Ann', 'Ben', 'Cy', 'Di']);
    const board = page.getByRole('group', { name: 'Game board' });
    const box = (await board.boundingBox())!;
    expect(box.width).toBeGreaterThan(300);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollW).toBeLessThanOrEqual(375);
    await board.screenshot({ path: 'test-results/snakes-375.png' });
  });
});
