import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

/** Solves a scramble from the bank itself: any word with the same letters is an accepted answer. */
const key = (w: string) => [...w.toLowerCase()].sort().join('');
const WORDS = new Map<string, string>();
for (const name of readdirSync('content/word-scramble')) {
  const file = JSON.parse(readFileSync(`content/word-scramble/${name}`, 'utf8')) as {
    items: { word: string }[];
  };
  for (const { word } of file.items) WORDS.set(key(word), word);
}

async function startGame(page: Page, names: string[], levels: string[]) {
  await page.goto('/');
  await page
    .getByRole('article', { name: 'Word Scramble' })
    .getByRole('button', { name: 'Play' })
    .click();
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  for (const [i, name] of names.entries()) {
    await page.getByLabel(`Difficulty for ${name}`).selectOption(levels[i]!);
  }
  await page.getByRole('button', { name: 'Start game' }).click();
}

async function solve(page: Page): Promise<string> {
  const text = await page.getByText(/^Scrambled letters:/).textContent();
  const letters = text!.replace('Scrambled letters:', '').replace(/\s/g, '');
  const word = WORDS.get(key(letters));
  expect(word, letters).toBeTruthy();
  expect(letters.toLowerCase()).not.toBe(word);
  return word!;
}

async function typeWord(page: Page, text: string) {
  await page.getByLabel('Type the word').fill(text);
  await page.getByRole('button', { name: 'Submit answer' }).click();
}

test('Word Scramble: 2 players use typed answers, hints and give up, then see the result', async ({
  page,
}) => {
  const errors = trackErrors(page);
  await startGame(page, ['Ann', 'Ben'], ['easy', 'hard']);
  const total = 10;
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText(new RegExp(`^Word ${i} of ${total}`))).toBeVisible();
    const word = await solve(page);
    const feedback = page.getByLabel('Answer feedback');
    if (i % 4 === 1) {
      await typeWord(page, `  ${word.toUpperCase()} `);
      await expect(feedback).toContainText('Correct!');
    } else if (i % 4 === 2) {
      await page.getByRole('button', { name: /Hint/ }).click();
      await expect(page.getByRole('list', { name: 'Hints' })).toContainText(
        `starts with "${word[0]!.toUpperCase()}"`,
      );
      await page.getByRole('button', { name: /Hint/ }).click();
      await expect(page.getByRole('list', { name: 'Hints' })).toContainText('Clue:');
      await expect(page.getByRole('button', { name: /Hint/ })).toHaveCount(0);
      await typeWord(page, word);
      await expect(feedback).toContainText('Correct!');
    } else if (i % 4 === 3) {
      await page.getByRole('button', { name: 'Give up' }).click();
      await expect(feedback).toContainText(`The answer is ${word.toUpperCase()}`);
    } else {
      await typeWord(page, 'qqqq');
      await expect(feedback).toContainText('Not quite');
    }
    await feedback.getByRole('button').click();
  }
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result).toBeVisible();
  await expect(result.getByRole('list', { name: 'Final scoreboard' })).toContainText('correct');
  expect(errors).toEqual([]);
});

test('Word Scramble: solo play is keyboard friendly and ends with no winner', async ({ page }) => {
  const errors = trackErrors(page);
  await startGame(page, ['Ann'], ['medium']);
  for (let i = 1; i <= 5; i++) {
    const word = await solve(page);
    const box = page.getByLabel('Type the word');
    await box.focus();
    await page.keyboard.type(word);
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Answer feedback')).toContainText('Correct!');
    await page.getByLabel('Answer feedback').getByRole('button').press('Enter');
  }
  const result = page.getByRole('region', { name: 'Result' });
  await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');
  await expect(result).toContainText('5 of 5 correct');
  await expect(result).toContainText('100');
  expect(errors).toEqual([]);
});
