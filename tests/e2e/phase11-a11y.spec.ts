import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

async function startGame(page: Page, game: string) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Ann');
  await page.getByRole('button', { name: 'Play as guest' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
}

/** Visible controls in the game area that have no accessible name or are under 48px tall. */
const problems = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main button, main input')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .flatMap((el) => {
        const input = el as HTMLInputElement;
        const named =
          el.getAttribute('aria-label') ||
          el.textContent?.trim() ||
          (input.labels && input.labels.length > 0);
        const out: string[] = [];
        if (!named) out.push(`unnamed: ${el.outerHTML.slice(0, 80)}`);
        if (el.getBoundingClientRect().height < 48) out.push(`small: ${el.outerHTML.slice(0, 80)}`);
        return out;
      }),
  );

test('Word Scramble controls are named and at least 48px', async ({ page }) => {
  const errors = trackErrors(page);
  await startGame(page, 'Word Scramble');
  await page.getByRole('button', { name: /Hint/ }).click();
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Give up' }).click();
  expect(await problems(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('Math Sprint controls are named, 48px, and the timer is reachable with Tab', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await startGame(page, 'Math Sprint');
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: "Start Ann's round" }).press('Enter');
  await expect(page.getByLabel('Answer')).toBeFocused();
  expect(await problems(page)).toEqual([]);
  const timer = page.getByRole('timer');
  for (let i = 0; i < 20 && !(await timer.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Shift+Tab');
  }
  await expect(timer).toBeFocused();
  await expect(timer).toHaveAccessibleName(/^\d+ seconds left$/);
  expect(errors).toEqual([]);
});
