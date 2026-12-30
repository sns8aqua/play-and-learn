import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Player } from '@/core/types';
import { renderModule } from '@/test/renderModule';
import { FUSE_MAX_TICKS, TICK_MS } from './engine';
import { hotPotatoModule } from './index';

const mk = (id: string, name: string): Player => ({
  id,
  name,
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: '7-9',
  score: 0,
});
const players = [mk('a', 'Ann'), mk('b', 'Ben'), mk('c', 'Cy')];

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const click = (name: string | RegExp) => act(() => screen.getByRole('button', { name }).click());

describe('Hot Potato view', () => {
  it('lights the fuse, passes the potato on and pops after the hidden fuse', () => {
    const view = renderModule(hotPotatoModule, players, { seed: 3 });
    expect(screen.getByRole('heading', { name: 'Ann starts' })).toBeVisible();
    click(/Light the fuse/);
    expect(screen.getByRole('heading', { name: 'Ann has the potato!' })).toBeVisible();
    click('Pass to Ben');
    expect(screen.getByRole('heading', { name: 'Ben has the potato!' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Pass to Cy' })).toHaveFocus();

    // The indicator never changes while the fuse burns: nothing to read the fuse from.
    const indicator = () => screen.getByRole('img', { name: /potato is warm/ });
    const before = indicator().textContent;
    act(() => vi.advanceTimersByTime(TICK_MS * 10));
    expect(indicator().textContent).toBe(before);
    expect(document.body.textContent).not.toMatch(/\d+\s*(s|sec|seconds|ticks)\b/);

    act(() => vi.advanceTimersByTime(TICK_MS * FUSE_MAX_TICKS));
    expect(screen.getByRole('heading', { name: 'Pop!' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Ben was holding the potato and loses a life.',
    );
    expect(view.state().lives).toEqual({ a: 3, b: 2, c: 3 });
    click('Next round');
    expect(screen.getByRole('heading', { name: 'Cy starts' })).toBeVisible();
  });

  it('keeps the fuse still while paused', () => {
    const view = renderModule(hotPotatoModule, players, { paused: true });
    click(/Light the fuse/);
    act(() => vi.advanceTimersByTime(TICK_MS * FUSE_MAX_TICKS * 2));
    expect(view.state()).toMatchObject({ phase: 'burning', elapsed: 0 });
  });
});
