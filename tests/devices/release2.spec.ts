import { expect, test, type Page } from '@playwright/test';

// Release 2 device pass (Phase 16): every game added in Phases 9-15 on every emulated device,
// with the Phase 7 long-name probe (16-character names at phone width). Each journey starts the
// game, takes its first step, and asserts no horizontal overflow and a clean console.

const LONG = ['Alexandrina Wolf', 'Maximilian Stone']; // 16 characters each

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function noOverflow(page: Page, where: string) {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over, `horizontal overflow on ${where}`).toBeLessThanOrEqual(0);
}

async function start(page: Page, game: string, names: string[]) {
  await page.goto('/');
  await page.getByRole('article', { name: game }).getByRole('button', { name: 'Play' }).click();
  for (const name of names) {
    await page.getByRole('button', { name: /Add new player/ }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByRole('button', { name: 'Play as guest' }).click();
  }
  await noOverflow(page, `${game} setup`);
  await page.getByRole('button', { name: 'Start game' }).click();
}

interface Journey {
  game: string;
  players: number;
  /** First step of the game; must leave the page in a state worth measuring. */
  play: (p: Page) => Promise<void>;
}

const heading2 = (p: Page) => p.getByRole('main').getByRole('heading', { level: 2 }).first();

const JOURNEYS: Journey[] = [
  // Phase 9
  {
    game: 'Capital Cities',
    players: 2,
    play: async (p) => {
      await expect(heading2(p)).toContainText('What is the capital of');
    },
  },
  {
    game: 'Continents Quiz',
    players: 2,
    play: async (p) => {
      await expect(heading2(p)).toContainText(/continent/i);
      await p.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
      await expect(p.getByLabel('Answer feedback')).toBeVisible();
    },
  },
  {
    game: 'Science Quiz',
    players: 2,
    play: async (p) => {
      await p.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
      await expect(p.getByLabel('Answer feedback')).toBeVisible();
    },
  },
  // Phase 10
  {
    game: 'Map Explorer',
    players: 2,
    play: async (p) => {
      await expect(p.getByRole('group', { name: /^World map/ })).toBeVisible();
      await p.getByLabel('Or type the country name').fill('Brazil');
      await p
        .getByRole('list', { name: 'Matching countries' })
        .getByRole('button', { name: 'Brazil', exact: true })
        .click();
      await expect(p.getByRole('region', { name: 'Answer feedback' })).toBeVisible();
    },
  },
  // Phase 11
  {
    game: 'Word Scramble',
    players: 2,
    play: async (p) => {
      await expect(p.getByRole('article', { name: 'Word puzzle' })).toBeVisible();
    },
  },
  {
    game: 'Math Sprint',
    players: 2,
    play: async (p) => {
      await p.getByRole('button', { name: /^Start .*'s round$/ }).click();
      await expect(p.getByRole('timer')).toBeVisible();
    },
  },
  // Phase 12
  {
    game: 'Connect Four',
    players: 2,
    play: async (p) => {
      const board = p.getByRole('group', { name: 'Board' });
      await expect(board).toBeVisible();
      await board.getByRole('button').nth(3).click();
      await expect(board.locator('[data-owner]:not([data-owner=""])')).toHaveCount(1);
    },
  },
  {
    game: 'Ludo',
    players: 2,
    play: async (p) => {
      await expect(p.getByRole('group', { name: 'Ludo board' })).toBeVisible();
      await p.getByRole('button', { name: /Roll dice/ }).click();
    },
  },
  {
    game: 'Battleship',
    players: 2,
    play: async (p) => {
      const fleet = p.getByRole('region', { name: 'Choose the fleet' });
      await expect(fleet).toBeVisible();
      await fleet.getByRole('button').first().click();
      // Hidden information: the first hand-off cover shows before any board is on screen.
      await expect(p.getByRole('button', { name: /show my board/ })).toBeVisible();
      await expect(p.getByRole('grid')).toHaveCount(0);
      await p.getByRole('button', { name: /show my board/ }).click();
      await expect(p.getByRole('grid').first()).toBeVisible(); // proves the check above can fail
    },
  },
  // Phase 13
  {
    game: 'Sliding Puzzle',
    players: 1,
    play: async (p) => {
      await p.getByRole('button', { name: /Small/ }).click();
      await p
        .getByRole('button', { name: /can slide/ })
        .first()
        .click();
      await expect(p.getByText('1 move', { exact: true })).toBeVisible();
    },
  },
  {
    game: 'Pattern Recall',
    players: 1,
    play: async (p) => {
      await p.getByRole('button', { name: 'Start my turn' }).click();
      await expect(p.getByRole('group', { name: 'Pattern tiles' })).toBeVisible();
    },
  },
  // Phase 14
  {
    game: 'Rock Paper Scissors',
    players: 2,
    play: async (p) => {
      await p.getByRole('button', { name: /Best of 3/ }).click();
      await expect(p.getByRole('heading', { name: /^Pass the device to / })).toBeVisible();
    },
  },
  {
    game: 'Hot Potato',
    players: 2,
    play: async (p) => {
      await expect(p.getByRole('button', { name: /Light the fuse/ })).toBeVisible();
    },
  },
  {
    game: 'Charades',
    players: 2,
    play: async (p) => {
      await p.getByRole('button', { name: /show my choice/ }).click();
      await expect(p.getByRole('region', { name: 'Your secret word' })).toBeVisible();
    },
  },
  {
    game: 'Pictionary',
    players: 2,
    play: async (p) => {
      await p.getByRole('button', { name: /show my choice/ }).click();
      await p.getByRole('button', { name: /Start the timer/ }).click();
      const canvas = p.getByRole('img', { name: /Drawing board/ });
      await expect(canvas).toBeVisible();
      // A real pointer stroke (Playwright cannot synthesise a touch drag in WebKit).
      const box = (await canvas.boundingBox())!;
      await p.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
      await p.mouse.down();
      await p.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 6 });
      await p.mouse.up();
      await expect(canvas).toHaveAttribute('data-strokes', '1');
      await expect(p.getByRole('button', { name: /Undo/ })).toBeEnabled();
    },
  },
  // Phase 15
  {
    game: 'Reaction Time',
    players: 1,
    play: async (p) => {
      await expect(p.getByRole('button', { name: /Start try 1/ })).toBeVisible();
    },
  },
  {
    game: 'Whack-a-Mole',
    players: 1,
    play: async (p) => {
      await p.getByRole('button', { name: /^Start .*'s turn$/ }).click();
      await expect(p.getByRole('group', { name: 'Mole holes' })).toBeVisible();
    },
  },
  {
    game: 'Space Dodger',
    players: 1,
    play: async (p) => {
      await p.getByRole('button', { name: /Calm/ }).click();
      await expect(p.getByRole('img', { name: /Space field/ })).toBeVisible();
    },
  },
];

for (const j of JOURNEYS) {
  test(`${j.game}: long names, first step, no overflow, clean console`, async ({ page }) => {
    const errors = trackErrors(page);
    await start(page, j.game, LONG.slice(0, j.players));
    await noOverflow(page, `${j.game} first screen`);
    await j.play(page);
    await noOverflow(page, `${j.game} after the first step`);
    expect(errors).toEqual([]);
  });
}
