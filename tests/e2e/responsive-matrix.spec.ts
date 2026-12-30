import { expect, test, type Page } from '@playwright/test';

// Phase 6 audit: Snakes and Ladders and Memory Match (plus home and settings) at four widths,
// portrait and landscape. Extends responsive.spec.ts (Phase 2) rather than repeating it.
const WIDTHS = [360, 768, 1024, 1440] as const;
const HEIGHTS = {
  portrait: { 360: 740, 768: 1024, 1024: 1366, 1440: 1800 },
  landscape: { 360: 300, 768: 500, 1024: 600, 1440: 700 },
} as const;
const MIN_TARGET = 44;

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

/** Interactive elements that are visible but smaller than 44px in either direction. */
const smallTargets = (page: Page) =>
  page.evaluate((min) => {
    const sel = 'button, a[href], input, select, [role="switch"], [role="button"]';
    return [...document.querySelectorAll<HTMLElement>(sel)]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        // 1x1 elements are visually hidden file inputs driven by a visible label button.
        const visible = r.width > 1 && r.height > 1 && style.visibility !== 'hidden';
        return visible && !el.closest('[aria-hidden="true"]') && (r.width < min || r.height < min);
      })
      .map(
        (el) =>
          `${el.tagName} "${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 20)}" ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`,
      );
  }, MIN_TARGET);

async function audit(page: Page, label: string) {
  expect(await overflow(page), `${label}: horizontal overflow`).toBeLessThanOrEqual(0);
  expect(await smallTargets(page), `${label}: tap targets under ${MIN_TARGET}px`).toEqual([]);
}

for (const orientation of ['portrait', 'landscape'] as const) {
  for (const width of WIDTHS) {
    const height = HEIGHTS[orientation][width];
    test.describe(`${width}x${height} ${orientation}`, () => {
      test.use({ viewport: { width, height } });

      test('home and settings fit', async ({ page }) => {
        await page.goto('/');
        await audit(page, 'home');
        await page.goto('/settings');
        await audit(page, 'settings');
      });

      test('Snakes and Ladders fits, board visible, roll button reachable', async ({ page }) => {
        await startGame(page, 'Snakes and Ladders', ['Ann', 'Ben', 'Cy', 'Di']);
        const board = page.getByRole('group', { name: 'Game board' });
        await expect(board).toBeVisible();
        const box = (await board.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.width).toBeGreaterThanOrEqual(Math.min(width - 32, 260));
        if (orientation === 'landscape' && width >= 600) {
          // Orientation layout: the whole board fits the viewport height, so no scrolling mid-turn.
          expect(box.height).toBeLessThanOrEqual(height);
        }
        await audit(page, 'snakes');
        await page.getByRole('button', { name: /Roll dice/ }).scrollIntoViewIfNeeded();
        await expect(page.getByRole('button', { name: /Roll dice/ })).toBeInViewport();
      });

      test('Memory Match grid fits on the largest board', async ({ page }) => {
        await startGame(page, 'Memory Match', ['Ann', 'Ben']);
        await page.getByRole('button', { name: /Huge/ }).click();
        await expect(page.getByRole('group', { name: 'Memory cards' })).toBeVisible();
        const cards = page.getByRole('group', { name: 'Memory cards' }).getByRole('button');
        await expect(cards).toHaveCount(30);
        const box = (await cards.first().boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(MIN_TARGET - 1);
        if (orientation === 'landscape' && width >= 600) {
          const grid = (await page.getByRole('group', { name: 'Memory cards' }).boundingBox())!;
          expect(grid.height).toBeLessThanOrEqual(height);
        }
        await audit(page, 'memory');
      });
    });
  }
}
