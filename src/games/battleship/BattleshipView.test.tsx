import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import { BattleshipView } from './BattleshipView';
import {
  coord,
  createInitialState,
  fleetCells,
  reducer,
  selectCurrentPlayerId,
  type BattleshipAction,
  type BattleshipState,
} from './engine';

const ann: Player = {
  id: 'ann',
  name: 'Ann',
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
};
const ben: Player = { ...ann, id: 'ben', name: 'Ben', colour: '#3b82f6' };
const players = [ann, ben];
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const rng = createRng(3);

/** The real engine behind the view, with the platform's turn guard. */
function Harness({
  initial,
  onState,
}: {
  initial: BattleshipState;
  onState?: (s: BattleshipState) => void;
}) {
  const [state, setState] = useState(initial);
  const dispatch = (id: string, action: BattleshipAction) => {
    if (selectCurrentPlayerId(state) !== id) return false;
    const next = reducer(state, action, { rng });
    setState(next);
    onState?.(next);
    return true;
  };
  return (
    <BattleshipView
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={selectCurrentPlayerId(state)}
      dispatch={dispatch}
    />
  );
}

const act = (s: BattleshipState, ...actions: BattleshipAction[]) =>
  actions.reduce((st, a) => reducer(st, a, { rng: createRng(7) }), s);
/** Both fleets placed by "place my ships for me"; battle about to start (covered, Ann first). */
function readyToBattle(): BattleshipState {
  const s = act(createInitialState({ players, settings, rng }), {
    type: 'chooseFleet',
    fleet: 'short',
  });
  return act(
    s,
    { type: 'reveal' },
    { type: 'autoPlace' },
    { type: 'confirmFleet' },
    { type: 'reveal' },
    { type: 'autoPlace' },
    { type: 'confirmFleet' },
  );
}
const cellsIn = (name: RegExp) =>
  [...screen.getByRole('grid', { name }).querySelectorAll('[role="gridcell"] > [aria-label]')].map(
    (el) => el.getAttribute('aria-label')!,
  );

describe('Battleship view', () => {
  it('the first player picks a fleet; then a cover hides the board', async () => {
    render(<Harness initial={createInitialState({ players, settings, rng })} />);
    await userEvent.click(screen.getByRole('button', { name: /Short: 6 x 6, 3 ships/ }));
    expect(screen.getByRole('region', { name: 'Pass the device' })).toBeInTheDocument();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: "I'm Ann, show my board" }));
    expect(screen.getByRole('grid', { name: /Your fleet/ })).toBeInTheDocument();
  });

  it('places ships by hand, can turn them, and only finishes when all are placed', async () => {
    let latest: BattleshipState | null = null;
    const s = act(
      createInitialState({ players, settings, rng }),
      { type: 'chooseFleet', fleet: 'short' },
      { type: 'reveal' },
    );
    render(<Harness initial={s} onState={(x) => (latest = x)} />);
    const done = screen.getByRole('button', { name: /Done, hide my fleet/ });
    expect(done).toBeDisabled();
    const cell = (r: number, c: number) =>
      screen.getByRole('button', { name: new RegExp(`^${coord(r, c)},`) });
    await userEvent.click(cell(0, 5)); // the Cruiser (3) does not fit across from F1
    expect(screen.getByText(/does not fit there/)).toBeInTheDocument();
    await userEvent.click(cell(0, 0));
    expect(cell(0, 2)).toHaveAccessibleName('C1, your Cruiser');
    await userEvent.click(screen.getByRole('button', { name: /Across/ })); // now Down
    await userEvent.click(cell(2, 0)); // Destroyer down from A3
    expect(cell(3, 0)).toHaveAccessibleName('A4, your Destroyer');
    expect(done).toBeDisabled();
    await userEvent.click(cell(2, 5)); // Patrol boat down from F3
    expect(done).toBeEnabled();
    await userEvent.click(done);
    expect(latest!.ready.ann).toBe(true);
    // Ann's fleet is gone from the screen at once: the cover for Ben shows instead.
    expect(screen.queryByText(/your Cruiser/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Pass the device to Ben' })).toBeInTheDocument();
  });

  it('never renders the other fleet: covered screens show no board at all', () => {
    render(<Harness initial={readyToBattle()} />);
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Cruiser|Destroyer|Patrol/);
  });

  it("on my turn the target grid shows only my shots, never the opponent's ships", async () => {
    const s = readyToBattle();
    render(<Harness initial={s} />);
    await userEvent.click(screen.getByRole('button', { name: "I'm Ann, show my board" }));
    const labels = cellsIn(/Ben's waters/);
    expect(labels).toHaveLength(36);
    expect(labels.every((l) => /, not fired at$/.test(l))).toBe(true);
    for (const cell of fleetCells(s, 'ben').flat())
      expect(labels[cell]).toBe(`${coord(Math.floor(cell / 6), cell % 6)}, not fired at`);
    // My own fleet is shown in its own grid, and only mine.
    const mine = cellsIn(/Your fleet/).filter((l) => l.includes('your'));
    expect(mine).toHaveLength(7);
    for (const cell of fleetCells(s, 'ann').flat())
      expect(cellsIn(/Your fleet/)[cell]).toMatch(/your/);
  });

  it('aim, fire, see the result, then pass the device', async () => {
    const s = readyToBattle();
    render(<Harness initial={s} />);
    await userEvent.click(screen.getByRole('button', { name: "I'm Ann, show my board" }));
    const target = fleetCells(s, 'ben')[0]![0]!; // a square of Ben's Cruiser
    const name = coord(Math.floor(target / 6), target % 6);
    const fire = screen.getByRole('button', { name: 'Fire' });
    expect(fire).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: `${name}, not fired at` }));
    await userEvent.click(screen.getByRole('button', { name: `Fire at ${name}` }));
    expect(screen.getByText(`${name}: hit!`)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: `${name}, hit` })).toBeInTheDocument(); // no more aiming
    await userEvent.click(screen.getByRole('button', { name: /pass the device to Ben/ }));
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(screen.getByText('Ann has fired. Everyone else, look away!')).toBeInTheDocument();
  });

  it('the target grid is crossed with arrow keys and fired with Enter twice', async () => {
    render(<Harness initial={readyToBattle()} />);
    await userEvent.click(screen.getByRole('button', { name: "I'm Ann, show my board" }));
    screen.getByRole('button', { name: 'A1, not fired at' }).focus();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('button', { name: /^B3,/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'B3, not fired at, aimed' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByText(/^B3: (hit!|miss\.|you sank)/)).toBeInTheDocument();
  });
});
