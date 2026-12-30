import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

/** Test hook (e2e build only): every Math Sprint round lasts this many seconds. */
const ROUND = 4;
test.beforeEach(async ({ page }) => {
  await page.addInitScript((s) => {
    (window as unknown as { __palRoundSeconds: number }).__palRoundSeconds = s;
  }, ROUND);
});

/** Works out the shown sum ("(7 × 8) + 3 = ?") without trusting the app. */
function solve(text: string): number {
  const tokens = text
    .replace('= ?', '')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .match(/\d+|[-+*/()]/g)!;
  let i = 0;
  const factor = (): number => {
    const t = tokens[i++]!;
    if (t !== '(') return Number(t);
    const v = sum();
    i++;
    return v;
  };
  const product = (): number => {
    let v = factor();
    while (tokens[i] === '*' || tokens[i] === '/')
      v = tokens[i++] === '*' ? v * factor() : v / factor();
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-')
      v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  };
  return sum();
}

const sumText = async (page: Page) =>
  (await page.getByRole('region', { name: 'Sprint round' }).getByRole('heading').textContent())!;

async function setup(page: Page, players: { name: string; level: string; save?: boolean }[]) {
  await page.goto('/');
  await page
    .getByRole('article', { name: 'Math Sprint' })
    .getByRole('button', { name: 'Play' })
    .click();
  for (const p of players) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(p.name);
    await page
      .getByRole('button', { name: p.save ? 'Save profile & add' : 'Play as guest' })
      .click();
  }
  for (const p of players) await page.getByLabel(`Difficulty for ${p.name}`).selectOption(p.level);
  await page.getByRole('button', { name: 'Start game' }).click();
}

/** Answers `right` sums correctly and `wrong` incorrectly with the keyboard, then waits for the end. */
async function playRound(page: Page, name: string, right: number, wrong = 0) {
  await expect(page.getByRole('heading', { name: `${name}, get ready!` })).toBeVisible();
  await page.getByRole('button', { name: `Start ${name}'s round` }).press('Enter');
  const box = page.getByLabel('Answer');
  await expect(box).toBeFocused();
  await expect(page.getByRole('timer')).toHaveAccessibleName(`${ROUND} seconds left`);
  for (let i = 0; i < right + wrong; i++) {
    const answer = solve(await sumText(page));
    await page.keyboard.type(String(i < right ? answer : answer + 1));
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('sprint-feedback')).toContainText(
      i < right ? 'Correct!' : 'Not quite.',
    );
  }
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByTestId('sprint-feedback')).toContainText('Skipped.');
  await expect(box).toBeFocused();
}

test('Math Sprint: 2 players take timed turns; points follow the level of each sum', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await setup(page, [
    { name: 'Ann', level: 'easy' },
    { name: 'Ben', level: 'hard' },
  ]);
  // The platform picks who starts.
  const ready = page.getByRole('heading', { name: /, get ready!$/ });
  const first = (await ready.textContent())!.replace(', get ready!', '');
  const second = first === 'Ann' ? 'Ben' : 'Ann';
  await expect(page.getByText(`Round 1 of 2 · ${first}'s turn`)).toBeVisible();
  await playRound(page, first, 1, 1);
  await expect(page.getByRole('status').filter({ hasText: 'Time is up!' })).toHaveText(
    `Time is up! ${first} got 1 correct.`,
    { timeout: (ROUND + 3) * 1000 },
  );
  await expect(page.getByText(`Round 2 of 2 · ${second}'s turn`)).toBeVisible();
  await playRound(page, second, 2);
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toBeVisible({ timeout: (ROUND + 3) * 1000 });
  // Easy sums score 10, hard ones 30: Ben (hard) wins with 1 or 2 correct against Ann's easy ones.
  await expect(result.getByRole('heading', { level: 2 })).toHaveText('Ben wins!');
  await expect(result).toContainText('1 of 2 correct');
  await expect(result).toContainText('2 of 2 correct');
  expect(errors).toEqual([]);
});

test('Math Sprint: solo saved profile records correct answers on the leaderboard', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(page, [{ name: 'Zoe', level: 'medium', save: true }]);
  await page.getByRole('button', { name: "Start Zoe's round" }).click();
  // Reduced motion: the countdown bar does not animate.
  const bar = page.locator('[role="timer"] + div > div');
  await expect
    .poll(() => bar.evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration)))
    .toBeLessThan(0.01);
  for (let i = 0; i < 3; i++) {
    await page.getByLabel('Answer').fill(String(solve(await sumText(page))));
    await page.getByRole('button', { name: 'Check' }).click();
  }
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Zoe!', {
    timeout: (ROUND + 3) * 1000,
  });
  await expect(result).toContainText('3 of 3 correct');
  await expect(result).toContainText('60'); // 3 x medium 20 points

  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  await page
    .getByRole('combobox', { name: 'Game', exact: true })
    .selectOption({ label: 'Math Sprint' });
  await page.reload();
  await page
    .getByRole('combobox', { name: 'Game', exact: true })
    .selectOption({ label: 'Math Sprint' });
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader', { name: 'Correct answers' })).toBeVisible();
  await expect(table.getByRole('row', { name: /Zoe/ })).toContainText('3');
  expect(errors).toEqual([]);
});
