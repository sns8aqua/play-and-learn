import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameTimer } from './GameTimer';
import { timerAnnouncement } from './timerAnnouncement';

const live = () => document.querySelector('[aria-live="polite"]')!;
const tick = (seconds: number) => {
  for (let i = 0; i < seconds; i++) act(() => vi.advanceTimersByTime(1000));
};

describe('GameTimer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts down, announces politely only at the marks, and expires once', () => {
    const onExpire = vi.fn();
    const { rerender } = render(<GameTimer seconds={35} resetKey={1} onExpire={onExpire} />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveAccessibleName('35 seconds left');
    expect(timer).toHaveAttribute('tabindex', '0'); // keyboard users can reach it
    expect(timer).not.toHaveAttribute('aria-live'); // the count itself is not read every second
    expect(live()).toHaveTextContent('');
    const heard = new Set<string>();
    for (let s = 0; s < 35; s++) {
      tick(1);
      heard.add(live().textContent ?? '');
    }
    expect([...heard].filter(Boolean)).toEqual([
      '30 seconds left',
      '10 seconds left',
      'Time is up',
    ]);
    expect(onExpire).toHaveBeenCalledTimes(1);
    // A re-render with a new callback does not fire it again.
    const again = vi.fn();
    rerender(<GameTimer seconds={35} resetKey={1} onExpire={again} />);
    tick(3);
    expect(again).not.toHaveBeenCalled();
  });

  it('stops while paused and restarts when the key changes', () => {
    const onExpire = vi.fn();
    const { rerender } = render(<GameTimer seconds={5} resetKey="a" paused onExpire={onExpire} />);
    tick(10);
    expect(screen.getByRole('timer')).toHaveAccessibleName('5 seconds left, paused');
    rerender(<GameTimer seconds={5} resetKey="a" onExpire={onExpire} />);
    tick(2);
    expect(screen.getByRole('timer')).toHaveTextContent('3s');
    rerender(<GameTimer seconds={5} resetKey="b" onExpire={onExpire} />);
    expect(screen.getByRole('timer')).toHaveTextContent('5s');
    tick(5);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});

describe('timerAnnouncement', () => {
  it('ignores marks at or above the round length', () => {
    expect(timerAnnouncement(3, 3, [30, 10])).toBe('');
    expect(timerAnnouncement(60, 60, [60, 30])).toBe('');
    expect(timerAnnouncement(29, 60, [30, 10])).toBe('30 seconds left');
    expect(timerAnnouncement(0, 3, [])).toBe('Time is up');
  });
});
