import { expect, type BrowserContext, type Page } from '@playwright/test';

/** One game in an offline run: its card name and what proves its lazy chunk rendered. */
export interface OfflineGame {
  name: string;
  /** Guests to add at setup (default two). Use one for games whose minimum is 1 only if needed. */
  players?: string[];
  ready: (p: Page) => Promise<void>;
}

export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Loads the app once online, waits for the service worker to take control, then goes offline. */
export async function goOffline(page: Page, context: BrowserContext) {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // lets the non-claiming service worker take control
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
}

/** Starts each game from the home page while offline and waits until it has rendered. */
export async function startGamesOffline(page: Page, games: readonly OfflineGame[]) {
  for (const game of games) {
    await page.goto('/');
    await expect(page.getByText(/You are offline/)).toBeVisible();
    await page
      .getByRole('article', { name: game.name })
      .getByRole('button', { name: 'Play' })
      .click();
    for (const n of game.players ?? ['Una', 'Dos']) {
      await page.getByRole('button', { name: /Add new player/ }).click();
      await page.getByLabel('Name').fill(n);
      await page.getByRole('button', { name: 'Play as guest' }).click();
    }
    await page.getByRole('button', { name: 'Start game' }).click();
    await game.ready(page);
  }
}

/** Console errors other than the expected offline network failures. */
export const realErrors = (errors: string[]) =>
  errors.filter((e) => !/net::ERR_INTERNET_DISCONNECTED/.test(e));
