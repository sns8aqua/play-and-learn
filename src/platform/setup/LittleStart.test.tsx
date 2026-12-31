import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameDefinition } from '@/core/types';
import { resetStores } from '@/test/fixtures';
import { LittleStart } from './LittleStart';

beforeEach(resetStores);

const game: GameDefinition = {
  id: 'bubble-pop',
  name: 'Bubble Pop',
  category: 'little',
  status: 'playable',
  icon: 'Droplets',
  description: 'Pop the bubbles.',
  minPlayers: 1,
  maxPlayers: 1,
  estMinutes: 3,
  difficulty: 1,
  playMode: 'turn',
  usesEducationEngine: false,
};

describe('LittleStart', () => {
  it('starts with one tap and a built-in guest (no setup form)', async () => {
    const onStart = vi.fn();
    render(<LittleStart game={game} onStart={onStart} onCancel={() => {}} />);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    const [players] = onStart.mock.calls[0]!;
    expect(players).toHaveLength(1);
    expect(players[0].profileId).toBeUndefined();
  });

  it('can go back', async () => {
    const onCancel = vi.fn();
    render(<LittleStart game={game} onStart={() => {}} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: /Back/ }));
    expect(onCancel).toHaveBeenCalled();
  });
});
