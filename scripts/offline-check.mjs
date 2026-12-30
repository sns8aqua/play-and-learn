// Proves the PRODUCTION build works offline: load once online, wait for the service worker,
// go offline, reload, and play a lazily loaded game (Flag Challenge) to its first answer.
// Usage: npm run build && npm run offline:check
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chromium } from '@playwright/test';

if (!existsSync('dist/index.html')) {
  console.error('dist/ not found: run `npm run build` first.');
  process.exit(1);
}
const PORT = 4176;
const base = `http://localhost:${PORT}`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});
for (let i = 0; i < 50; i++) {
  if (
    await fetch(base).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  await new Promise((r) => setTimeout(r, 200));
}

const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
let ok = false;
try {
  await page.goto(base + '/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // lets the (non-claiming) worker take control
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByText(/You are offline/).waitFor();
  await page
    .getByRole('article', { name: 'Flag Challenge' })
    .getByRole('button', { name: 'Play' })
    .click();
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill('Ann');
  await page.getByRole('button', { name: 'Play as guest' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
  await page.getByLabel('Answer feedback').waitFor();
  ok = errors.length === 0;
  console.log(ok ? 'offline check OK (prod build)' : `console errors: ${JSON.stringify(errors)}`);
} catch (e) {
  console.error('offline check FAILED:', e.message);
}
await browser.close();
server.kill();
process.exit(ok ? 0 : 1);
