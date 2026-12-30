import { expect, test, type Page } from '@playwright/test';

// Phase 12: the computer opponent in Tic-Tac-Toe and Connect Four, Ludo, Battleship.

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

async function addGuests(page: Page, names: string[]) {
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
}

async function openGame(page: Page, game: string) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
}

async function startGame(page: Page, game: string, names: string[]) {
  await openGame(page, game);
  await addGuests(page, names);
  await page.getByRole('button', { name: 'Start game' }).click();
}

/** One saved profile against the computer at `level`. */
async function startAgainstComputer(page: Page, game: string, level: string) {
  await openGame(page, game);
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Ann');
  await page.getByRole('button', { name: 'Save profile & add' }).click();
  await page.getByLabel('Play against the computer').check();
  await page.getByLabel('Computer strength').selectOption(level);
  await page.getByRole('button', { name: 'Start game' }).click();
}

async function expectComputerNotOnLeaderboard(page: Page) {
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  const rows = page.getByRole('table').getByRole('rowheader');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Ann');
  await expect(page.getByRole('table')).not.toContainText('Computer');
}

const result = (page: Page) => page.getByRole('region', { name: 'Result', exact: true });

test.describe('Tic-Tac-Toe against the computer', () => {
  test('one person plays a whole game against the hard computer', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startAgainstComputer(page, 'Tic-Tac-Toe', 'hard');
    await expect(page.getByRole('list', { name: 'Scoreboard' })).toContainText('Computer');
    const board = page.getByRole('group', { name: 'Board' });
    const empty = board.getByRole('button', { name: /empty$/ });
    for (let i = 0; i < 80 && !(await result(page).isVisible()); i++) {
      const next = page.getByRole('region', { name: 'Round result' }).getByRole('button');
      if (await next.isVisible()) await next.click();
      else if (await page.getByText("Ann's turn").isVisible()) {
        const cell = empty.first();
        if (await cell.isEnabled({ timeout: 500 }).catch(() => false)) await cell.click();
      } else await page.waitForTimeout(200);
    }
    await expect(result(page)).toBeVisible();
    // Hard never loses: the human cannot have won the game.
    await expect(result(page).getByRole('heading', { level: 2 })).not.toHaveText('Ann wins!');
    await expectComputerNotOnLeaderboard(page);
    expect(errors).toEqual([]);
  });
});

test.describe('Connect Four', () => {
  const column = (page: Page, n: number) =>
    page
      .getByRole('group', { name: 'Board' })
      .getByRole('button', { name: new RegExp(`^Column ${n},`) });

  test('a whole best-of-three game played with the keyboard alone', async ({ page }) => {
    const errors = trackErrors(page);
    await startGame(page, 'Connect Four', ['Ann', 'Ben']);
    await expect(page.getByRole('list', { name: 'Discs' })).toContainText('Star =');
    /** Moves focus to column `n` with Home and arrow keys, then drops with Enter or Space. */
    const dropWithKeys = async (n: number, key: 'Enter' | 'Space') => {
      await page.keyboard.press('Home');
      for (let i = 1; i < n; i++) await page.keyboard.press('ArrowRight');
      await expect(column(page, n)).toBeFocused();
      await page.keyboard.press(key);
    };
    await column(page, 1).focus();
    // The round's starter stacks four in column 1 while the other player answers in column 2.
    for (let round = 1; round <= 3 && !(await result(page).isVisible()); round++) {
      for (const n of [1, 2, 1, 2, 1, 2, 1]) await dropWithKeys(n, n === 1 ? 'Enter' : 'Space');
      const roundResult = page.getByRole('region', { name: 'Round result' });
      await expect(roundResult).toContainText('wins the round');
      await expect(page.locator('[data-win]')).toHaveCount(4);
      const next = roundResult.getByRole('button');
      await next.focus();
      await page.keyboard.press('Enter');
      if (round < 3 && !(await result(page).isVisible())) await column(page, 1).focus();
    }
    await expect(result(page)).toBeVisible();
    await expect(result(page).getByRole('heading', { level: 2 })).toHaveText(/ wins!$/);
    expect(errors).toEqual([]);
  });

  test('one person plays against the computer, which is never recorded', async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startAgainstComputer(page, 'Connect Four', 'medium');
    let sawThinking = false;
    for (let i = 0; i < 200 && !(await result(page).isVisible()); i++) {
      const next = page.getByRole('region', { name: 'Round result' }).getByRole('button');
      if (await next.isVisible()) await next.click();
      else if (await page.getByText("Ann's turn").isVisible()) {
        const open = page
          .getByRole('group', { name: 'Board' })
          .locator('button:not([aria-disabled="true"])');
        if ((await open.count()) > 0) await open.nth(i % (await open.count())).click();
      } else {
        sawThinking ||= await page.getByText('Computer is thinking…').isVisible();
        await page.waitForTimeout(150);
      }
    }
    expect(sawThinking).toBe(true);
    await expect(result(page)).toBeVisible();
    await expectComputerNotOnLeaderboard(page);
    expect(errors).toEqual([]);
  });

  test('the board is legible at 375px and every column is a 48px target', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await startGame(page, 'Connect Four', ['Ann', 'Ben']);
    const board = page.getByRole('group', { name: 'Board' });
    const box = (await board.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    for (let n = 1; n <= 7; n++) {
      const c = (await column(page, n).boundingBox())!;
      expect(c.width).toBeGreaterThanOrEqual(48);
      expect(c.height).toBeGreaterThanOrEqual(48);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    await column(page, 4).click();
    await expect(board.locator('[data-owner]:not([data-owner=""])')).toHaveCount(1);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'test-results/connect-four-375.png', fullPage: true });
  });
});

/**
 * Ludo dice for a quick, scripted game. The first player brings each token home in four turns
 * (6 out, 6, 5 / 6, 6, 5 / 6, 6, 5 / 6, 5 = 56 steps) while everyone else rolls a 1 with nothing
 * out, which passes the turn. Picking the first offered token always moves the leading token.
 */
function ludoDice(players: number): number[] {
  const turns = [
    [6, 6, 5],
    [6, 6, 5],
    [6, 6, 5],
    [6, 5],
  ];
  const out: number[] = [];
  for (let token = 0; token < 4; token++)
    turns.forEach((t, i) => {
      out.push(...t);
      if (!(token === 3 && i === turns.length - 1)) out.push(...Array<number>(players - 1).fill(1));
    });
  return out;
}

async function playLudo(page: Page) {
  const choose = page.getByRole('group', { name: 'Choose a token' }).getByRole('button');
  const roll = page.getByRole('button', { name: /Roll dice/ });
  for (let i = 0; i < 400 && !(await result(page).isVisible()); i++) {
    if (await choose.first().isVisible()) await choose.first().click();
    // Short timeout: the game can end between the result check and this one, and then the Roll
    // button is gone for good (isEnabled would wait for it until the test times out).
    else if (await roll.isEnabled({ timeout: 500 }).catch(() => false))
      await roll.click({ timeout: 2000 }).catch(() => undefined);
    else await page.waitForTimeout(50);
  }
}

test.describe('Ludo', () => {
  for (const n of [2, 3, 4]) {
    test(`${n} players play a scripted game to a winner`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await scriptDice(page, ludoDice(n));
      await startGame(page, 'Ludo', ['Ann', 'Ben', 'Cy', 'Di'].slice(0, n));
      await expect(page.getByRole('group', { name: 'Ludo board' })).toBeVisible();
      await expect(page.getByRole('img', { name: /token 1, in the yard/ })).toHaveCount(n);
      await playLudo(page);
      await expect(result(page)).toBeVisible();
      await expect(result(page).getByRole('heading', { level: 2 })).toHaveText(/ wins!$/);
      expect(errors).toEqual([]);
    });
  }

  test('a six brings a token out and rolls again; the die waits while a token moves', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await scriptDice(page, [6, 6, 3, 2]);
    await startGame(page, 'Ludo', ['Ann', 'Ben']);
    const roll = page.getByRole('button', { name: /Roll dice/ });
    const first = (await roll.textContent())!;
    await roll.click();
    const choose = page.getByRole('group', { name: 'Choose a token' });
    await choose.getByRole('button', { name: 'Token 1: bring it out' }).click();
    await expect(page.getByText(/brought a token out\. Roll again!/)).toBeVisible();
    await expect(roll).toHaveText(first); // same player again
    await roll.click();
    await choose.getByRole('button', { name: /^Token 1: move 6/ }).click();
    await expect(roll).toBeDisabled(); // the token is walking
    await expect(roll).toBeEnabled();
    await roll.click(); // 3: only token 1 can move, so it goes by itself
    await expect(page.getByText(/moved token 1 3 squares\./)).toBeVisible();
    await expect(page.getByRole('img', { name: /token 1, 9 of 56 steps/ })).toBeVisible();
    await expect(roll).not.toHaveText(first); // the turn passed
    expect(errors).toEqual([]);
  });

  test('the board is legible at 375px with four players', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await scriptDice(page, [6]);
    await startGame(page, 'Ludo', ['Ann', 'Ben', 'Cy', 'Di']);
    const board = page.getByRole('group', { name: 'Ludo board' });
    const box = (await board.boundingBox())!;
    expect(box.width).toBeGreaterThan(300);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      375,
    );
    const tokens = page.locator('[data-testid^="ludo-token-"]');
    await expect(tokens).toHaveCount(16);
    for (let i = 0; i < 16; i++) {
      const t = (await tokens.nth(i).boundingBox())!;
      expect(t.width).toBeGreaterThan(12); // about two-thirds of a 22 px square
      expect(t.x).toBeGreaterThanOrEqual(box.x);
      expect(t.x + t.width).toBeLessThanOrEqual(box.x + box.width);
    }
    await page.getByRole('button', { name: /Roll dice/ }).click();
    const choices = page.getByRole('group', { name: 'Choose a token' }).getByRole('button');
    await expect(choices).toHaveCount(4);
    for (let i = 0; i < 4; i++)
      expect((await choices.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(48);
    await page.screenshot({ path: 'test-results/ludo-375.png', fullPage: true });
  });
});

test.describe('Battleship', () => {
  const cover = (page: Page) => page.getByRole('region', { name: 'Pass the device' });

  /** While the cover is up, no board of either player may be in the DOM. */
  async function revealAfterCheckingCover(page: Page) {
    await expect(cover(page)).toBeVisible();
    await expect(page.getByRole('grid')).toHaveCount(0);
    expect(await page.locator('main').innerText()).not.toMatch(/your (Cruiser|Destroyer|Patrol)/);
    await cover(page)
      .getByRole('button', { name: /show my board/ })
      .click();
  }

  async function autoPlace(page: Page) {
    await revealAfterCheckingCover(page);
    await page.getByRole('button', { name: 'Place my ships for me' }).click();
    await expect(page.getByRole('grid', { name: /Your fleet/ }).getByLabel(/your/)).toHaveCount(7);
    await page.getByRole('button', { name: /Done, hide my fleet/ }).click();
  }

  test('a short game: hidden fleets, a shot per turn, the device passed every time', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startGame(page, 'Battleship', ['Ann', 'Ben']);
    await page.getByRole('button', { name: /Short: 6 x 6/ }).click();
    await autoPlace(page);
    await autoPlace(page);
    // Each player sweeps the other's waters from A1 onwards; the first to sink all wins.
    const next = { Ann: 0, Ben: 0 };
    for (let turn = 0; turn < 80 && !(await result(page).isVisible()); turn++) {
      await revealAfterCheckingCover(page);
      const who = (await page.getByRole('grid').first().getAttribute('aria-label'))!.startsWith(
        'Ben',
      )
        ? 'Ann'
        : 'Ben';
      const target = page.getByRole('grid').first();
      // My view of the other board never names their ships unless they are sunk.
      for (const label of await target
        .locator('[aria-label]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!)))
        expect(label).toMatch(/, (not fired at|miss|hit|sunk .+)$/);
      const n = next[who]++;
      const name = `${String.fromCharCode(65 + (n % 6))}${Math.floor(n / 6) + 1}`;
      const cell = target.getByRole('button', { name: new RegExp(`^${name}, not fired at`) });
      await cell.click();
      await page.getByRole('button', { name: `Fire at ${name}` }).click();
      if (await result(page).isVisible()) break;
      await expect(page.getByText(new RegExp(`^${name}: (hit!|miss\\.|you sank)`))).toBeVisible();
      await page.getByRole('button', { name: /Done: pass the device/ }).click();
    }
    await expect(result(page)).toBeVisible();
    await expect(result(page).getByRole('heading', { level: 2 })).toHaveText(/ wins!$/);
    expect(errors).toEqual([]);
  });

  test('both boards fit at 375px; the short board keeps 48px squares', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    for (const [fleet, minCell] of [
      ['Short: 6 x 6', 48],
      ['Classic: 10 x 10', 26],
    ] as const) {
      await startGame(page, 'Battleship', ['Ann', 'Ben']);
      await page.getByRole('button', { name: new RegExp(fleet) }).click();
      await cover(page)
        .getByRole('button', { name: /show my board/ })
        .click();
      await page.getByRole('button', { name: 'Place my ships for me' }).click();
      const grid = page.getByRole('grid', { name: /Your fleet/ });
      const box = (await grid.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(375);
      const cell = (await grid.getByRole('button').first().boundingBox())!;
      expect(cell.width).toBeGreaterThanOrEqual(minCell);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        375,
      );
      await page.screenshot({ path: `test-results/battleship-${minCell}-375.png`, fullPage: true });
      await page.getByRole('button', { name: 'Exit' }).click();
      await page.getByRole('button', { name: 'Leave game' }).click();
    }
  });
});
