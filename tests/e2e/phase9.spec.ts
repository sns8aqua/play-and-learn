import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

// Phase 9 quiz games: 1, 2 and 4 players with mixed difficulties, no console errors.
type Level = 'easy' | 'medium' | 'hard';
const NAMES = ['Ann', 'Ben', 'Cy', 'Di'];

/** Opens a game, adds one guest per level (with that difficulty) and starts. Returns the question count. */
async function startGame(page: Page, game: string, levels: readonly Level[], perPlayer = 5) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  const names = NAMES.slice(0, levels.length);
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  for (const [i, name] of names.entries()) {
    await page.getByLabel(`Difficulty for ${name}`).selectOption(levels[i]!);
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  return names.length * perPlayer;
}

/** Plays `total` questions with `pick`, then checks the result screen (no winner when solo). */
async function playThrough(
  page: Page,
  total: number,
  solo: boolean,
  pick: (page: Page, i: number) => Promise<void>,
) {
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText(`Question ${i} of ${total}`)).toBeVisible();
    await pick(page, i);
    const feedback = page.getByLabel('Answer feedback');
    await expect(feedback).toContainText(/Correct!|Not quite/);
    await expect(feedback).toContainText(/earns \d+ points/);
    await feedback.getByRole('button').click();
  }
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toBeVisible();
  await expect(result.getByRole('list', { name: 'Final scoreboard' })).toContainText('correct');
  if (solo) {
    await expect(result.getByRole('heading', { level: 2 })).toContainText('Great round, Ann!');
    await expect(result).not.toContainText(/wins!|tie|draw/i);
  }
}

const firstOption = (page: Page) =>
  page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();

const LINEUPS: Level[][] = [['hard'], ['easy', 'hard'], ['easy', 'medium', 'hard', 'easy']];

for (const levels of LINEUPS) {
  const n = levels.length;
  test(`Capital Cities: ${n} player(s) pick capitals, hard players type them`, async ({ page }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, 'Capital Cities', levels);
    let typed = 0;
    await playThrough(page, total, n === 1, async (p, i) => {
      await expect(p.getByRole('heading', { level: 2 })).toContainText('What is the capital of');
      const box = p.getByLabel('Type the capital');
      if (await box.isVisible()) {
        typed++;
        await expect(p.getByRole('group', { name: 'Answers' })).toHaveCount(0);
        if (i % 2 === 0) await p.getByRole('button', { name: /Hint/ }).click();
        await box.fill(i % 2 === 0 ? 'Atlantis' : 'Paris');
        await p.getByRole('button', { name: 'Submit answer' }).click();
      } else {
        await expect(p.getByRole('group', { name: 'Answers' }).getByRole('button')).toHaveCount(4);
        await firstOption(p);
      }
    });
    expect(typed).toBe(levels.filter((l) => l === 'hard').length * 5);
    expect(errors).toEqual([]);
  });
}

for (const levels of LINEUPS) {
  const n = levels.length;
  test(`Continents Quiz: ${n} player(s) pick continents, country questions show a flag`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, 'Continents Quiz', levels);
    await playThrough(page, total, n === 1, async (p) => {
      await expect(p.getByRole('heading', { level: 2 })).toContainText(/continent/i);
      await expect(p.getByRole('group', { name: 'Answers' }).getByRole('button')).toHaveCount(4);
      const flag = p.getByRole('img', { name: 'Flag of the country in the question' });
      if (await flag.count()) {
        await expect
          .poll(() => flag.evaluate((el) => getComputedStyle(el).backgroundImage))
          .toMatch(/svg/);
      }
      await firstOption(p);
    });
    expect(errors).toEqual([]);
  });
}

for (const levels of LINEUPS) {
  const n = levels.length;
  test(`Science Quiz: ${n} player(s) answer multiple choice and true/false`, async ({ page }) => {
    const errors = trackErrors(page);
    const total = await startGame(page, 'Science Quiz', levels);
    const kinds = new Set<number>();
    await playThrough(page, total, n === 1, async (p) => {
      const options = p.getByRole('group', { name: 'Answers' }).getByRole('button');
      await expect(options.first()).toBeVisible();
      const count = await options.count();
      expect([2, 4]).toContain(count);
      kinds.add(count);
      await options.last().click();
    });
    if (n === 4) expect(kinds.size).toBe(2); // 20 questions: both kinds come up
    expect(errors).toEqual([]);
  });
}
