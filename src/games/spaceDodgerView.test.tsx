import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GameDefinition, Player } from '@/core/types';
import { SessionShell } from '@/platform/session/SessionShell';
import { DEFAULT_SETTINGS, useSettingsStore } from '@/platform/stores/settingsStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores } from '@/test/fixtures';
import { installFrames, setHidden } from '@/test/frames';
import { spaceDodgerModule } from './space-dodger';
import type { DodgerState } from './space-dodger/engine';

const game: GameDefinition = {
  id: 'space-dodger',
  name: 'Space Dodger',
  category: 'arcade',
  status: 'playable',
  icon: 'Rocket',
  description: 'test',
  minPlayers: 1,
  maxPlayers: 4,
  estMinutes: 5,
  difficulty: 2,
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
      spaceDodgerModule,
      ids.map(mk),
      { difficultyMode: 'shared', sharedDifficulty: 'easy' },
      8,
    );
  function Harness() {
    const session = useSessionStore((s) => s.session)!;
    return <SessionShell session={session} onExit={() => undefined} />;
  }
  render(<Harness />);
}

const state = () => useSessionStore.getState().session!.state as DodgerState;
const field = () => screen.getByRole('img', { name: /Space field/ });
const shipX = () => Number(field().getAttribute('data-ship-x'));
const time = () => screen.getByText(/^Time \d+\.\d s$/).textContent;

function startRun(mode: 'Normal' | RegExp = 'Normal') {
  begin();
  fireEvent.click(screen.getByRole('button', { name: mode }));
  fireEvent.click(screen.getByRole('button', { name: "Start Ann's run" }));
}

describe('Space Dodger view', () => {
  it('the first player picks a mode, then each run starts on demand', () => {
    begin();
    expect(screen.getByRole('button', { name: /Normal/ })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: /Calm/ }));
    expect(state().mode).toBe('calm');
    expect(screen.getByText('Calm mode')).toBeInTheDocument();
    expect(time()).toBe('Time 0.0 s');
    frames.advance(500);
    expect(time()).toBe('Time 0.0 s'); // nothing runs before Start
  });

  it('reduced motion turns calm mode on automatically', () => {
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: 'on' } });
    begin();
    expect(state()).toMatchObject({ phase: 'play', mode: 'calm' });
    expect(screen.getByText('Calm mode is on because reduced motion is on.')).toBeInTheDocument();
  });

  it('runs on the frame loop and steers with the arrow keys and the buttons', () => {
    startRun();
    frames.advance(1000);
    expect(time()).toMatch(/Time 0\.9|Time 1\.0/);
    expect(shipX()).toBe(0.5);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    frames.advance(300);
    fireEvent.keyUp(window, { key: 'ArrowLeft' });
    const afterLeft = shipX();
    expect(afterLeft).toBeLessThan(0.5);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Steer right' }), { pointerId: 1 });
    frames.advance(300);
    fireEvent.pointerUp(screen.getByRole('button', { name: 'Steer right' }), { pointerId: 1 });
    expect(shipX()).toBeGreaterThan(afterLeft);
    expect(state().survived.Ann).toBeNull(); // the session is untouched until the run ends
  });

  it('P pauses and resumes; paused time does not count', () => {
    startRun();
    frames.advance(500);
    fireEvent.keyDown(window, { key: 'p' });
    expect(screen.getByText('Paused. Press P or Resume to carry on.')).toBeInTheDocument();
    const frozen = time();
    frames.advance(3000);
    expect(time()).toBe(frozen);
    fireEvent.click(screen.getByRole('button', { name: 'Resume run' }));
    frames.advance(500);
    expect(time()).not.toBe(frozen);
  });

  it('the session Pause dialog pauses the run', async () => {
    startRun();
    frames.advance(500);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await act(async () => {});
    const frozen = time();
    frames.advance(3000);
    expect(time()).toBe(frozen);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await act(async () => {});
    frames.advance(500);
    expect(time()).not.toBe(frozen);
  });

  it('a hidden tab pauses and stays paused until the player resumes', () => {
    startRun();
    frames.advance(500);
    setHidden(true);
    const frozen = time();
    setHidden(false);
    frames.advance(2000);
    expect(time()).toBe(frozen);
    expect(screen.getByRole('button', { name: 'Resume run' })).toBeInTheDocument();
  });

  it('a crash ends the run; the session replays it and shows the result', () => {
    startRun();
    frames.advance(240_000, 100);
    expect(screen.getByText(/^Bang! Ann survived \d+\.\d s\.$/)).toBeInTheDocument();
    const shown = Number(time()!.match(/[\d.]+/)![0]);
    fireEvent.click(screen.getByRole('button', { name: 'See results' }));
    const result = screen.getByRole('region', { name: 'Result' });
    expect(result).toHaveTextContent('Great round, Ann!');
    expect(result).toHaveTextContent(String(Math.floor(shown)));
  });
});
