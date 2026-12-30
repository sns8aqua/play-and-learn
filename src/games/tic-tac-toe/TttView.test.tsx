import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BOT_ID, createBotPlayer } from '@/core/players';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import { GAMES } from '@/games/registry';
import { createInitialState, reducer, selectCurrentPlayerId, type TttState } from './engine';
import { TttView } from './TttView';

const ann: Player = {
  id: 'ann',
  name: 'Ann',
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
  profileId: 'p-ann',
};
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;

function view(state: TttState, players: Player[]) {
  const dispatch = vi.fn(() => true);
  render(
    <TttView
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={selectCurrentPlayerId(state)}
      dispatch={dispatch}
    />,
  );
  return dispatch;
}

describe('Tic-Tac-Toe against the computer', () => {
  it('is offered the computer opponent in the registry', () => {
    const g = GAMES.find((x) => x.id === 'tic-tac-toe')!;
    expect(g.supportsBot).toBe(true);
    expect(g.description).not.toMatch(/no computer/i);
  });

  it('people cannot place a mark on the computer turn', () => {
    const bot = createBotPlayer('hard', [ann.colour]);
    const players = [bot, ann];
    view(createInitialState({ players, settings, rng: createRng(1) }), players);
    for (const cell of screen.getAllByRole('button', { name: /^Row/ })) expect(cell).toBeDisabled();
  });

  it('anyone can start the next round, even after the computer won', async () => {
    const bot = createBotPlayer('hard', [ann.colour]);
    const players = [bot, ann];
    let s = createInitialState({ players, settings, rng: createRng(1) });
    for (const cell of [0, 3, 1, 4, 2]) s = reducer(s, { type: 'place', cell });
    const dispatch = view(s, players);
    expect(screen.getByRole('heading', { name: 'Computer wins the round!' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next round' }));
    expect(dispatch).toHaveBeenCalledWith(BOT_ID, { type: 'nextRound' });
  });
});
