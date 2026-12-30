import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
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
    expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeInTheDocument();
    const flag = screen.getByRole('article', { name: 'Flag Challenge' });
    expect(within(flag).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    const planned = screen.getByRole('article', { name: 'Ludo' });
    expect(within(planned).queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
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
