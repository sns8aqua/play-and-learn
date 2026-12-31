import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStores, testGame } from '@/test/fixtures';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { PlayerSetup } from './PlayerSetup';

beforeEach(resetStores);

function setup(game = testGame) {
  const onStart = vi.fn();
  render(<PlayerSetup game={game} onStart={onStart} onCancel={() => {}} />);
  return onStart;
}

async function addGuest(name: string) {
  await userEvent.click(screen.getByRole('button', { name: /Add new player/ }));
  await userEvent.type(screen.getByLabelText('Name'), name);
  await userEvent.click(screen.getByRole('button', { name: 'Play as guest' }));
}

const start = () => screen.getByRole('button', { name: 'Start game' });

describe('PlayerSetup', () => {
  it('disables Start with a visible reason until enough players', async () => {
    setup();
    expect(start()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Add 2 more players/);
    await addGuest('Ann');
    expect(start()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Add 1 more player /);
    await addGuest('Ben');
    expect(start()).toBeEnabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each([2, 3, 4])('starts with %i players and unique colours', async (n) => {
    const onStart = setup();
    for (let i = 0; i < n; i++) await addGuest(`P${i}`);
    await userEvent.click(start());
    const players = onStart.mock.calls[0]![0] as { colour: string; name: string }[];
    expect(players.map((p) => p.name)).toEqual(Array.from({ length: n }, (_, i) => `P${i}`));
    expect(new Set(players.map((p) => p.colour)).size).toBe(n);
  });

  it('stops adding at the game maximum', async () => {
    setup();
    for (let i = 0; i < 4; i++) await addGuest(`P${i}`);
    expect(screen.getByRole('button', { name: /Add new player/ })).toBeDisabled();
    expect(screen.getByText('The game is full.')).toBeInTheDocument();
  });

  it('blocks duplicate and empty names in the form', async () => {
    setup();
    await addGuest('Ann');
    await userEvent.click(screen.getByRole('button', { name: /Add new player/ }));
    await userEvent.type(screen.getByLabelText('Name'), 'ann');
    expect(screen.getByRole('alert')).toHaveTextContent(/already used/);
    expect(screen.getByRole('button', { name: 'Play as guest' })).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Name'));
    expect(screen.getByRole('button', { name: 'Play as guest' })).toBeDisabled();
  });

  it('adds saved profiles, marks guests, and removes players', async () => {
    useProfilesStore
      .getState()
      .addProfile({ name: 'Zoe', avatar: '🐼', colour: '#ef4444', ageGroup: '10-12' });
    const onStart = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add Zoe' }));
    expect(screen.getByRole('button', { name: 'Add Zoe' })).toBeDisabled();
    await addGuest('Gus');
    const list = screen.getByRole('list', { name: 'Players' });
    expect(within(list).getByText('Saved profile')).toBeInTheDocument();
    expect(within(list).getByText('Guest (not saved)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Gus' }));
    expect(start()).toBeDisabled();
    await addGuest('Hal');
    await userEvent.click(start());
    const players = onStart.mock.calls[0]![0] as { profileId?: string; name: string }[];
    expect(players.find((p) => p.name === 'Zoe')!.profileId).toBeDefined();
    expect(players.find((p) => p.name === 'Hal')!.profileId).toBeUndefined();
  });

  it('new saved profile is persisted; saved colour clash is auto-resolved', async () => {
    useProfilesStore
      .getState()
      .addProfile({ name: 'Zoe', avatar: '🐼', colour: '#ef4444', ageGroup: '10-12' });
    useProfilesStore
      .getState()
      .addProfile({ name: 'Yan', avatar: '🦊', colour: '#ef4444', ageGroup: '7-9' });
    const onStart = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add Zoe' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add Yan' }));
    await userEvent.click(start());
    const players = onStart.mock.calls[0]![0] as { colour: string }[];
    expect(players[0]!.colour).not.toBe(players[1]!.colour);

    await userEvent.click(screen.getByRole('button', { name: /Add new player/ }));
    await userEvent.type(screen.getByLabelText('Name'), 'Newbie');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile & add' }));
    expect(useProfilesStore.getState().profiles.map((p) => p.name)).toContain('Newbie');
  });

  it('folds avatar and colour away for a new player, with a free pick shown and changeable', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: /Add new player/ }));
    const look = screen.getByText('Avatar and colour').closest('details')!;
    expect(look.open).toBe(false);
    await userEvent.click(screen.getByText('Avatar and colour'));
    expect(look.open).toBe(true);
    await userEvent.click(screen.getByRole('radio', { name: 'Avatar 🐼' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Blue' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Pia');
    await userEvent.click(screen.getByRole('button', { name: 'Save profile & add' }));
    const pia = useProfilesStore.getState().profiles.find((p) => p.name === 'Pia')!;
    expect(pia).toMatchObject({ avatar: '🐼', colour: '#3b82f6' });
  });

  it('shows difficulty controls only for education games and honours shared mode', async () => {
    const onStart = setup({ ...testGame, usesEducationEngine: true });
    await addGuest('Ann');
    await addGuest('Ben');
    await userEvent.selectOptions(screen.getByLabelText('Difficulty for Ann'), 'hard');
    await userEvent.click(screen.getByLabelText('Same difficulty for everyone'));
    expect(screen.queryByLabelText('Difficulty for Ann')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Shared difficulty'), 'easy');
    await userEvent.click(start());
    expect(onStart.mock.calls[0]![1]).toEqual({
      difficultyMode: 'shared',
      sharedDifficulty: 'easy',
    });
  });
});

describe('PlayerSetup solo', () => {
  it('allows Start with 1 player when the game has minPlayers 1', async () => {
    const onStart = setup({ ...testGame, minPlayers: 1 });
    expect(start()).toBeDisabled();
    await addGuest('Sol');
    expect(start()).toBeEnabled();
    await userEvent.click(start());
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('blocks 1 player with a clear reason for a two-player game', async () => {
    setup({ ...testGame, minPlayers: 2, maxPlayers: 2 });
    await addGuest('Sol');
    expect(start()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/Add 1 more player/);
  });
});
