import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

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

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Name in the "Pass the device to X" heading. */
async function handoffName(page: Page) {
  const heading = page.getByRole('heading', { name: /^Pass the device to / });
  await expect(heading).toBeVisible();
  return ((await heading.textContent()) ?? '').replace('Pass the device to ', '');
}

test.describe('Rock Paper Scissors', () => {
  test('two players pick in secret and play a best of 3 to a winner', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startGame(page, 'Rock Paper Scissors', ['Ann', 'Ben']);
    await page.getByRole('button', { name: /Best of 3/ }).click();
    // Baseline: the page title is the only place hand names appear before anyone picks.
    const handText = () =>
      page.evaluate(() => (document.body.innerHTML.match(/rock|paper|scissors/gi) ?? []).length);
    const baseline = await handText();

    let winner = '';
    for (let round = 0; round < 3; round++) {
      const first = await handoffName(page);
      if (round === 0) winner = first;
      await page.getByRole('button', { name: `I'm ${first}, show my choice` }).click();
      await page.getByRole('button', { name: 'Paper' }).click();
      // While the device changes hands, the first pick is nowhere in the DOM.
      const second = await handoffName(page);
      expect(second).not.toBe(first);
      expect(await handText()).toBe(baseline);
      await page.getByRole('button', { name: `I'm ${second}, show my choice` }).click();
      await page.getByRole('button', { name: round === 0 ? 'Paper' : 'Rock' }).click();
      const result = page.getByRole('region', { name: 'Round result' });
      await expect(result).toContainText(round === 0 ? "It's a tie!" : `${winner} wins the round!`);
      await result.getByRole('button', { name: /Next round|See results/ }).click();
    }
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText(`${winner} wins!`);
    expect(errors).toEqual([]);
  });

  test('is keyboard-operable and fits 375 px', async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await startGame(page, 'Rock Paper Scissors', ['Ann', 'Ben']);
    await page.getByRole('button', { name: /Best of 5/ }).focus();
    await page.keyboard.press('Enter');
    for (let i = 0; i < 2; i++) {
      // The ready button takes focus on every cover screen.
      await expect(page.getByRole('button', { name: /show my choice/ })).toBeFocused();
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: 'Scissors' }).focus();
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('region', { name: 'Round result' })).toContainText("It's a tie!");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
