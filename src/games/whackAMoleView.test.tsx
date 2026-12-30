import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GameDefinition, Player } from '@/core/types';
import { SessionShell } from '@/platform/session/SessionShell';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/platform/stores/settingsStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores } from '@/test/fixtures';
import { installFrames, setHidden } from '@/test/frames';
import { whackAMoleModule } from './whack-a-mole';
import { TURN_MS, type WhackState } from './whack-a-mole/engine';

const game: GameDefinition = {
  id: 'whack-a-mole',
  name: 'Whack-a-Mole',
  category: 'arcade',
  status: 'playable',
  icon: 'Target',
  description: 'test',
  minPlayers: 1,
  maxPlayers: 4,
  estMinutes: 4,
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
beforeEach(() => {
  resetStores();
  frames = installFrames();
});
afterEach(() => {
  frames.restore();
  setHidden(false);
});

function begin(ids = ['Ann']) {
  useSessionStore
    .getState()
    .start(
      game,
      whackAMoleModule,
      ids.map(mk),
      { difficultyMode: 'shared', sharedDifficulty: 'easy' },
      8,
    );
  function Harness() {
    const session = useSessionStore((s) => s.session)!;
    return <SessionShell session={session} onExit={() => undefined} />;
  }
  render(<Harness />);
  fireEvent.click(screen.getByRole('button', { name: /Start .*turn/ }));
}

const state = () => useSessionStore.getState().session!.state as WhackState;
const holes = () =>
  within(screen.getByRole('group', { name: 'Mole holes' })).getAllByRole('button');

function untilMole(): number {
  for (let i = 0; i < 400; i++) {
    const hole = state().holes.findIndex((h) => h?.kind === 'mole');
    if (hole >= 0) return hole;
    frames.advance(16);
  }
  throw new Error('no mole');
}

describe('Whack-a-Mole view', () => {
  it('shows 9 labelled holes, focuses the middle one and counts down', () => {
    begin();
    expect(holes()).toHaveLength(9);
    expect(holes()[4]).toHaveFocus();
    expect(holes()[0]).toHaveAccessibleName('Hole 1: empty');
    expect(screen.getByRole('timer')).toHaveTextContent('30 s left');
    frames.advance(2100);
    expect(screen.getByRole('timer')).toHaveTextContent('28 s left');
  });

  it('number keys whack the matching hole', () => {
    begin();
    const hole = untilMole();
    expect(holes()[hole]).toHaveAccessibleName(`Hole ${hole + 1}: mole, whack it!`);
    fireEvent.keyDown(window, { key: String(hole + 1) });
    expect(state().tally.Ann!.hits).toBe(1);
    expect(screen.getByText('Whack! Got one.')).toBeInTheDocument();
  });

  it('arrow keys move between holes and Space whacks the focused one', () => {
    begin();
    fireEvent.keyDown(holes()[4]!, { key: 'ArrowRight' });
    expect(holes()[5]).toHaveFocus();
    fireEvent.keyDown(holes()[5]!, { key: 'ArrowUp' });
    expect(holes()[2]).toHaveFocus();
    fireEvent.keyDown(holes()[2]!, { key: 'ArrowRight' }); // edge: stays
    expect(holes()[2]).toHaveFocus();
    fireEvent.keyDown(holes()[2]!, { key: ' ' });
    expect(state().last).toMatchObject({ hole: 2 });
  });

  it('a pointer press whacks without waiting for the click', () => {
    begin();
    const hole = untilMole();
    fireEvent.pointerDown(holes()[hole]!, { button: 0 });
    expect(state().tally.Ann!.hits).toBe(1);
  });

  it('time stops while the session Pause dialog is open or the tab is hidden', async () => {
    begin();
    frames.advance(1000);
    const at = state().elapsedMs;
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await act(async () => {});
    frames.advance(5000);
    expect(state().elapsedMs).toBe(at);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await act(async () => {});
    setHidden(true);
    frames.advance(5000);
    expect(state().elapsedMs).toBe(at);
    setHidden(false);
    frames.advance(1000);
    expect(state().elapsedMs).toBeGreaterThan(at);
  });

  it('reduced motion removes the pop animation', () => {
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: 'on' } });
    begin();
    const hole = untilMole();
    expect(holes()[hole]!.querySelector('[data-motion]')).toHaveAttribute('data-motion', 'reduced');
  });

  it('plays two turns to a result', () => {
    begin(['Ann', 'Ben']);
    frames.advance(TURN_MS + 200, 100);
    expect(screen.getByText(/Time's up! .* scored 0/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start .*turn/ }));
    frames.advance(TURN_MS + 200, 100);
    expect(screen.getByRole('region', { name: 'Result' })).toBeInTheDocument();
  });
});
