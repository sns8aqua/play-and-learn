import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GameDefinition } from '@/core/types';
import { GameCard } from './GameCard';

const base: GameDefinition = {
  id: 'x',
  name: 'Test Game',
  category: 'board',
  status: 'planned',
  icon: 'Dices',
  description: 'desc',
  minPlayers: 2,
  maxPlayers: 4,
  estMinutes: 5,
  difficulty: 1,
  playMode: 'turn',
  usesEducationEngine: false,
};

describe('GameCard', () => {
  it('planned game shows Coming soon and no Play button', () => {
    render(<GameCard game={base} />);
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
  });

  it('playable game shows Play and calls onPlay', async () => {
    const onPlay = vi.fn();
    const game = { ...base, status: 'playable' as const, load: () => new Promise<never>(() => {}) };
    render(<GameCard game={game} onPlay={onPlay} />);
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onPlay).toHaveBeenCalledWith(game);
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
  });
});
