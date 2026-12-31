import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useUsageStore } from '@/platform/stores/usageStore';
import { resetStores } from '@/test/fixtures';
import { UsageSummary } from './UsageSummary';

beforeEach(resetStores);

describe('UsageSummary', () => {
  it('shows an empty hint before anything was played', () => {
    render(<UsageSummary />);
    expect(screen.getByText('Play a game and it will show up here.')).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
  });

  it('shows time per day and the most played game', () => {
    const now = Date.now();
    useUsageStore.getState().addPlay(now, 'flag-challenge');
    useUsageStore.getState().addPlay(now, 'flag-challenge');
    useUsageStore.getState().addTime(now, 12 * 60_000, 'flag-challenge');
    render(<UsageSummary />);
    expect(screen.getByText(/12 min · 2 games/)).toBeInTheDocument();
    expect(screen.getByText(/1\. Flag Challenge/)).toBeInTheDocument();
    expect(screen.getByText(/2 plays/)).toBeInTheDocument();
  });
});
