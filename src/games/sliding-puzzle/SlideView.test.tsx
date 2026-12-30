import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { GAP, type SlideAction, type SlideState } from './engine';
import { slidingPuzzleModule as mod } from './index';

const player = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: 'adult',
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

function Harness({ ids }: { ids: string[] }) {
  const [rng] = useState(() => createRng(3));
  const players = ids.map(player);
  const [state, setState] = useState<SlideState>(() =>
    mod.createInitialState({ players, settings, rng }),
  );
  const current = mod.selectCurrentPlayerId(state);
  return (
    <>
      <output data-testid="board">{state.board.join(',')}</output>
      <output data-testid="phase">{state.finished ? 'finished' : state.phase}</output>
      <mod.Component
        state={state}
        players={players}
        settings={settings}
        currentPlayerId={current}
        dispatch={(id, action: SlideAction) => {
          if (id !== current) return false;
          setState((s) => mod.reducer(s, action, { rng }));
          return true;
        }}
      />
    </>
  );
}

const movesLine = (text: string) =>
  screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === text);
const board = () => screen.getByTestId('board').textContent!.split(',').map(Number);

describe('Sliding Puzzle view', () => {
  it('picks a grid, then arrow keys move the gap and taps slide neighbours only', async () => {
    const user = userEvent.setup();
    render(<Harness ids={['Ann']} />);
    await user.click(screen.getByRole('button', { name: /Small/ }));
    const grid = screen.getByRole('group', { name: 'Puzzle board' });
    expect(within(grid).getAllByRole('button')).toHaveLength(8);

    const gap = board().indexOf(GAP);
    const dir = gap >= 3 ? 'ArrowUp' : 'ArrowDown';
    fireEvent.keyDown(grid, { key: dir });
    expect(board().indexOf(GAP)).toBe(gap >= 3 ? gap - 3 : gap + 3);
    expect(movesLine('Ann: 1 move')).toBeInTheDocument();

    // A tile that is not next to the gap does nothing.
    const stuck = within(grid)
      .getAllByRole('button')
      .find((b) => !b.getAttribute('aria-label')!.includes('can slide'))!;
    const before = board();
    await user.click(stuck);
    expect(board()).toEqual(before);
    // A tile next to the gap slides.
    await user.click(within(grid).getAllByRole('button', { name: /can slide/ })[0]!);
    expect(board()).not.toEqual(before);
  });

  it('toggles a goal preview and confirms before giving up', async () => {
    const user = userEvent.setup();
    render(<Harness ids={['Ann', 'Ben']} />);
    await user.click(screen.getByRole('button', { name: /Small/ }));
    const toggle = screen.getByRole('button', { name: 'Show the goal' });
    await user.click(toggle);
    expect(screen.getByRole('img', { name: /Goal: tiles 1 to 8 in order/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide the goal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Give up' }));
    const dialog = screen.getByRole('dialog', { name: 'Give up this puzzle?' });
    await user.click(within(dialog).getByRole('button', { name: 'Keep trying' }));
    expect(screen.getByTestId('phase')).toHaveTextContent('play');

    await user.click(screen.getByRole('button', { name: 'Give up' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Give up this puzzle?' })).getByRole('button', {
        name: 'Give up',
      }),
    );
    expect(screen.getByTestId('phase')).toHaveTextContent('between');
    expect(screen.getByText('Ann stopped after 0 moves.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Start my puzzle/ }));
    expect(movesLine('Ben: 0 moves')).toBeInTheDocument();
  });
});
