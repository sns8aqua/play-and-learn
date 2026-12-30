import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { trackErrors } from './helpers/offline';

/** Country names -> codes from the bundled country list (the only countries ever asked). */
const LIST = JSON.parse(readFileSync('content/flag-challenge/countries.json', 'utf8')) as {
  items: { code: string; name: string }[];
};
const CODE = new Map(LIST.items.map((i) => [i.name, i.code]));

async function startMap(page: Page, names: string[], difficulty?: 'easy' | 'medium' | 'hard') {
  await page.goto('/');
  await page
    .getByRole('article', { name: 'Map Explorer' })
    .getByRole('button', { name: 'Play' })
    .click();
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  if (difficulty) {
    await page.getByLabel('Same difficulty for everyone').check();
    await page.getByLabel('Shared difficulty').selectOption(difficulty);
  }
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.getByRole('group', { name: /^World map/ })).toBeVisible();
}

/** The country to find, read from the question heading. */
async function targetCode(page: Page) {
  const name = (await page.locator('h2 strong').textContent())!.trim();
  const code = CODE.get(name);
  expect(code, name).toBeTruthy();
  return code!;
}

/**
 * Taps a country like a person would: finds a screen point where that country (or its enlarged
 * hit ring) is the topmost element, zooming in when it is too small, then clicks there.
 */
async function tapCountry(page: Page, code: string) {
  await page.locator('[aria-roledescription="map"]').scrollIntoViewIfNeeded();
  for (let attempt = 0; attempt < 6; attempt++) {
    const point = await page.evaluate((c) => {
      const box = document.querySelector('[aria-roledescription="map"]')!.getBoundingClientRect();
      // Only points inside the map and the viewport can be hit.
      const map = {
        left: Math.max(box.left, 0),
        right: Math.min(box.right, window.innerWidth),
        top: Math.max(box.top, 0),
        bottom: Math.min(box.bottom, window.innerHeight),
      };
      for (const el of document.querySelectorAll(`svg [data-code="${c}"]`)) {
        const r = el.getBoundingClientRect();
        const x0 = Math.max(r.left, map.left + 2);
        const x1 = Math.min(r.right, map.right - 2);
        const y0 = Math.max(r.top, map.top + 2);
        const y1 = Math.min(r.bottom, map.bottom - 2);
        // Every 3 px: parts of a country can be far apart (New Zealand's Chatham Islands).
        for (let x = x0 + 1; x < x1; x += 3) {
          for (let y = y0 + 1; y < y1; y += 3) {
            const hit = document.elementFromPoint(x, y)?.closest('[data-code]');
            if (hit?.getAttribute('data-code') === c) return { x, y };
          }
        }
      }
      return null;
    }, code);
    if (point) {
      await page.mouse.click(point.x, point.y);
      return;
    }
    // Too small at this zoom: drag it to the middle of the map, then zoom in.
    const from = await page.evaluate((c) => {
      const r = document.querySelector(`svg [data-code="${c}"]`)!.getBoundingClientRect();
      const m = document.querySelector('[aria-roledescription="map"]')!.getBoundingClientRect();
      const clamp = (n: number, lo: number, hi: number) => Math.min(hi - 4, Math.max(lo + 4, n));
      return {
        x: clamp(r.left + r.width / 2, m.left, m.right),
        y: clamp(r.top + r.height / 2, m.top, m.bottom),
        cx: m.left + m.width / 2,
        cy: m.top + m.height / 2,
      };
    }, code);
    // A short press would be a tap (an answer), so only drag when it is far from the middle.
    if (Math.hypot(from.cx - from.x, from.cy - from.y) > 30) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.cx, from.cy, { steps: 5 });
      await page.mouse.up();
    }
    await page.getByRole('button', { name: 'Zoom in' }).click();
  }
  throw new Error(`could not tap ${code}`);
}

/** Presses Tab (or Shift+Tab) until `target` has focus. */
async function tabTo(page: Page, target: Locator, backwards = false) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab');
  }
  await expect(target).toBeFocused();
}

const feedback = (page: Page) => page.getByRole('region', { name: 'Answer feedback' });

test.describe('Map Explorer', () => {
  test('solo: tap countries on the map, see the reveal and a result with no winner', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await startMap(page, ['Ann'], 'easy');
    for (let q = 1; q <= 5; q++) {
      await expect(page.getByText(`Question ${q} of 5`)).toBeVisible();
      await tapCountry(page, await targetCode(page));
      await expect(feedback(page)).toContainText('Correct!');
      await expect(feedback(page)).toContainText('Ann earns 10 points');
      await expect(page.locator('[data-marked="target"]')).toHaveCount(1);
      await feedback(page)
        .getByRole('button', { name: q === 5 ? 'See results' : 'Next player' })
        .click();
    }
    const result = page.getByRole('region', { name: 'Result' });
    await expect(result.getByRole('heading', { level: 2 })).toHaveText('Great round, Ann!');
    await expect(result).not.toContainText(/wins!/);
    expect(errors).toEqual([]);
  });

  test('a wrong tap marks both countries with text, not just colour, and zooms to the answer', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await startMap(page, ['Ann', 'Ben'], 'easy');
    const code = await targetCode(page);
    const wrong = code === 'ru' ? 'br' : 'ru';
    const first = (await page.getByText(/^Question 1 of 10 · /).textContent())!.includes('Ann')
      ? 'Ann'
      : 'Ben';
    await tapCountry(page, wrong);
    await expect(feedback(page)).toContainText('Not quite');
    await expect(feedback(page)).toContainText(`${first} earns 0 points`);
    await expect(page.locator('[data-marked="pick"]')).toContainText('your pick');
    await expect(page.locator('[data-marked="target"]')).toContainText('✓');
    await page.getByRole('button', { name: 'Show on the map' }).click();
    await expect(page.getByRole('group', { name: /^World map/ })).toBeVisible();
    await feedback(page).getByRole('button', { name: 'Next player' }).click();
    await expect(page.getByText(/^Question 2 of 10 · /)).toContainText(
      first === 'Ann' ? "Ben's turn" : "Ann's turn",
    );
    expect(errors).toEqual([]);
  });

  test('keyboard only: pan and zoom with keys, answer through the country list, hint', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await startMap(page, ['Kay'], 'hard');
    const map = page.getByRole('group', { name: /^World map/ });
    const name = (await page.locator('h2 strong').textContent())!.trim();
    // Reach the map with Tab, then zoom and pan with keys.
    await tabTo(page, map);
    await expect(map).toHaveAttribute('data-zoom', '1.00');
    await page.keyboard.press('+');
    await page.keyboard.press('+');
    await expect(map).toHaveAttribute('data-zoom', '2.56');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('-');
    await expect(map).toHaveAttribute('data-zoom', '1.60');
    await page.keyboard.press('0');
    await expect(map).toHaveAttribute('data-zoom', '1.00');
    // Hint with the keyboard.
    await tabTo(page, page.getByRole('button', { name: /Hint: show the continent/ }));
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Hint')).toContainText('It is in');
    // Answer through the list with the keyboard only.
    await tabTo(page, page.getByLabel('Or type the country name'));
    await page.keyboard.type(name);
    await tabTo(
      page,
      page
        .getByRole('list', { name: 'Matching countries' })
        .getByRole('button', { name, exact: true }),
    );
    await page.keyboard.press('Enter');
    await expect(feedback(page)).toContainText('Correct!');
    await expect(feedback(page)).toContainText('Kay earns 25 points');
    await tabTo(page, feedback(page).getByRole('button', { name: 'Next player' }));
    await page.keyboard.press('Enter');
    await expect(page.getByText('Question 2 of 5')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('375 px: map fits, controls are 48 px targets, zoom reachable, tiny countries tappable', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await startMap(page, ['Mo'], 'hard');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    const map = page.getByRole('group', { name: /^World map/ });
    const box = (await map.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(375);
    for (const name of ['Zoom in', 'Zoom out', 'Whole world']) {
      const b = (await page.getByRole('button', { name }).boundingBox())!;
      expect(b.height, name).toBeGreaterThanOrEqual(48);
      expect(b.width, name).toBeGreaterThanOrEqual(48);
    }
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(map).toHaveAttribute('data-zoom', '1.60');
    // Hard questions are small countries: tap the real one (zooming in as needed).
    await page.getByRole('button', { name: 'Whole world' }).click();
    await tapCountry(page, await targetCode(page));
    await expect(feedback(page)).toContainText('Correct!');
    // Fully zoomed in on Europe (keys only), every hit ring on a tiny country is >= 48 px.
    await map.focus();
    await page.keyboard.press('0');
    for (let i = 0; i < 5; i++) await page.keyboard.press('+');
    await expect(map).toHaveAttribute('data-zoom', '8.00');
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowUp');
    const sizes = await page.evaluate(() => {
      const m = document.querySelector('[aria-roledescription="map"]')!.getBoundingClientRect();
      return [...document.querySelectorAll('svg circle[data-code]')]
        .map((c) => c.getBoundingClientRect())
        .filter((r) => r.right > m.left && r.left < m.right && r.bottom > m.top && r.top < m.bottom)
        .map((r) => r.width);
    });
    expect(sizes.length).toBeGreaterThan(0);
    for (const w of sizes) expect(w).toBeGreaterThanOrEqual(47.5);
    expect(errors).toEqual([]);
  });

  test('a mouse drag pans the map and does not answer', async ({ page }) => {
    await startMap(page, ['Di'], 'easy');
    const map = page.getByRole('group', { name: /^World map/ });
    await page.getByRole('button', { name: 'Zoom in' }).click();
    const before = await map.locator('svg').getAttribute('viewBox');
    const b = (await map.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 120, b.y + b.height / 2 - 30, { steps: 6 });
    await page.mouse.up();
    expect(await map.locator('svg').getAttribute('viewBox')).not.toBe(before);
    await expect(feedback(page)).toHaveCount(0);
  });
});
