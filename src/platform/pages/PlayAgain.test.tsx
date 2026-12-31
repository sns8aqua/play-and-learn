import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetStores } from '@/test/fixtures';
import { useUsageStore } from '@/platform/stores/usageStore';
import { PlayAgain } from './PlayAgain';

beforeEach(() => {
  resetStores();
  useUsageStore.getState().reset();
});

const show = () =>
  render(
    <MemoryRouter>
      <PlayAgain />
    </MemoryRouter>,
  );

describe('PlayAgain', () => {
  it('is hidden on a fresh device', () => {
    show();
    expect(screen.queryByRole('region', { name: 'Play again' })).not.toBeInTheDocument();
  });

  it('links to the games played lately, newest first', () => {
    const now = Date.now();
    useUsageStore.getState().addPlay(now, 'ludo');
    useUsageStore.getState().addPlay(now, 'flag-challenge');
    useUsageStore.getState().addPlay(now, 'flag-challenge');
    useUsageStore.getState().addPlay(now, 'not-a-game');
    show();
    const links = screen.getAllByRole('link');
    expect(links.map((l) => l.getAttribute('aria-label'))).toEqual([
      'Play Flag Challenge again',
      'Play Ludo again',
    ]);
    expect(links[0]).toHaveAttribute('href', '/play/flag-challenge');
  });
});
