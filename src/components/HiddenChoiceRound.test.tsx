import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HiddenChoiceRound } from './HiddenChoiceRound';

const players = [
  { id: 'a', name: 'Ann', avatar: '🦊', colour: '#ef4444' },
  { id: 'b', name: 'Ben', avatar: '🐼', colour: '#3b82f6' },
  { id: 'c', name: 'Cy', avatar: '🐯', colour: '#10b981' },
];

function setup(list = players) {
  const onComplete = vi.fn();
  render(
    <HiddenChoiceRound<string>
      players={list}
      onComplete={onComplete}
      renderChoice={(p, submit) => (
        <div>
          <p>{p.name} is choosing</p>
          {['Rock', 'Paper', 'Scissors'].map((c) => (
            <button key={c} onClick={() => submit(c)}>
              {c}
            </button>
          ))}
        </div>
      )}
    />,
  );
  return onComplete;
}

describe('HiddenChoiceRound', () => {
  it('starts on a cover screen and hides the picker until the player is ready', async () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Pass the device to Ann' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rock' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /I'm Ann/ }));
    expect(screen.getByText('Ann is choosing')).toBeInTheDocument();
  });

  it('covers the screen again after each choice and never shows an earlier choice', async () => {
    const onComplete = setup();
    await userEvent.click(screen.getByRole('button', { name: /I'm Ann/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Paper' }));
    expect(screen.getByRole('heading', { name: 'Pass the device to Ben' })).toBeInTheDocument();
    expect(screen.queryByText(/Paper/)).toBeNull();
    expect(screen.queryByText('Ann is choosing')).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('reports every choice once, after the last player', async () => {
    const onComplete = setup();
    for (const [who, pick] of [
      ['Ann', 'Paper'],
      ['Ben', 'Rock'],
      ['Cy', 'Scissors'],
    ] as const) {
      await userEvent.click(screen.getByRole('button', { name: new RegExp(`I'm ${who}`) }));
      await userEvent.click(screen.getByRole('button', { name: pick }));
    }
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledWith({ a: 'Paper', b: 'Rock', c: 'Scissors' });
  });

  it('works for a single chooser and focuses the ready button', async () => {
    const onComplete = setup([players[0]!]);
    expect(screen.getByRole('button', { name: /I'm Ann/ })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: /I'm Ann/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Rock' }));
    expect(onComplete).toHaveBeenCalledWith({ a: 'Rock' });
  });
});
