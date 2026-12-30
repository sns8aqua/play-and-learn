import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BOT_ID, createBotPlayer } from '@/core/players';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import { ConnectFourView } from './ConnectFourView';
import { createInitialState, reducer, selectCurrentPlayerId, type C4State } from './engine';

const ann: Player = {
  id: 'ann',
  name: 'Ann',
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
};
const ben: Player = { ...ann, id: 'ben', name: 'Ben', colour: '#3b82f6' };
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;

function view(state: C4State, players: Player[]) {
  const dispatch = vi.fn(() => true);
  render(
    <ConnectFourView
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={selectCurrentPlayerId(state)}
      dispatch={dispatch}
    />,
  );
  return dispatch;
}
const start = (players: Player[]) => createInitialState({ players, settings, rng: createRng(1) });
const play = (s: C4State, ...cols: number[]) =>
  cols.reduce((st, column) => reducer(st, { type: 'drop', column }), s);
const column = (n: number) => screen.getByRole('button', { name: new RegExp(`^Column ${n},`) });

describe('Connect Four view', () => {
  it('drops a disc in the clicked column for the player on turn', async () => {
    const dispatch = view(start([ann, ben]), [ann, ben]);
    expect(screen.getByRole('list', { name: 'Discs' })).toHaveTextContent('Star = Ann');
    expect(screen.getByRole('list', { name: 'Discs' })).toHaveTextContent('Heart = Ben');
    await userEvent.click(column(4));
    expect(dispatch).toHaveBeenCalledWith('ann', { type: 'drop', column: 3 });
  });

  it('columns can be reached with arrow keys and played with Enter', async () => {
    const dispatch = view(start([ann, ben]), [ann, ben]);
    column(1).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(column(3)).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(column(7)).toHaveFocus();
    await userEvent.keyboard('{Home}{Enter}');
    expect(dispatch).toHaveBeenCalledWith('ann', { type: 'drop', column: 0 });
  });

  it('a full column says so and does nothing', async () => {
    const s = play(start([ann, ben]), 0, 0, 0, 0, 0, 0);
    const dispatch = view(s, [ann, ben]);
    expect(column(1)).toHaveAccessibleName('Column 1, full');
    expect(column(1)).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(column(1));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('people cannot drop a disc on the computer turn', async () => {
    const bot = createBotPlayer('hard', [ann.colour]);
    const dispatch = view(start([bot, ann]), [bot, ann]);
    for (let c = 1; c <= 7; c++) expect(column(c)).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(column(4));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('highlights the winning four and anyone can start the next round', async () => {
    const bot = createBotPlayer('hard', [ann.colour]);
    const s = play(start([bot, ann]), 0, 0, 1, 1, 2, 2, 3);
    const dispatch = view(s, [bot, ann]);
    expect(document.querySelectorAll('[data-win]')).toHaveLength(4);
    expect(screen.getByRole('heading', { name: 'Computer wins the round!' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next round' }));
    expect(dispatch).toHaveBeenCalledWith(BOT_ID, { type: 'nextRound' });
  });
});
