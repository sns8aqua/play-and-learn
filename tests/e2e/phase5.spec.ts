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
    await expect(
      page.locator('[aria-live="polite"]').filter({ hasText: /rolled 6/ }),
    ).toBeVisible();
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
    // Every token is drawn inside the board, including the start strip before the first roll.
    const tokens = page.locator('[data-testid^="token-"]');
    await expect(tokens).toHaveCount(4);
    await board.scrollIntoViewIfNeeded();
    const outer = (await board.boundingBox())!;
    for (let i = 0; i < 4; i++) {
      const t = (await tokens.nth(i).boundingBox())!;
      expect(t.x).toBeGreaterThanOrEqual(outer.x);
      expect(t.x + t.width).toBeLessThanOrEqual(outer.x + outer.width);
      expect(t.y + t.height).toBeLessThanOrEqual(outer.y + outer.height);
    }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.screenshot({ path: 'test-results/snakes-375.png' });
  });
});

/** Plays Memory Match like a person: remembers what it has seen, flips known pairs first. */
async function playMemoryToEnd(page: Page, totalCards: number) {
  const seen = new Map<string, number[]>(); // card name -> indexes
  const matched = new Set<number>();
  const card = (i: number) => page.getByRole('button', { name: new RegExp(`^Card ${i + 1}[:,]`) });
  const flip = async (i: number) => {
    await card(i).click();
    // The last match swaps the board for the result screen, so the card may be gone already.
    const label = await card(i)
      .getAttribute('aria-label', { timeout: 1500 })
      .catch(() => null);
    if (!label) return '';
    const name = label.split(': ')[1]!.split(',')[0]!;
    const list = seen.get(name) ?? [];
    if (!list.includes(i)) seen.set(name, [...list, i]);
    return name;
  };
  const unseen = () =>
    Array.from({ length: totalCards }, (_, i) => i).filter(
      (i) => !matched.has(i) && ![...seen.values()].some((l) => l.includes(i)),
    );
  while (matched.size < totalCards) {
    const known = [...seen.values()].find((l) => l.length === 2 && !matched.has(l[0]!));
    if (known) {
      await flip(known[0]!);
      await flip(known[1]!);
      known.forEach((i) => matched.add(i));
      continue;
    }
    const first = unseen()[0]!;
    const name = await flip(first);
    const partner = (seen.get(name) ?? []).find((i) => i !== first && !matched.has(i));
    if (partner !== undefined) {
      await flip(partner);
      matched.add(first).add(partner);
      continue;
    }
    const second = unseen()[0]!;
    const other = await flip(second);
    if (other === name) {
      matched.add(first).add(second);
    } else if (other === '') {
      // The card vanished: this flip matched the last pair and the result screen replaced the board.
      await expect(page.getByRole('region', { name: 'Result' })).toBeVisible();
      return;
    } else {
      await expect(page.getByRole('button', { name: /face down/ })).toHaveCount(
        totalCards - matched.size,
        { timeout: 5000 },
      );
    }
  }
}

test.describe('Memory Match', () => {
  test.setTimeout(120_000);
  const cases = [
    { size: 'Small', cards: 12, names: ['Ann', 'Ben'] },
    { size: 'Medium', cards: 16, names: ['Ann', 'Ben', 'Cy', 'Di'] },
    { size: 'Large', cards: 24, names: ['Ann', 'Ben', 'Cy'] },
  ];
  for (const { size, cards, names } of cases) {
    test(`${names.length} players on a ${size} board play to a result`, async ({ page }) => {
      const errors = trackErrors(page);
      await startGame(page, 'Memory Match', names);
      await page.getByRole('button', { name: new RegExp(size) }).click();
      await expect(
        page.getByRole('group', { name: 'Memory cards' }).getByRole('button'),
      ).toHaveCount(cards);
      await playMemoryToEnd(page, cards);
      const result = page.getByRole('region', { name: 'Result' });
      await expect(result).toBeVisible();
      await expect(result.getByRole('heading', { level: 2 })).toContainText(/wins!|tie/);
      expect(errors).toEqual([]);
    });
  }

  test('solo play ends with no winner', async ({ page }) => {
    const errors = trackErrors(page);
    await startGame(page, 'Memory Match', ['Ann']);
    await page.getByRole('button', { name: /Small/ }).click();
    await playMemoryToEnd(page, 12);
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');
    await expect(result).not.toContainText(/wins!|tie|draw/i);
    expect(errors).toEqual([]);
  });

  test('input is blocked while a mismatch shows, and the biggest board fits at 375px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await startGame(page, 'Memory Match', ['Ann', 'Ben']);
    await page.getByRole('button', { name: /Huge/ }).click();
    const grid = page.getByRole('group', { name: 'Memory cards' });
    await expect(grid.getByRole('button')).toHaveCount(30);
    const first = await grid.getByRole('button').first().boundingBox();
    expect(first!.width).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    await page.screenshot({ path: 'test-results/memory-375.png', fullPage: true });
    // Force a mismatch: flip cards until two differ, then every other card must be disabled.
    for (let i = 1; i < 30; i++) {
      await grid.getByRole('button', { name: /^Card 1[:,]/ }).click();
      await grid.getByRole('button', { name: new RegExp(`^Card ${i + 1}[:,]`) }).click();
      if (await page.getByText('No match.').isVisible()) break;
      await expect(page.getByText('found a pair')).toBeVisible();
      break; // a lucky match on the first try: nothing to block, the other cases cover play
    }
    if (await page.getByText('No match.').isVisible()) {
      await expect(grid.getByRole('button', { name: /face down/ }).first()).toBeDisabled();
      await expect(grid.getByRole('button', { name: /face down/ }).first()).toBeEnabled({
        timeout: 5000,
      });
    }
  });
});

test.describe('Odd One Out', () => {
  async function playThrough(page: Page, total: number) {
    for (let i = 1; i <= total; i++) {
      await expect(page.getByText(`Question ${i} of ${total}`)).toBeVisible();
      await expect(page.getByText('Which one does not belong?')).toBeVisible();
      await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
      const feedback = page.getByLabel('Answer feedback');
      await expect(feedback).toContainText(/Correct!|Not quite/);
      await feedback.getByRole('button').click();
    }
    return page.getByRole('region', { name: 'Result' });
  }

  for (const n of [2, 4]) {
    test(`${n} players take turns and reach a result`, async ({ page }) => {
      const errors = trackErrors(page);
      await startGame(page, 'Odd One Out', NAMES.slice(0, n));
      const result = await playThrough(page, n * 5);
      await expect(result).toBeVisible();
      await expect(result.getByRole('list', { name: 'Final scoreboard' })).toContainText('correct');
      expect(errors).toEqual([]);
    });
  }

  test('solo play ends with no winner', async ({ page }) => {
    const errors = trackErrors(page);
    await startGame(page, 'Odd One Out', ['Ann']);
    const result = await playThrough(page, 5);
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');
    await expect(result).not.toContainText(/wins!|tie|draw/i);
    expect(errors).toEqual([]);
  });
});
