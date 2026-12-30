import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hotPotatoModule } from '@/games/hot-potato';
import { SessionShell } from '@/platform/session/SessionShell';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores, testGame } from '@/test/fixtures';
import { e2eTimeScale } from './testClock';
import { useTicker } from './useTicker';

function Ticker({ onTick, running }: { onTick: () => void; running: boolean }) {
  useTicker(onTick, 1000, running);
  return null;
}

afterEach(() => {
  delete window.__palTimeScale;
  vi.useRealTimers();
});

describe('party timers', () => {
  it('the e2e time scale is inert outside the e2e build', () => {
    expect(import.meta.env.MODE).not.toBe('e2e');
    window.__palTimeScale = 0.01;
    expect(e2eTimeScale()).toBe(1);
  });

  it('ticks while running and stops when paused', () => {
    vi.useFakeTimers();
    const onTick = vi.fn();
    const { rerender } = render(<Ticker onTick={onTick} running />);
    act(() => vi.advanceTimersByTime(3000));
    expect(onTick).toHaveBeenCalledTimes(3);
    rerender(<Ticker onTick={onTick} running={false} />);
    act(() => vi.advanceTimersByTime(5000));
    expect(onTick).toHaveBeenCalledTimes(3);
  });

  it('uses the latest callback without restarting the interval', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Ticker onTick={first} running />);
    act(() => vi.advanceTimersByTime(600));
    rerender(<Ticker onTick={second} running />);
    act(() => vi.advanceTimersByTime(400));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('pause reaches timed games', () => {
  it('the platform pause dialog stops the Hot Potato fuse', () => {
    resetStores();
    vi.useFakeTimers();
    const mk = (id: string) => ({
      id,
      name: id.toUpperCase(),
      avatar: '🦊',
      colour: '#ef4444',
      ageGroup: '7-9' as const,
      score: 0,
    });
    useSessionStore
      .getState()
      .start(
        { ...testGame, id: 'hot-potato' },
        hotPotatoModule,
        [mk('a'), mk('b')],
        { difficultyMode: 'individual', sharedDifficulty: 'easy' },
        5,
      );
    function Harness() {
      const session = useSessionStore((s) => s.session)!;
      return <SessionShell session={session} onExit={() => undefined} />;
    }
    render(<Harness />);
    const state = () => useSessionStore.getState().session!.state as { elapsed: number };
    act(() => screen.getByRole('button', { name: /Light the fuse/ }).click());
    act(() => vi.advanceTimersByTime(1000));
    const elapsed = state().elapsed;
    expect(elapsed).toBeGreaterThan(0);
    act(() => screen.getByRole('button', { name: 'Pause' }).click());
    act(() => vi.advanceTimersByTime(60_000));
    expect(state().elapsed).toBe(elapsed);
    act(() => screen.getByRole('button', { name: 'Resume' }).click());
    act(() => vi.advanceTimersByTime(1000));
    expect(state().elapsed).toBeGreaterThan(elapsed);
  });
});
