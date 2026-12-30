import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { resetStores } from '@/test/fixtures';
import { MAP_BY_ID } from './data/countries';
import { engine, type MapState } from './engine';
import { mapExplorerModule } from './index';
import { fitBox, initialView, viewBoxOf } from './mapView';

const players: Player[] = [
  { id: 'a', name: 'Ann', avatar: 'x', colour: 'red', ageGroup: '7-9', score: 0 },
];
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const initial = () => engine.createInitialState({ players, settings, rng: createRng(11) });

/** Renders the game view with a real reducer behind dispatch; reports every new state. */
function Harness({ onState }: { onState: (s: MapState) => void }) {
  const [state, setState] = useState(initial);
  const View = mapExplorerModule.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={engine.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        const next = engine.reducer(state, action, { rng: createRng(1) });
        setState(next);
        onState(next);
        return true;
      }}
    />
  );
}

function setup() {
  let last: MapState | null = null;
  const view = render(<Harness onState={(s) => (last = s)} />);
  const target = MAP_BY_ID[initial().current!.code]!;
  return { ...view, target, last: () => last };
}

const tapOn = (container: HTMLElement, code: string) =>
  fireEvent.click(container.querySelector(`svg path[data-code="${code}"]`)!);

async function pickFromList(name: string) {
  await userEvent.type(screen.getByLabelText('Or type the country name'), name);
  const list = screen.getByRole('list', { name: 'Matching countries' });
  await userEvent.click(within(list).getByRole('button', { name }));
}

beforeEach(() => resetStores());

describe('Map Explorer view', () => {
  it('asks for the target country by name', () => {
    const { target } = setup();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      `Ann, find ${target.name} on the map`,
    );
  });

  it('the country list selects the same answer as a tap (right and wrong)', async () => {
    const tapped = setup();
    tapOn(tapped.container, tapped.target.id);
    const byTap = tapped.last();
    tapped.unmount();
    const listed = setup();
    await pickFromList(listed.target.name);
    expect(listed.last()).toEqual(byTap);
    expect(byTap!.current!.answer).toBe(listed.target.id);
    listed.unmount();

    const wrong = listed.target.id === 'ru' ? MAP_BY_ID.br! : MAP_BY_ID.ru!;
    const t2 = setup();
    tapOn(t2.container, wrong.id);
    const wrongTap = t2.last();
    t2.unmount();
    setup();
    await pickFromList(wrong.name);
    expect(wrongTap!.current!.answer).toBe(wrong.id);
  });

  it('reveals the right country after a wrong answer, with text and a tick, not colour alone', async () => {
    const { container, target } = setup();
    const wrong = target.id === 'ru' ? MAP_BY_ID.br! : MAP_BY_ID.ru!;
    tapOn(container, wrong.id);
    const feedback = screen.getByRole('region', { name: 'Answer feedback' });
    expect(feedback).toHaveTextContent('Not quite');
    expect(feedback).toHaveTextContent(`The answer is ${target.name}.`);
    expect(feedback).toHaveTextContent(`You picked ${wrong.name}.`);
    expect(container.querySelector('[data-marked="target"]')).toHaveTextContent(`✓ ${target.name}`);
    expect(container.querySelector('[data-marked="pick"]')).toHaveTextContent(
      `✗ ${wrong.name} (your pick)`,
    );
    expect(screen.getByRole('img', { name: /is marked/ })).toHaveAccessibleName(
      `World map. ${target.name} is marked, your pick ${wrong.name} too.`,
    );
    // The list fallback is gone and taps no longer answer.
    expect(screen.queryByLabelText('Or type the country name')).not.toBeInTheDocument();
    const svg = container.querySelector('svg[role="img"]')!;
    await userEvent.click(screen.getByRole('button', { name: 'Whole world' }));
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    fireEvent.keyDown(screen.getByRole('group', { name: /^World map/ }), { key: 'ArrowUp' });
    await userEvent.click(screen.getByRole('button', { name: /Show on the map/ }));
    expect(svg.getAttribute('viewBox')).toBe(viewBoxOf(fitBox(initialView(), target.shape.box)));
  });

  it('a right answer shows the tick only and earns the difficulty points', () => {
    const { container, target } = setup();
    tapOn(container, target.id);
    expect(screen.getByRole('region', { name: 'Answer feedback' })).toHaveTextContent(
      'Ann earns 10 points',
    );
    expect(container.querySelector('[data-marked="target"]')).toBeInTheDocument();
    expect(container.querySelector('[data-marked="pick"]')).not.toBeInTheDocument();
  });

  it('the hint shades the continent and says which one in words', async () => {
    const { container, target, last } = setup();
    await userEvent.click(screen.getByRole('button', { name: /Hint: show the continent/ }));
    expect(screen.getByLabelText('Hint')).toHaveTextContent(`It is in ${target.continent}.`);
    const shaded = container.querySelectorAll('path[data-hint="true"]');
    expect(shaded.length).toBeGreaterThan(0);
    for (const p of shaded) {
      expect(MAP_BY_ID[p.getAttribute('data-code')!]!.continent).toBe(target.continent);
    }
    expect(screen.queryByRole('button', { name: /Hint/ })).not.toBeInTheDocument();
    tapOn(container, target.id);
    expect(last()!.scores.a).toBe(5);
  });

  it('zoom buttons and keys change the view and stay in range', async () => {
    const { container } = setup();
    const map = screen.getByRole('group', { name: /^World map/ });
    const zoomOut = screen.getByRole('button', { name: 'Zoom out' });
    expect(zoomOut).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(map).toHaveAttribute('data-zoom', '1.60');
    fireEvent.keyDown(map, { key: 'ArrowLeft' });
    fireEvent.keyDown(map, { key: '-' });
    expect(map).toHaveAttribute('data-zoom', '1.00');
    for (let i = 0; i < 10; i++) fireEvent.keyDown(map, { key: '+' });
    expect(map).toHaveAttribute('data-zoom', '8.00');
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    fireEvent.keyDown(map, { key: '0' });
    expect(map).toHaveAttribute('data-zoom', '1.00');
    expect(container.querySelector('svg[role="img"]')!.getAttribute('viewBox')).toMatch(
      /^0 0 10000 /,
    );
  });

  it('a two-finger pinch zooms in and does not answer', () => {
    const { last } = setup();
    const map = screen.getByRole('group', { name: /^World map/ });
    fireEvent.pointerDown(map, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerDown(map, { pointerId: 2, clientX: 140, clientY: 100 });
    fireEvent.pointerMove(map, { pointerId: 2, clientX: 220, clientY: 100 });
    expect(Number(map.getAttribute('data-zoom'))).toBeGreaterThan(2);
    fireEvent.pointerUp(map, { pointerId: 2 });
    fireEvent.pointerUp(map, { pointerId: 1 });
    expect(last()).toBeNull();
  });

  it('a drag does not answer', () => {
    const { container, target, last } = setup();
    const map = screen.getByRole('group', { name: /^World map/ });
    fireEvent.pointerDown(map, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(map, { pointerId: 1, clientX: 160, clientY: 120 });
    fireEvent.pointerUp(map, { pointerId: 1, clientX: 160, clientY: 120 });
    tapOn(container, target.id);
    expect(last()).toBeNull();
    tapOn(container, target.id);
    expect(last()!.current!.answer).toBe(target.id);
  });
});
