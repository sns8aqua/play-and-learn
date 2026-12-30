import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dummyModule } from '@/games/dummy';
import type { Player } from '@/core/types';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores, testGame } from '@/test/fixtures';
import { SessionShell } from './SessionShell';

beforeEach(resetStores);

const mk = (id: string, profileId?: string): Player => ({
  id,
  name: id.toUpperCase(),
  avatar: '🦊',
  colour: `#00000${id.length}${id.charCodeAt(0)}`,
  ageGroup: 'adult',
  score: 0,
  ...(profileId ? { profileId } : {}),
});

function begin(players: Player[], onExit = vi.fn()) {
  useSessionStore
    .getState()
    .start(
      testGame,
      dummyModule,
      players,
      { difficultyMode: 'individual', sharedDifficulty: 'medium' },
      4,
    );
  function Harness() {
    const session = useSessionStore((s) => s.session)!;
    return <SessionShell session={session} onExit={onExit} />;
  }
  render(<Harness />);
  return onExit;
}

const turnText = () => screen.getByRole('status').textContent ?? '';

async function playAll() {
  for (
    let i = 0;
    i < 30 && screen.queryAllByRole('button', { name: /^Draw for/ }).length > 0;
    i++
  ) {
    const buttons = screen.getAllByRole('button', { name: /^Draw for/ });
    await userEvent.click(buttons.find((b) => !/out of turn/.test(b.textContent ?? ''))!);
  }
}

describe('SessionShell', () => {
  it('shows turn, scoreboard, and rejects an out-of-turn action', async () => {
    begin([mk('a'), mk('b')]);
    expect(turnText()).toMatch(/'s turn/);
    expect(screen.getByRole('list', { name: 'Scoreboard' })).toBeInTheDocument();
    const before = turnText();
    await userEvent.click(screen.getByRole('button', { name: /out of turn/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/turn/);
    expect(turnText()).toBe(before);
    await userEvent.click(screen.getAllByRole('button', { name: /^Draw for/ })[0]!);
    expect(turnText()).not.toBe(before);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('plays to a result and records saved profiles only', async () => {
    begin([mk('a', 'pa'), mk('guest')]);
    await playAll();
    expect(screen.getByRole('region', { name: 'Result' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/wins!|tie|draw/);
    const rec = useHistoryStore.getState().records;
    expect(rec).toHaveLength(1);
    expect(rec[0]!.participants.map((p) => p.profileId)).toEqual(['pa']);
  });

  it('guest-only game is not recorded and says so', async () => {
    begin([mk('g1'), mk('g2')]);
    await playAll();
    expect(screen.getByText(/not saved to the leaderboard/)).toBeInTheDocument();
    expect(useHistoryStore.getState().records).toHaveLength(0);
  });

  it('restart asks for confirmation then resets scores', async () => {
    begin([mk('a'), mk('b')]);
    await userEvent.click(screen.getAllByRole('button', { name: /^Draw for/ })[0]!);
    await userEvent.click(screen.getByRole('button', { name: 'Restart' }));
    const dialog = screen.getByRole('dialog', { name: 'Restart game?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Restart' }));
    expect(screen.getByText('Turns taken: 0')).toBeInTheDocument();
  });

  it('exit needs confirmation; cancel keeps playing', async () => {
    const onExit = begin([mk('a'), mk('b')]);
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onExit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Leave game' }));
    expect(onExit).toHaveBeenCalledOnce();
  });

  it('pause shows a resume dialog', async () => {
    begin([mk('a'), mk('b')]);
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
