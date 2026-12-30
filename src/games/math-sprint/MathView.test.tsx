import { act, render, screen } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { mathSprintModule as m } from '.';
import type { MathState } from './engine';

const player = (id: string, ageGroup: Player['ageGroup'] = 'adult'): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup,
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

const seen: { state: MathState | null } = { state: null };
const latestState = () => seen.state!;
function Harness({ players, paused = false }: { players: Player[]; paused?: boolean }) {
  const [rng] = useState(() => createRng(4));
  const [state, setState] = useState(() => m.createInitialState({ players, settings, rng }));
  useEffect(() => {
    seen.state = state;
  }, [state]);
  const View = m.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={m.selectCurrentPlayerId(state)}
      paused={paused}
      dispatch={(_id, action) => {
        setState((s: MathState) => m.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

const submit = (text: string) => {
  fireEvent.change(screen.getByLabelText('Answer'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Check' }));
};

describe('Math Sprint view', () => {
  afterEach(() => vi.useRealTimers());

  it('hands over, runs a timed round with feedback, then the next player gets ready', () => {
    vi.useFakeTimers();
    render(<Harness players={[player('Ann', '7-9'), player('Ben')]} />);
    expect(screen.getByRole('heading', { name: 'Ann, get ready!' })).toBeInTheDocument();
    expect(screen.getByText('90 seconds')).toBeInTheDocument();
    expect(screen.queryByRole('timer')).toBeNull(); // the clock waits for Start
    fireEvent.click(screen.getByRole('button', { name: "Start Ann's round" }));
    expect(screen.getByRole('timer')).toHaveAccessibleName('90 seconds left');
    expect(screen.getByLabelText('Answer')).toHaveFocus();

    submit(String(latestState().problem!.answer));
    expect(screen.getByTestId('sprint-feedback')).toHaveTextContent('Correct!');
    expect(screen.getByText('Correct: 1')).toBeInTheDocument();
    expect(screen.getByLabelText('Answer')).toHaveValue('');
    const shown = latestState().problem!;
    submit(String(shown.answer + 1));
    expect(screen.getByTestId('sprint-feedback')).toHaveTextContent(
      `Not quite. ${shown.text} = ${shown.answer}`,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByTestId('sprint-feedback')).toHaveTextContent('Skipped.');
    expect(screen.getByLabelText('Answer')).toHaveFocus();

    for (let i = 0; i < 90; i++) act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('heading', { name: 'Ben, get ready!' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Time is up! Ann got 1 correct.');
    expect(screen.getByText('60 seconds')).toBeInTheDocument();
  });

  it('the timer does not run while the game is paused', () => {
    vi.useFakeTimers();
    const players = [player('Ann')];
    const { rerender } = render(<Harness players={players} />);
    fireEvent.click(screen.getByRole('button', { name: "Start Ann's round" }));
    rerender(<Harness players={players} paused />);
    for (let i = 0; i < 120; i++) act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('timer')).toHaveAccessibleName('60 seconds left, paused');
    expect(latestState().phase).toBe('playing');
  });
});
