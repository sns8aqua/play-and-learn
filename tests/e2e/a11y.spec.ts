import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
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

/** Controls a screen reader could not name: no text, aria-label, label or title. */
const unnamed = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || el.closest('[aria-hidden="true"]')) return false;
        const input = el as HTMLInputElement;
        const named =
          el.getAttribute('aria-label') ||
          el.getAttribute('aria-labelledby') ||
          el.getAttribute('title') ||
          el.textContent?.trim() ||
          (input.labels && input.labels.length > 0);
        return !named;
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );

test('every control on the main screens has an accessible name', async ({ page }) => {
  for (const path of ['/', '/settings', '/leaderboard', '/board']) {
    await page.goto(path);
    expect(await unnamed(page), path).toEqual([]);
  }
  await startGame(page, 'Memory Match', ['Ann', 'Ben']);
  expect(await unnamed(page), 'memory size picker').toEqual([]);
});

test('skip link and visible keyboard focus', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement!);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBeGreaterThanOrEqual(2);
});

test('Tic-Tac-Toe can be played with the keyboard alone', async ({ page }) => {
  const errors = trackErrors(page);
  await startGame(page, 'Tic-Tac-Toe', ['Ann', 'Ben']);
  const cell = (n: number) =>
    page.getByRole('button', {
      name: new RegExp(`^Row ${Math.floor(n / 3) + 1}, column ${(n % 3) + 1}`),
    });
  // The starting player is random: read who is up from the turn banner.
  const first = (await page.getByRole('status').first().textContent())!.includes('Ann')
    ? 'Ann'
    : 'Ben';
  const second = first === 'Ann' ? 'Ben' : 'Ann';
  await cell(0).focus();
  await page.keyboard.press('Enter');
  await expect(cell(0)).toHaveAccessibleName(new RegExp(`X by ${first}`));
  await cell(4).focus();
  await page.keyboard.press('Space');
  await expect(cell(4)).toHaveAccessibleName(new RegExp(`O by ${second}`));
  expect(errors).toEqual([]);
});

test('Memory Match can be played with the keyboard alone', async ({ page }) => {
  const errors = trackErrors(page);
  await startGame(page, 'Memory Match', ['Ann', 'Ben']);
  await page.getByRole('button', { name: /Small/ }).focus();
  await page.keyboard.press('Enter');
  const cards = page.getByRole('group', { name: 'Memory cards' }).getByRole('button');
  await cards.nth(0).focus();
  await page.keyboard.press('Enter');
  await expect(cards.nth(0)).toHaveAccessibleName(/Card 1: (?!.*face down)/);
  expect(errors).toEqual([]);
});

test('a quiz question can be answered and advanced with the keyboard', async ({ page }) => {
  const errors = trackErrors(page);
  await startGame(page, 'Trivia Battle', ['Ann']);
  const answers = page.getByRole('group', { name: 'Answers' }).getByRole('button');
  await answers.first().focus();
  await page.keyboard.press('Enter');
  const feedback = page.getByRole('region', { name: 'Answer feedback' });
  await expect(feedback).toBeVisible();
  await feedback.getByRole('button').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Question 2 of/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('players are told apart by avatar and name, not colour alone', async ({ page }) => {
  await startGame(page, 'Tic-Tac-Toe', ['Ann', 'Ben']);
  await expect(page.getByRole('list', { name: 'Scoreboard' })).toBeVisible();
  const items = await page
    .getByRole('list', { name: 'Scoreboard' })
    .getByRole('listitem')
    .allInnerTexts();
  const avatars = items.map((t) => t.match(/\p{Extended_Pictographic}/u)?.[0]);
  expect(avatars).toHaveLength(2);
  expect(new Set(avatars).size).toBe(2);
  await expect(page.getByRole('list', { name: 'Symbols' })).toContainText('Ann');
});
