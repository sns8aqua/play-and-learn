import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player, Rng } from '@/core/types';
import {
  IN_YARD,
  createInitialState,
  reducer,
  selectCurrentPlayerId,
  type LudoState,
} from './engine';
import { LudoView } from './LudoView';
import { describeEvent } from './text';

const motion = vi.hoisted(() => ({ reduce: false }));
vi.mock('@/platform/motion/useMotion', async (orig) => ({
  ...(await orig<typeof import('@/platform/motion/useMotion')>()),
  useReduceMotion: () => motion.reduce,
}));
beforeEach(() => {
  motion.reduce = false;
});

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
const dice = (v: number): Rng => ({ ...createRng(1), int: () => v - 1 });
const start = () => createInitialState({ players: [ann, ben], settings, rng: createRng(1) });

function view(state: LudoState) {
  const dispatch = vi.fn(() => true);
  const utils = render(
    <LudoView
      state={state}
      players={[ann, ben]}
      settings={settings}
      currentPlayerId={selectCurrentPlayerId(state)}
      dispatch={dispatch}
    />,
  );
  return { dispatch, ...utils };
}

describe('Ludo view', () => {
  it('draws every token with its owner, number and place, and a shape legend', () => {
    view(start());
    expect(screen.getByRole('img', { name: 'Ann token 1, in the yard' })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /token \d, in the yard/ })).toHaveLength(8);
    expect(screen.getByRole('list', { name: 'Tokens' })).toHaveTextContent('Ann (circle)');
    expect(screen.getByRole('list', { name: 'Tokens' })).toHaveTextContent('Ben (square)');
  });

  it('rolling dispatches for the player on turn', async () => {
    const { dispatch } = view(start());
    await userEvent.click(screen.getByRole('button', { name: 'Roll dice (Ann)' }));
    expect(dispatch).toHaveBeenCalledWith('ann', { type: 'roll' });
  });

  it('offers a button per movable token after a roll with several choices', async () => {
    let s: LudoState = {
      ...start(),
      tokens: { ann: [10, IN_YARD, 55, IN_YARD], ben: [IN_YARD, IN_YARD, IN_YARD, IN_YARD] },
    };
    s = reducer(s, { type: 'roll' }, { rng: dice(6) });
    const { dispatch } = view(s);
    const group = screen.getByRole('group', { name: 'Choose a token' });
    const buttons = group.querySelectorAll('button');
    expect([...buttons].map((b) => b.textContent)).toEqual([
      'Token 1: move 6 (now 10 of 56 steps)',
      'Token 2: bring it out',
      'Token 4: bring it out',
    ]);
    expect(screen.getByRole('button', { name: 'Roll dice (Ann)' })).toBeDisabled();
    await userEvent.click(buttons[1]!);
    expect(dispatch).toHaveBeenCalledWith('ann', { type: 'move', token: 1 });
  });

  it('under reduced motion a move settles at once', async () => {
    motion.reduce = true;
    const s = reducer(start(), { type: 'roll' }, { rng: dice(6) });
    const moved = reducer(s, { type: 'move', token: 0 }, { rng: createRng(1) });
    const { dispatch } = view(moved);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
    expect(dispatch).toHaveBeenCalledWith('ann', { type: 'settle' });
    expect(screen.getByRole('img', { name: 'Ann token 1, 0 of 56 steps' })).toBeInTheDocument();
  });

  it('announces captures, sixes and blocked rolls in words', () => {
    const players = [ann, ben];
    expect(describeEvent({ kind: 'noMove', playerId: 'ann', roll: 6 }, players)).toBe(
      'Ann rolled 6: no token can move. Roll again!',
    );
    expect(describeEvent({ kind: 'threeSixes', playerId: 'ben', roll: 6 }, players)).toMatch(
      /three sixes/,
    );
    const move = {
      playerId: 'ann',
      token: 0,
      roll: 3,
      from: 27,
      to: 30,
      steps: [],
      captured: [{ playerId: 'ben', token: 1, from: 4 }],
    };
    expect(describeEvent({ kind: 'moved', playerId: 'ann', roll: 3, move }, players)).toBe(
      "Ann rolled 3 and moved token 1 3 squares. Caught Ben's token 2: back to the yard!",
    );
  });
});
