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
  });
});
