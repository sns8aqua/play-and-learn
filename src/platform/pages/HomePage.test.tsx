import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { GAMES } from '@/games/registry';
import { HomePage } from './HomePage';

const renderHome = () =>
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );

describe('HomePage', () => {
  it('shows playable games with Play and planned games under Coming soon without it', () => {
    renderHome();
    const flag = screen.getByRole('article', { name: 'Flag Challenge' });
    expect(within(flag).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    // Registry-driven so that flipping a game to playable never breaks this test.
    const planned = GAMES.filter((g) => g.status === 'planned');
    const soon = screen.queryByRole('heading', { name: 'Coming soon' });
    if (planned.length === 0) {
      expect(soon).not.toBeInTheDocument();
      return;
    }
    expect(soon).toBeInTheDocument();
    for (const g of planned) {
      const card = screen.getByRole('article', { name: g.name });
      expect(within(card).queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
    }
    for (const g of GAMES.filter((x) => x.status === 'playable' && x.id !== 'dummy-game')) {
      const card = screen.getByRole('article', { name: g.name });
      expect(within(card).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    }
  });

  it('search filters games and shows empty state', async () => {
    renderHome();
    await userEvent.type(screen.getByLabelText('Search games'), 'tic-tac');
    expect(screen.getByRole('article', { name: 'Tic-Tac-Toe' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Flag Challenge' })).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Search games'));
    await userEvent.type(screen.getByLabelText('Search games'), 'zzzzz');
    expect(screen.getByText('No games found')).toBeInTheDocument();
  });

  it('category filter limits games', async () => {
    renderHome();
    await userEvent.selectOptions(screen.getByLabelText('Filter by category'), 'arcade');
    expect(screen.getByRole('article', { name: 'Space Dodger' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Flag Challenge' })).not.toBeInTheDocument();
  });
});
