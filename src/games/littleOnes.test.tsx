import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Player } from '@/core/types';
import { installFrames } from '@/test/frames';
import { renderModule } from '@/test/renderModule';
import { bubblePopModule } from './bubble-pop';
import { PER_ROUND, ROUNDS, type BubbleState } from './bubble-pop/engine';
import { candyDropModule } from './candy-drop';
import { colourDinoModule } from './colour-dino';
import { dinoEggsModule } from './dino-eggs';
import { dinoMatchModule } from './dino-match';
import type { MatchState } from './dino-match/engine';
import { dinoMazeModule } from './dino-maze';
import { DIRS, canMove, type MazeState } from './dino-maze/engine';
import { GAMES } from './registry';

const kid: Player = {
  id: 'kid',
  name: 'Kid',
  avatar: 'x',
  colour: '#123456',
  ageGroup: '4-6',
  score: 0,
};

let frames: ReturnType<typeof installFrames>;
beforeEach(() => {
  frames = installFrames();
});
afterEach(() => frames.restore());

describe('Little Ones registry', () => {
  it('lists six solo games for small children, all playable', () => {
    const little = GAMES.filter((g) => g.category === 'little');
    expect(little.map((g) => g.id).sort()).toEqual([
      'bubble-pop',
      'candy-drop',
      'colour-dino',
      'dino-eggs',
      'dino-match',
      'dino-maze',
    ]);
    for (const g of little) {
      expect(g.status).toBe('playable');
      expect(g.minPlayers).toBe(1);
      expect(g.maxPlayers).toBe(1);
    }
  });
});

describe('Bubble Pop view', () => {
  it('asks for a colour, pops it, and a wrong colour changes nothing', () => {
    const view = renderModule(bubblePopModule, [kid], { seed: 3 });
    const s = () => view.state() as BubbleState;
    const target = s().targets[0]!;
    expect(screen.getByRole('status')).toHaveTextContent(`Pop the ${target} bubbles!`);

    const wrong = screen
      .queryAllByRole('button')
      .find((b) => !b.getAttribute('aria-label')?.startsWith(target));
    if (wrong) fireEvent.click(wrong);
    expect(s().total).toBe(0);

    fireEvent.click(screen.getAllByRole('button', { name: `${target} bubble` })[0]!);
    expect(s().total).toBe(1);
    expect(s().popped).toBe(1);
  });

  it('keeps bubbles moving and can be played to the happy end', () => {
    const view = renderModule(bubblePopModule, [kid], { seed: 5 });
    const s = () => view.state() as BubbleState;
    frames.advance(500);
    for (let i = 0; i < ROUNDS * PER_ROUND; i++) {
      const target = s().targets[s().round]!;
      fireEvent.click(screen.getAllByRole('button', { name: `${target} bubble` })[0]!);
    }
    expect(view.result()).toEqual({ winnerIds: [], scores: { kid: ROUNDS * PER_ROUND } });
  });

  it('stops moving while paused', () => {
    renderModule(bubblePopModule, [kid], { paused: true });
    const before = screen.getAllByRole('button')[0]!.getAttribute('style');
    frames.advance(500);
    expect(screen.getAllByRole('button')[0]!.getAttribute('style')).toBe(before);
  });
});

describe('Dino Maze view', () => {
  it('walks with the arrow buttons and bumps softly on a wall', () => {
    const view = renderModule(dinoMazeModule, [kid], { seed: 4 });
    const s = () => view.state() as MazeState;
    const open = DIRS.find((d) => canMove(s().maze, s().pos, d))!;
    const closed = DIRS.find((d) => !canMove(s().maze, s().pos, d))!;
    const label = { N: 'Up', E: 'Right', S: 'Down', W: 'Left' } as const;

    fireEvent.click(screen.getByRole('button', { name: label[closed] }));
    expect(s().steps).toBe(0);
    expect(screen.getByRole('status')).toHaveTextContent('Oops, a wall');

    fireEvent.click(screen.getByRole('button', { name: label[open] }));
    expect(s().steps).toBe(1);
  });

  it('also moves with the keyboard', () => {
    const view = renderModule(dinoMazeModule, [kid], { seed: 4 });
    const s = () => view.state() as MazeState;
    const open = DIRS.find((d) => canMove(s().maze, s().pos, d))!;
    const key = { N: 'ArrowUp', E: 'ArrowRight', S: 'ArrowDown', W: 'ArrowLeft' }[open];
    fireEvent.keyDown(window, { key });
    expect(s().steps).toBe(1);
  });
});

describe('Colour the Dino view', () => {
  it('paints with the chosen colour and finishes with Done', () => {
    const view = renderModule(colourDinoModule, [kid]);
    fireEvent.click(screen.getByRole('radio', { name: 'Blue' }));
    fireEvent.click(screen.getByRole('button', { name: /^Dino body/ }));
    expect(screen.getByRole('button', { name: 'Dino body, painted blue' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Done/ }));
    expect(view.result()).toEqual({ winnerIds: [], scores: { kid: 1 } });
  });

  it('Done is disabled until something is painted, and parts work from the keyboard', () => {
    renderModule(colourDinoModule, [kid]);
    expect(screen.getByRole('button', { name: /Done/ })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('button', { name: /^Sun/ }), { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Sun, painted red' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Done/ })).toBeEnabled();
  });
});

describe('Candy Drop view', () => {
  it('feeds the waiting dino on level 1 and moves to level 2', () => {
    renderModule(candyDropModule, [kid]);
    expect(screen.getByText('Level 1 of 3')).toBeInTheDocument();
    act(() => frames.advance(100));
    fireEvent.click(screen.getByRole('button', { name: 'Cut the rope' }));
    expect(screen.getByText('Level 2 of 3')).toBeInTheDocument();
  });
});

describe('Dino Eggs view', () => {
  it('cracks an egg with taps and hatches a baby dino', () => {
    const view = renderModule(dinoEggsModule, [kid], { seed: 2 });
    const egg = () => screen.getByRole('button', { name: /^Egg 1/ });
    fireEvent.click(egg());
    fireEvent.click(egg());
    fireEvent.click(egg());
    expect(screen.getByRole('button', { name: 'Baby dino 1' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('It hatched!');
    for (const n of [2, 3, 4]) {
      for (let i = 0; i < 3; i++)
        fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Egg ${n}`) }));
    }
    expect(view.result()).toEqual({ winnerIds: [], scores: { kid: 4 } });
  });
});

describe('Dino Match view', () => {
  it('flips cards, shows a mismatch, then turns it back on its own', () => {
    vi.useFakeTimers();
    try {
      const view = renderModule(dinoMatchModule, [kid], { seed: 1 });
      const s = () => view.state() as MatchState;
      const first = s().cards[0]!;
      const other = s().cards.find((c) => c.face !== first.face)!;
      const hidden = () => screen.getAllByRole('button', { name: 'Hidden card' });
      expect(hidden()).toHaveLength(6);
      fireEvent.click(hidden()[first.id]!);
      fireEvent.click(screen.getAllByRole('button')[other.id]!);
      expect(s().up).toHaveLength(2);
      act(() => {
        vi.advanceTimersByTime(1200);
      });
      expect(s().up).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
