import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameDefinition, Player } from '@/core/types';
import { SessionShell } from '@/platform/session/SessionShell';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores } from '@/test/fixtures';
import { installFrames, setHidden } from '@/test/frames';
import { reactionTimeModule } from './reaction-time';
import { MAX_WAIT_MS, RESULT_HOLD_MS, SLOW_MS, type ReactionState } from './reaction-time/engine';

const game: GameDefinition = {
  id: 'reaction-time',
  name: 'Reaction Time',
  category: 'arcade',
  status: 'playable',
  icon: 'Zap',
  description: 'test',
  minPlayers: 1,
  maxPlayers: 4,
  estMinutes: 3,
  difficulty: 1,
  playMode: 'turn',
  usesEducationEngine: false,
};
const mk = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: '#123456',
  ageGroup: 'adult',
  score: 0,
});

let frames: ReturnType<typeof installFrames>;
let clock = 1000;
beforeEach(() => {
  resetStores();
  frames = installFrames();
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  frames.restore();
  setHidden(false);
});

function begin(ids = ['Ann']) {
  useSessionStore
    .getState()
    .start(
      game,
      reactionTimeModule,
      ids.map(mk),
      { difficultyMode: 'shared', sharedDifficulty: 'easy' },
      5,
    );
  function Harness() {
    const session = useSessionStore((s) => s.session)!;
    return <SessionShell session={session} onExit={() => undefined} />;
  }
  render(<Harness />);
}

const state = () => useSessionStore.getState().session!.state as ReactionState;
const pad = () => screen.getByRole('button', { name: /Start try|Wait|GO!|Get ready/ });
const space = () => fireEvent.keyDown(pad(), { key: ' ' });
const hold = () =>
  act(() => {
    vi.advanceTimersByTime(RESULT_HOLD_MS);
  });

/** Arms a try and runs frames until the signal shows (plus one frame to stamp its paint time). */
function armAndWait() {
  space();
  expect(state().phase).toBe('waiting');
  frames.advance(state().waitMs + 48);
  expect(state().phase).toBe('signal');
}

describe('Reaction Time view', () => {
  it('focuses the pad, signals with text and icon, and measures the press', () => {
    begin();
    expect(pad()).toHaveFocus();
    expect(pad()).toHaveTextContent('Start try 1');
    space();
    expect(pad()).toHaveTextContent('Wait…');
    expect(pad()).toHaveAttribute('data-tone', 'wait');
    frames.advance(state().waitMs + 48);
    expect(pad()).toHaveTextContent('GO!Tap now!');
    expect(pad()).toHaveAttribute('data-tone', 'go');
    clock += 312;
    space();
    expect(state().attempts.Ann).toEqual([{ kind: 'hit', ms: 312 }]);
    expect(screen.getByText('312 ms! Nice.')).toBeInTheDocument();
  });

  it('holds the pad after a try so it cannot flicker', () => {
    begin();
    space();
    fireEvent.keyDown(pad(), { key: ' ' }); // false start
    expect(state().attempts.Ann).toEqual([{ kind: 'early' }]);
    expect(pad()).toHaveTextContent('Get ready…');
    space();
    expect(state().phase).toBe('ready');
    hold();
    expect(pad()).toHaveTextContent('Start try 2');
    space();
    expect(state().phase).toBe('waiting');
  });

  it('counts a missed signal as slow', () => {
    begin();
    armAndWait();
    act(() => {
      vi.advanceTimersByTime(SLOW_MS);
    });
    expect(state().attempts.Ann).toEqual([{ kind: 'slow' }]);
  });

  it('the wait does not run while the session Pause dialog is open, and the try is voided', async () => {
    begin();
    space();
    frames.advance(MAX_WAIT_MS / 2);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('dialog', { name: 'Game paused' })).toBeInTheDocument();
    await act(async () => {}); // MutationObserver callbacks are microtasks
    expect(state().phase).toBe('ready');
    frames.advance(MAX_WAIT_MS * 2);
    expect(state().phase).toBe('ready');
    expect(state().attempts.Ann).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByText(/Paused, so that try did not count/)).toBeInTheDocument();
  });

  it('a hidden tab voids the try in progress', () => {
    begin();
    armAndWait();
    setHidden(true);
    expect(state().phase).toBe('ready');
    expect(state().attempts.Ann).toEqual([]);
  });

  it('plays a two-player game to the result with the lowest average winning', () => {
    begin(['Ann', 'Ben']);
    const first = state().order[0]!;
    for (let i = 0; i < 10; i++) {
      armAndWait();
      clock += state().turn === 0 ? 200 : 400;
      space();
      hold();
    }
    expect(screen.getByRole('region', { name: 'Result' })).toHaveTextContent(`${first} wins!`);
  });
});
