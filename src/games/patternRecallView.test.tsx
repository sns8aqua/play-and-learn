import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { patternRecallModule as mod } from './pattern-recall';
import { TILE_ART } from './pattern-recall/art';
import { TILES } from './pattern-recall/data/tiles';
import type { RecallAction, RecallState } from './pattern-recall/engine';
import { SPEED_BY_AGE, playbackSchedule } from './pattern-recall/schedule';

// Lives outside the game folder because it sets the reduced-motion option in the settings store.

const player = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: 'adult',
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

function Harness({ ids }: { ids: string[] }) {
  const [rng] = useState(() => createRng(12));
  const players = ids.map(player);
  const [state, setState] = useState<RecallState>(() =>
    mod.createInitialState({ players, settings, rng }),
  );
  const current = mod.selectCurrentPlayerId(state);
  return (
    <>
      <output data-testid="seq">{state.sequence.join(',')}</output>
      <output data-testid="phase">{state.finished ? 'finished' : state.phase}</output>
      <mod.Component
        state={state}
        players={players}
        settings={settings}
        currentPlayerId={current}
        dispatch={(id, action: RecallAction) => {
          if (id !== current) return false;
          setState((s) => mod.reducer(s, action, { rng }));
          return true;
        }}
      />
    </>
  );
}

const sequence = () => screen.getByTestId('seq').textContent!.split(',').map(Number);
const phase = () => screen.getByTestId('phase').textContent;
const tile = (i: number) =>
  within(screen.getByRole('group', { name: 'Pattern tiles' })).getByRole('button', {
    name: new RegExp(`^${TILE_ART[TILES[i]!].name}`),
  });
const litTiles = () => document.querySelectorAll('[data-lit="true"]');
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  useSettingsStore.getState().update({ reducedMotion: 'system' });
});

describe('Pattern Recall view', () => {
  it('full motion: flashes each tile on the schedule, then lets the player repeat', () => {
    useSettingsStore.getState().update({ reducedMotion: 'off' });
    render(<Harness ids={['Ann']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start my turn' }));
    const seq = sequence();
    expect(seq).toHaveLength(2); // adults start at 2
    const { flashes, totalMs } = playbackSchedule(seq, SPEED_BY_AGE.adult);
    expect(litTiles()).toHaveLength(0);
    let now = 0;
    for (const f of flashes) {
      advance(f.at - now);
      expect(litTiles()).toHaveLength(1);
      expect(tile(f.tile)).toHaveAttribute('data-lit', 'true');
      advance(f.until - f.at);
      expect(litTiles()).toHaveLength(0);
      now = f.until;
    }
    expect(phase()).toBe('watch');
    // Presses while the pattern plays are ignored.
    fireEvent.click(tile(seq[0]!));
    expect(phase()).toBe('watch');
    expect(screen.queryByRole('list', { name: 'Pattern order' })).toBeNull();
    advance(totalMs - now);
    expect(phase()).toBe('repeat');
    expect(screen.getByText('Your turn: tile 1 of 2.')).toBeInTheDocument();

    for (const t of seq) fireEvent.click(tile(t));
    expect(phase()).toBe('watch');
    expect(sequence()).toHaveLength(3);
    expect(screen.getByText('Well done! Watch the pattern: 3 tiles.')).toBeInTheDocument();
  });

  it('reduced motion: a static numbered pattern replaces the flashing', () => {
    useSettingsStore.getState().update({ reducedMotion: 'on' });
    render(<Harness ids={['Ann', 'Ben']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start my turn' }));
    const seq = sequence();
    const order = screen.getByRole('list', { name: 'Pattern order' });
    expect(
      within(order)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(seq.map((t, i) => `${i + 1}. ${TILE_ART[TILES[t]!].name}`));
    expect(tile(seq[0]!)).toHaveAccessibleName(/number 1( and \d+)? in the pattern/);
    // Nothing flashes and nothing times out: the player says when they are ready.
    advance(20_000);
    expect(litTiles()).toHaveLength(0);
    expect(phase()).toBe('watch');

    fireEvent.click(screen.getByRole('button', { name: "I'm ready" }));
    expect(phase()).toBe('repeat');
    expect(screen.queryByRole('list', { name: 'Pattern order' })).toBeNull();
    expect(tile(seq[0]!)).not.toHaveAccessibleName(/in the pattern/);

    fireEvent.click(tile((seq[0]! + 1) % 6)); // wrong
    expect(phase()).toBe('ready');
    expect(screen.getByText('Oops! Ann remembered 0 in a row.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ben, get ready!' })).toBeInTheDocument();
  });
});
