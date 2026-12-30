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

/** Test hook (e2e build only): speeds up party-game clocks (fuse, turn timers). */
async function fastClock(page: Page, scale = 0.02) {
  await page.addInitScript((s) => {
    (window as unknown as { __palTimeScale: number }).__palTimeScale = s;
  }, scale);
}

test.describe('Hot Potato', () => {
  for (const n of [2, 3, 4]) {
    test(`${n} players: the potato pops until one player is left`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await fastClock(page);
      await startGame(page, 'Hot Potato', ['Ann', 'Ben', 'Cy', 'Di'].slice(0, n));
      const result = page.getByRole('region', { name: 'Result' });
      for (let i = 0; i < 3 * n && !(await result.isVisible()); i++) {
        await page.getByRole('button', { name: /Light the fuse/ }).click();
        await expect(page.getByRole('heading', { name: 'Pop!' })).toBeVisible();
        await page.getByRole('button', { name: /Next round|See results/ }).click();
      }
      await expect(result.getByRole('heading', { level: 2 })).toHaveText(/ wins!$/);
      expect(errors).toEqual([]);
    });
  }

  test('passing moves the potato and the indicator never changes', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 740 });
    await startGame(page, 'Hot Potato', ['Ann', 'Ben', 'Cy']);
    await page.getByRole('button', { name: /Light the fuse/ }).focus();
    await page.keyboard.press('Enter');
    const area = page.getByRole('region', { name: 'Pass the potato' });
    const holder = await area.getByRole('heading').textContent();
    const indicator = page.getByRole('img', { name: /potato is warm/ });
    const first = await indicator.evaluate((el) => el.outerHTML);
    await page.keyboard.press('Enter'); // the pass button has focus
    await expect(area.getByRole('heading')).not.toHaveText(holder ?? '');
    await page.waitForTimeout(1500);
    expect(await indicator.evaluate((el) => el.outerHTML)).toBe(first);
    await expect(page.locator('main')).not.toContainText(/\d+\s*(s|sec|seconds)\b/);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const containsWord = (text: string, word: string) =>
  new RegExp(`\\b${escapeRe(word)}\\b`, 'i').test(text);
const mainText = (page: Page) => page.locator('main').innerText();

/**
 * One acting turn (Charades or Pictionary): checks that the word is absent from the DOM on the
 * cover screen and while acting, then ends the turn with `end`. Returns the word.
 */
async function actingTurn(page: Page, end: (page: Page) => Promise<void>) {
  const actor = await handoffName(page);
  const cover = await page.evaluate(() => document.body.innerHTML);
  await page.getByRole('button', { name: `I'm ${actor}, show my choice` }).click();
  const secret = page.getByRole('region', { name: 'Your secret word' });
  const word = (await secret.locator('p.font-display').textContent()) ?? '';
  expect(word.length).toBeGreaterThan(1);
  expect(containsWord(cover, word)).toBe(false);
  await page.getByRole('button', { name: /Start the timer/ }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  expect(containsWord(await page.evaluate(() => document.body.innerHTML), word)).toBe(false);
  await end(page);
  await expect(page.getByRole('region', { name: 'Turn result' })).toContainText(word);
  await page.getByRole('button', { name: /Next player|See results/ }).click();
  return word;
}

const gotIt = async (page: Page) => {
  await page.getByRole('button', { name: /Got it/ }).click();
  await page.getByRole('group', { name: 'Guessers' }).getByRole('button').first().click();
};
const skip = (page: Page) => page.getByRole('button', { name: 'Skip' }).click();
const timeout = (page: Page) =>
  expect(page.getByRole('status').filter({ hasText: 'Time is up' })).toBeVisible();

test.describe('Charades', () => {
  test('actors see the word privately; got it, skip and time-out all end a turn', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fastClock(page, 0.05); // 60 s turn -> 3 s
    await startGame(page, 'Charades', ['Ann', 'Ben']);
    const words = [];
    for (const end of [gotIt, skip, timeout, gotIt]) words.push(await actingTurn(page, end));
    expect(new Set(words).size).toBe(4);
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toBeVisible();
    expect(await mainText(page)).toMatch(/wins|tie|draw/i);
    expect(errors).toEqual([]);
  });

  test('4 players at 375 px, keyboard only', async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await startGame(page, 'Charades', ['Ann', 'Ben', 'Cy', 'Di']);
    await page.getByRole('button', { name: /show my choice/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /Start the timer/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: /Got it/ }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('group', { name: 'Guessers' }).getByRole('button').first().focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Next player' })).toBeFocused();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});

/** Share of non-white pixels on the drawing board. */
const inked = (page: Page) =>
  page.getByRole('img', { name: /Drawing board/ }).evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! < 200 || data[i + 2]! < 200) ink++;
    return ink / (data.length / 4);
  });

async function scribble(page: Page) {
  const board = page.getByRole('img', { name: /Drawing board/ });
  // Bring the whole board into view first: fixed bars must not sit over the drawing area.
  await board.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = (await board.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(
      box.x + box.width * (0.2 + i * 0.06),
      box.y + box.height * (0.2 + i * 0.05),
    );
  }
  await page.mouse.up();
}

test.describe('Pictionary', () => {
  test('375 px: draw, undo, clear, resize; the word stays hidden while drawing', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 375, height: 740 });
    await startGame(page, 'Pictionary', ['Ann', 'Ben', 'Cy']);
    await actingTurn(page, async (p) => {
      const board = p.getByRole('img', { name: /Drawing board/ });
      expect((await board.boundingBox())!.width).toBeLessThanOrEqual(375);
      expect(await overflow(p)).toBeLessThanOrEqual(0);
      expect(await inked(p)).toBe(0);
      await scribble(p);
      await expect(board).toHaveAttribute('data-strokes', '1');
      expect(await inked(p)).toBeGreaterThan(0);
      await p.getByRole('button', { name: /Red/ }).click();
      await p.getByRole('button', { name: /Thick/ }).click();
      await scribble(p);
      await expect(board).toHaveAttribute('data-strokes', '2');
      await p.getByRole('button', { name: /Undo/ }).click();
      await expect(board).toHaveAttribute('data-strokes', '1');
      // Rotate to landscape: the canvas is resized and the picture redrawn, not lost.
      const before = await board.evaluate((el) => (el as HTMLCanvasElement).width);
      await p.setViewportSize({ width: 740, height: 375 });
      await expect
        .poll(() => board.evaluate((el) => (el as HTMLCanvasElement).width))
        .not.toBe(before);
      expect(await inked(p)).toBeGreaterThan(0);
      await p.setViewportSize({ width: 375, height: 740 });
      await p.getByRole('button', { name: /Clear/ }).click();
      await expect(board).toHaveAttribute('data-strokes', '0');
      await expect.poll(() => inked(p)).toBe(0);
      await gotIt(p);
    });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('2 players play every turn to the result screen', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fastClock(page, 0.02); // 90 s turn -> 1.8 s
    await startGame(page, 'Pictionary', ['Ann', 'Ben']);
    for (const end of [gotIt, timeout, skip, gotIt]) await actingTurn(page, end);
    await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
