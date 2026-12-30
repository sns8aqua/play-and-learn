import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { resetStores } from '@/test/fixtures';
import { LeaderboardPage } from './LeaderboardPage';

beforeEach(resetStores);

const rec = (id: string, winner: string, at: number, gameId = 'flag-challenge') => ({
  id,
  gameId,
  finishedAt: at,
  participants: ['a', 'b'].map((p) => ({
    profileId: p,
    name: p === 'a' ? 'Ann' : 'Ben',
    score: p === winner ? 10 : 3,
    won: p === winner,
  })),
});

describe('LeaderboardPage', () => {
  it('shows an empty state with no history', () => {
    render(<LeaderboardPage />);
    expect(screen.getByText('No games recorded yet')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('ranks by wins, filters by period and game', async () => {
    useProfilesStore.setState({
      profiles: [
        { id: 'a', name: 'Ann', avatar: '🦊', colour: '#ef4444', ageGroup: 'adult', createdAt: 1 },
        { id: 'b', name: 'Ben', avatar: '🐼', colour: '#3b82f6', ageGroup: 'adult', createdAt: 1 },
      ],
    });
    const now = Date.now();
    for (const r of [
      rec('1', 'b', now - 40 * 86_400_000),
      rec('2', 'b', now - 1000),
      rec('3', 'a', now - 2000, 'trivia-battle'),
    ])
      useHistoryStore.getState().record(r);
    render(<LeaderboardPage />);
    const names = () =>
      within(screen.getByRole('table'))
        .getAllByRole('rowheader')
        .map((c) => c.textContent?.replace(/^\S+\s/, ''));
    expect(names()).toEqual(['Ben', 'Ann']);

    await userEvent.selectOptions(screen.getByLabelText('Time period'), 'week');
    expect(names()).toEqual(['Ann', 'Ben']);

    await userEvent.selectOptions(screen.getByLabelText('Game'), 'Trivia Battle');
    expect(names()).toEqual(['Ann', 'Ben']);
    expect(screen.getByRole('columnheader', { name: 'Best score' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Variant')).not.toBeInTheDocument();
  });

  it('shows per-variant bests (Memory board sizes) and hides the best while sizes are mixed', async () => {
    useProfilesStore.setState({
      profiles: [
        { id: 'a', name: 'Ann', avatar: '🦊', colour: '#ef4444', ageGroup: 'adult', createdAt: 1 },
      ],
    });
    const now = Date.now();
    const mem = (id: string, variant: string, moves: number) => ({
      id,
      gameId: 'memory-match',
      finishedAt: now - 1000,
      metricLabel: 'Moves',
      lowerIsBetter: true,
      variant,
      participants: [{ profileId: 'a', name: 'Ann', score: 6, won: false, metric: moves }],
    });
    for (const r of [mem('1', '4x3', 9), mem('2', '6x5', 31), mem('3', '4x3', 7)])
      useHistoryStore.getState().record(r);
    render(<LeaderboardPage />);
    await userEvent.selectOptions(screen.getByLabelText('Game'), 'Memory Match');
    expect(screen.queryByRole('columnheader', { name: 'Moves' })).not.toBeInTheDocument();
    expect(screen.getByText('Pick a variant to see the best for each one.')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Variant'), '4x3');
    expect(screen.getByRole('columnheader', { name: 'Moves' })).toBeInTheDocument();
    const row = () => within(screen.getByRole('table')).getAllByRole('row')[1]!;
    expect(within(row()).getAllByRole('cell').at(-1)).toHaveTextContent('7');

    await userEvent.selectOptions(screen.getByLabelText('Variant'), '6x5');
    expect(within(row()).getAllByRole('cell').at(-1)).toHaveTextContent('31');
  });
});
