import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Player } from '@/core/types';
import { mathSprintModule } from '@/games/math-sprint';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores, testGame } from '@/test/fixtures';
import { SessionShell } from './SessionShell';

// Phase 11: the shell tells the game it is paused, so a running round timer stops.
beforeEach(resetStores);
afterEach(() => vi.useRealTimers());

const ann: Player = {
  id: 'a',
  name: 'Ann',
  avatar: '🦊',
  colour: '#000001',
  ageGroup: 'adult',
  score: 0,
};

describe('SessionShell pause', () => {
  it('stops the Math Sprint timer while the pause dialog is open', () => {
    vi.useFakeTimers();
    useSessionStore
      .getState()
      .start(
        testGame,
        mathSprintModule,
        [ann],
        { difficultyMode: 'individual', sharedDifficulty: 'easy' },
        1,
      );
    function Harness() {
      const session = useSessionStore((s) => s.session)!;
      return <SessionShell session={session} onExit={() => undefined} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: "Start Ann's round" }));
    const tick = (n: number) => {
      for (let i = 0; i < n; i++) act(() => vi.advanceTimersByTime(1000));
    };
    tick(5);
    expect(screen.getByRole('timer')).toHaveTextContent('55s');
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    tick(120);
    expect(screen.getByRole('timer', { hidden: true })).toHaveTextContent('55s');
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    tick(5);
    expect(screen.getByRole('timer')).toHaveTextContent('50s');
  });
});
