import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Player } from '@/core/types';
import { renderModule } from '@/test/renderModule';
import { rockPaperScissorsModule } from './index';

const mk = (id: string, name: string): Player => ({
  id,
  name,
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: '7-9',
  score: 0,
});

function begin() {
  return renderModule(rockPaperScissorsModule, [mk('a', 'Ann'), mk('b', 'Ben')]);
}
const first = 'Ann';
const second = 'Ben';

const HAND_TEXT = /rock|paper|scissors/i;
const gameText = () => document.body.textContent ?? '';

/** Chooser `name` takes the device and picks `hand`. */
async function pick(name: string, hand: string) {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`I'm ${name}`) }));
  await userEvent.click(screen.getByRole('button', { name: hand }));
}

describe('Rock Paper Scissors view', () => {
  it('offers best of 3 or 5, then keeps each pick out of the DOM for the other player', async () => {
    begin();
    await userEvent.click(screen.getByRole('button', { name: /Best of 3/ }));
    expect(screen.getByRole('heading', { name: `Pass the device to ${first}` })).toBeVisible();
    expect(gameText()).not.toMatch(HAND_TEXT);

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`I'm ${first}`) }));
    const firstPicker = screen.getByRole('group', { name: 'Your pick' }).innerHTML;
    await userEvent.click(screen.getByRole('button', { name: 'Paper' }));

    // Cover screen for the second player: nothing about the first pick anywhere in the document.
    expect(screen.getByRole('heading', { name: `Pass the device to ${second}` })).toBeVisible();
    expect(gameText()).not.toMatch(HAND_TEXT);
    expect(document.body.innerHTML).not.toMatch(/paper/i);

    // The second picker is identical to the first one: no highlight, no hint of the earlier pick.
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`I'm ${second}`) }));
    expect(screen.getByRole('group', { name: 'Your pick' }).innerHTML).toBe(firstPicker);
    await userEvent.click(screen.getByRole('button', { name: 'Rock' }));

    const result = screen.getByRole('region', { name: 'Round result' });
    expect(within(result).getByText(`${first} wins the round!`)).toBeVisible();
    expect(within(result).getByText('Paper')).toBeVisible();
    expect(within(result).getByText('Rock')).toBeVisible();
  });

  it('replays a tie and finishes a best of 3 on the result screen', async () => {
    const view = begin();
    await userEvent.click(screen.getByRole('button', { name: /Best of 3/ }));
    await pick(first, 'Rock');
    await pick(second, 'Rock');
    expect(screen.getByText("It's a tie! Play that round again.")).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Next round' }));
    for (let i = 0; i < 2; i++) {
      await pick(first, 'Scissors');
      await pick(second, 'Paper');
      await userEvent.click(screen.getByRole('button', { name: /Next round|See results/ }));
    }
    expect(view.result()).toEqual({
      winnerIds: ['a'],
      scores: { a: 2, b: 0 },
      variant: 'best-of-3',
    });
  });
});
