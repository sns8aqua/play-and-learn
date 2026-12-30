// Screenshots every main screen at several widths into ./shots (git-ignored)
// and reports horizontal overflow.
// Usage: npm run dev (other terminal), then: npm run shots [-- http://localhost:5173]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:5173';
const widths = [360, 414, 768, 1280];
const routes = ['/', '/geography', '/board', '/leaderboard', '/settings'];
const games = ['Flag Challenge', 'Tic-Tac-Toe']; // add more as they become playable

mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
let failures = 0;

for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, hasTouch: width < 800 });
  const shot = async (name) => {
    await page.waitForTimeout(250);
    const o = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    await page.screenshot({ path: `shots/${width}-${name}.png` });
    if (o > 0) failures++;
    console.log(`${o > 0 ? 'OVERFLOW' : 'ok      '} ${width}px ${name}${o > 0 ? ` (+${o}px)` : ''}`);
  };

  for (const r of routes) {
    await page.goto(base + r);
    await shot(r === '/' ? 'home' : slug(r));
  }
  for (const game of games) {
    await page.goto(base + '/');
    await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
    await shot(`${slug(game)}-setup`);
    for (const n of ['Ann', 'Ben']) {
      await page.getByRole('button', { name: /Add new player/ }).click();
      await page.getByLabel('Name').fill(n);
      await page.getByRole('button', { name: 'Play as guest' }).click();
    }
    await page.getByRole('button', { name: 'Start game' }).click();
    await shot(`${slug(game)}-play`);
  }
  await page.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
