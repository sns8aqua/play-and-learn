// Generates the README screenshots into docs/screenshots from the PRODUCTION build.
// Usage: npm run build && npm run screenshots   (or: npm run screenshots -- http://localhost:4173)
// With no URL it serves ./dist itself with `vite preview` on port 4175 and stops it afterwards.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = 'docs/screenshots';
const arg = process.argv[2];
const PORT = 4175;
const base = arg ?? `http://localhost:${PORT}`;

let server;
if (!arg) {
  if (!existsSync('dist/index.html')) {
    console.error('dist/ not found: run `npm run build` first.');
    process.exit(1);
  }
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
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
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const failures = [];

async function session(name, viewport, run) {
  const ctx = await browser.newContext({
    viewport,
    hasTouch: viewport.width < 800,
    deviceScaleFactor: 2,
    reducedMotion: 'reduce', // stable frames: no mid-animation captures
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (file) => {
    // The "ready to play offline" toast covers headings; it is not part of the story here.
    const dismiss = page.getByRole('button', { name: 'Dismiss offline notice' });
    if (await dismiss.isVisible()) await dismiss.click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${file}.png` });
    console.log(`ok ${file}`);
  };
  try {
    await run(page, shot);
  } catch (e) {
    failures.push(`${name}: ${e.message}`);
  }
  if (errors.length) failures.push(`${name}: console errors ${JSON.stringify(errors)}`);
  await ctx.close();
}

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };

async function open(page, game) {
  await page.goto(base + '/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
}
async function addPlayer(page, name, saved) {
  await page.getByRole('button', { name: /Add new player/ }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: saved ? 'Save profile & add' : 'Play as guest' }).click();
}

await session('home', DESKTOP, async (page, shot) => {
  await page.goto(base + '/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await shot('home-desktop');
});
await session('home-phone', PHONE, async (page, shot) => {
  await page.goto(base + '/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await shot('home-phone');
});

// A full quiz round with two saved profiles, so the leaderboard has real data to show.
await session('quiz', DESKTOP, async (page, shot) => {
  await open(page, 'Trivia Battle');
  await addPlayer(page, 'Maya', true);
  await addPlayer(page, 'Leo', true);
  await shot('setup');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByText('Question 1 of 10').waitFor();
  await shot('quiz-question');
  for (let i = 1; i <= 10; i++) {
    // Vary the picks so some answers score and the leaderboard has points to show.
    await page
      .getByRole('group', { name: 'Answers' })
      .getByRole('button')
      .nth((i * 7) % 4)
      .click();
    if (i === 1) await shot('quiz-feedback');
    await page.getByLabel('Answer feedback').getByRole('button').click();
  }
  await page.getByRole('region', { name: 'Result' }).waitFor();
  await shot('result');
  await page.getByRole('link', { name: 'Leaderboard' }).first().click();
  await page.getByRole('table').waitFor();
  await shot('leaderboard');
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await shot('settings');
});

await session('snakes', PHONE, async (page, shot) => {
  await open(page, 'Snakes and Ladders');
  await addPlayer(page, 'Maya', false);
  await addPlayer(page, 'Leo', false);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('group', { name: 'Game board' }).waitFor();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: /Roll dice/ }).click();
    await page.waitForTimeout(500);
  }
  await shot('snakes-phone');
});

await session('memory', DESKTOP, async (page, shot) => {
  await open(page, 'Memory Match');
  await addPlayer(page, 'Maya', false);
  await addPlayer(page, 'Leo', false);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.getByRole('button', { name: /Medium/ }).click();
  const cards = page.getByRole('group', { name: 'Memory cards' }).getByRole('button');
  await cards.nth(0).click();
  await cards.nth(5).click();
  await shot('memory');
});

await browser.close();
server?.kill();
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
