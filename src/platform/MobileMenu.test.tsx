import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MobileMenu } from './MobileMenu';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function setup(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <MobileMenu />
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  return { user: userEvent.setup(), open: screen.getByRole('button', { name: 'Open menu' }) };
}

describe('MobileMenu', () => {
  it('opens a dialog with every main link and focuses the close button', async () => {
    const { user, open } = setup();
    expect(open).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(open);
    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    expect(open).toHaveAttribute('aria-expanded', 'true');
    expect(open).toHaveAttribute('aria-controls', dialog.id);
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();
    expect(screen.getByRole('navigation', { name: 'Main mobile' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /./ }).length).toBeGreaterThanOrEqual(11);
    expect(screen.getByLabelText('Colour theme')).toBeInTheDocument();
    expect(document.body).toHaveClass('pal-menu-open');
  });

  it('closes on Escape and gives focus back to the menu button', async () => {
    const { user, open } = setup();
    await user.click(open);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(open).toHaveFocus();
    expect(document.body).not.toHaveClass('pal-menu-open');
  });

  it('closes after picking a link, including the current page', async () => {
    const { user, open } = setup('/arcade');
    await user.click(open);
    await user.click(screen.getByRole('link', { name: 'Board Games' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/board');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(open);
    await user.click(screen.getByRole('link', { name: 'Board Games' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps Tab inside the menu', async () => {
    const { user, open } = setup();
    await user.click(open);
    await user.tab({ shift: true });
    expect(screen.getByLabelText('Colour theme')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();
  });
});
