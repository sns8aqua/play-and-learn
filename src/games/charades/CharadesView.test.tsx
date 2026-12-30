import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Player } from '@/core/types';
import { renderModule } from '@/test/renderModule';
import { CHARADES_WORDS } from './data/words';
import { CHARADES_SECONDS } from './engine';
import { charadesModule } from './index';

const mk = (id: string, name: string, ageGroup: Player['ageGroup'] = '4-6'): Player => ({
  id,
  name,
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup,
  score: 0,
});
const players = [mk('a', 'Ann'), mk('b', 'Ben'), mk('c', 'Cy', 'adult')];

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const click = (name: string | RegExp) => act(() => screen.getByRole('button', { name }).click());
const bodyText = () => document.body.textContent ?? '';

describe('Charades view', () => {
  it('shows the word only to the actor, after the handoff, and hides it while acting', () => {
    const view = renderModule(charadesModule, players, { seed: 4 });
    const word = view.state().word!.text;
    expect(screen.getByRole('heading', { name: 'Pass the device to Ann' })).toBeVisible();
    expect(bodyText()).not.toContain(word);

    click(/I'm Ann/);
    expect(screen.getByRole('region', { name: 'Your secret word' })).toHaveTextContent(word);
    click(/Start the timer/);
    expect(bodyText()).not.toContain(word);
    expect(screen.getByRole('timer')).toHaveTextContent(`${CHARADES_SECONDS} s left`);
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole('timer')).toHaveTextContent(`${CHARADES_SECONDS - 3} s left`);
    expect(bodyText()).not.toContain(word);

    click(/Got it/);
    click('Back, nobody yet');
    click(/Got it/);
    click(/Cy/);
    expect(screen.getByRole('region', { name: 'Turn result' })).toHaveTextContent(word);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Cy guessed it! Ann and Cy score a point.',
    );
    expect(view.state().scores).toEqual({ a: 1, b: 0, c: 1 });

    click('Next player');
    expect(screen.getByRole('heading', { name: 'Pass the device to Ben' })).toBeVisible();
    expect(bodyText()).not.toContain(view.state().word!.text);
  });

  it('runs out of time without points and reveals the word', () => {
    const view = renderModule(charadesModule, players, { seed: 2 });
    click(/I'm Ann/);
    click(/Start the timer/);
    act(() => vi.advanceTimersByTime(CHARADES_SECONDS * 1000));
    expect(screen.getByRole('status')).toHaveTextContent('Time is up! No points this turn.');
    expect(screen.getByRole('region', { name: 'Turn result' })).toHaveTextContent(
      view.state().word!.text,
    );
  });

  it('easy players get easy words; words never repeat in a session', () => {
    const view = renderModule(charadesModule, players, { seed: 9 });
    const seen: string[] = [];
    while (!view.result()) {
      const { word, turn, order } = view.state();
      seen.push(word!.id);
      if (order[turn] !== 'c') expect(word!.difficulty).toBe('easy');
      click(/I'm /);
      click(/Start the timer/);
      click('Skip');
      click(/Next player|See results/);
    }
    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6);
    expect(CHARADES_WORDS.map((w) => w.id)).toEqual(expect.arrayContaining(seen));
    expect(view.result()).toEqual({ winnerIds: [], scores: { a: 0, b: 0, c: 0 } });
  });
});
