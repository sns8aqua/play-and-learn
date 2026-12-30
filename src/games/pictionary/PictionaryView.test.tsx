import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Player } from '@/core/types';
import { renderModule } from '@/test/renderModule';
import { PICTIONARY_WORDS } from './data/words';
import { PICTIONARY_SECONDS } from './engine';
import { pictionaryModule } from './index';

const mk = (id: string, name: string): Player => ({
  id,
  name,
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: '7-9',
  score: 0,
});
const players = [mk('a', 'Ann'), mk('b', 'Ben')];

beforeEach(() => {
  vi.useFakeTimers();
  // jsdom has no 2D canvas; painting is skipped, the stroke model is still exercised.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const click = (name: string | RegExp) => act(() => screen.getByRole('button', { name }).click());
const board = () => screen.getByRole('img', { name: /Drawing board/ });
function draw(from: [number, number], to: [number, number], pointerId = 1) {
  fireEvent.pointerDown(board(), { pointerId, clientX: from[0], clientY: from[1] });
  fireEvent.pointerMove(board(), { pointerId, clientX: to[0], clientY: to[1] });
  fireEvent.pointerUp(board(), { pointerId });
}
const strokes = () => Number(board().getAttribute('data-strokes'));

function startTurn() {
  click(/I'm /);
  click(/Start the timer/);
}

describe('Pictionary view', () => {
  it('hides the word on the cover screen and on the drawing board', () => {
    const view = renderModule(pictionaryModule, players, { seed: 6 });
    const word = view.state().word!.text;
    expect(document.body.textContent).not.toContain(word);
    click(/I'm Ann/);
    expect(screen.getByRole('region', { name: 'Your secret word' })).toHaveTextContent(word);
    click(/Start the timer/);
    expect(board()).toBeVisible();
    expect(document.body.textContent).not.toContain(word);
    expect(document.body.innerHTML).not.toContain(word);
    expect(screen.getByRole('timer')).toHaveTextContent(`${PICTIONARY_SECONDS} s left`);
    expect(PICTIONARY_WORDS.some((w) => w.category === 'Actions')).toBe(false);
  });

  it('draws, undoes and clears; the drawing survives "Got it" -> "Back"', () => {
    renderModule(pictionaryModule, players, { seed: 1 });
    startTurn();
    expect(screen.getByRole('button', { name: /Undo/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Clear/ })).toBeDisabled();
    draw([1, 1], [40, 40]);
    click(/Red/);
    expect(screen.getByRole('button', { name: /Red/ })).toHaveAttribute('aria-pressed', 'true');
    click(/Thick/);
    draw([5, 5], [60, 30]);
    expect(strokes()).toBe(2);
    click(/Undo/);
    expect(strokes()).toBe(1);
    click(/Clear/);
    expect(strokes()).toBe(0);
    click(/Undo/); // clear is undoable
    expect(strokes()).toBe(1);

    click(/Got it/);
    click('Back, nobody yet');
    expect(strokes()).toBe(1);
    expect(screen.getByRole('button', { name: /Red/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores a second finger while one is drawing', () => {
    renderModule(pictionaryModule, players);
    startTurn();
    fireEvent.pointerDown(board(), { pointerId: 1, clientX: 1, clientY: 1 });
    fireEvent.pointerDown(board(), { pointerId: 2, clientX: 9, clientY: 9 });
    fireEvent.pointerUp(board(), { pointerId: 1 });
    expect(strokes()).toBe(1);
  });

  it('starts every turn on a blank board and ends on time-out', () => {
    renderModule(pictionaryModule, players, { seed: 3 });
    startTurn();
    draw([1, 1], [30, 30]);
    act(() => vi.advanceTimersByTime(PICTIONARY_SECONDS * 1000));
    expect(screen.getByRole('status')).toHaveTextContent('Time is up!');
    click('Next player');
    startTurn();
    expect(strokes()).toBe(0);
  });
});
