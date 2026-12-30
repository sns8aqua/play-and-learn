import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyRecord, buildRecord } from '@/core/history';
import { BOT_ID, BOT_NAME, createBotPlayer, humanLimits, PLAYER_COLOURS } from '@/core/players';
import type { GameDefinition, Player } from '@/core/types';
import { dummyModule } from '@/games/dummy';
import { TURNS_EACH } from '@/games/dummy/engine';
import { BOT_DELAY_MS } from '@/platform/session/useBotTurns';
import { SessionShell } from '@/platform/session/SessionShell';
import { PlayerSetup } from '@/platform/setup/PlayerSetup';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores, testGame } from '@/test/fixtures';

// Phase 12 item 1: the `bot` player flag and the platform support for computer turns.

beforeEach(resetStores);
afterEach(() => vi.useRealTimers());

const botGame: GameDefinition = { ...testGame, minPlayers: 2, maxPlayers: 2, supportsBot: true };
const human = (id: string, profileId?: string): Player => ({
  id,
  name: id.toUpperCase(),
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
  ...(profileId ? { profileId } : {}),
});
const SETTINGS = { difficultyMode: 'individual' as const, sharedDifficulty: 'medium' as const };

describe('bot players (core)', () => {
  it('createBotPlayer takes a free colour and the chosen level, never a profile', () => {
    const bot = createBotPlayer('hard', [PLAYER_COLOURS[0]!.id]);
    expect(bot).toMatchObject({ id: BOT_ID, name: BOT_NAME, bot: true, difficulty: 'hard' });
    expect(bot.colour).toBe(PLAYER_COLOURS[1]!.id);
    expect(bot).not.toHaveProperty('profileId');
  });

  it('humanLimits frees one seat for the computer', () => {
    expect(humanLimits({ min: 2, max: 2 }, true)).toEqual({ min: 1, max: 1 });
    expect(humanLimits({ min: 2, max: 4 }, true)).toEqual({ min: 1, max: 3 });
    expect(humanLimits({ min: 2, max: 4 }, false)).toEqual({ min: 2, max: 4 });
  });

  it('a bot is never recorded, even if it somehow had a profile id', () => {
    const sneaky = { ...createBotPlayer('easy', []), profileId: 'stolen' };
    const rec = buildRecord(
      'g',
      [human('a', 'pa'), sneaky],
      { winnerIds: [sneaky.id], scores: { a: 1, [sneaky.id]: 9 } },
      'r',
      1,
    )!;
    expect(rec.participants.map((p) => p.profileId)).toEqual(['pa']);
    expect(Object.keys(applyRecord({}, rec))).toEqual(['pa']);
    expect(buildRecord('g', [sneaky], { winnerIds: [], scores: {} }, 'r', 1)).toBeNull();
  });

  it('beating only the computer records no win (like solo); two humans still can win', () => {
    const bot = createBotPlayer('easy', []);
    const vsBot = buildRecord(
      'g',
      [human('a', 'pa'), bot],
      { winnerIds: ['a'], scores: { a: 5, [bot.id]: 1 } },
      'r',
      1,
    )!;
    expect(vsBot.participants).toEqual([
      expect.objectContaining({ profileId: 'pa', won: false, score: 5 }),
    ]);
    const twoHumans = buildRecord(
      'g',
      [human('a', 'pa'), human('b', 'pb'), bot],
      { winnerIds: ['a'], scores: { a: 5, b: 2, [bot.id]: 1 } },
      'r',
      1,
    )!;
    expect(twoHumans.participants.map((p) => p.won)).toEqual([true, false]);
  });
});

describe('session store botMove', () => {
  const begin = (players: Player[], module = dummyModule) =>
    useSessionStore.getState().start(botGame, module, players, SETTINGS, 3);
  const current = () => {
    const s = useSessionStore.getState().session!;
    return s.module.selectCurrentPlayerId(s.state);
  };

  it('plays only on a bot turn, and a human cannot act for the bot', () => {
    begin([human('a', 'pa'), createBotPlayer('medium', [])]);
    const store = useSessionStore.getState;
    if (current() === 'a') {
      expect(store().botMove()).toBe(false);
      expect(store().dispatch('a', { type: 'draw' })).toBe(true);
    }
    expect(current()).toBe(BOT_ID);
    expect(store().dispatch('a', { type: 'draw' })).toBe(false); // turn guard
    expect(store().botMove()).toBe(true);
    expect(current()).toBe('a');
  });

  it('a whole game against the computer ends, records the human only and no win', () => {
    begin([human('a', 'pa'), createBotPlayer('medium', [])]);
    const store = useSessionStore.getState;
    for (let i = 0; i < 2 * TURNS_EACH; i++) {
      if (current() === BOT_ID) expect(store().botMove()).toBe(true);
      else expect(store().dispatch('a', { type: 'draw' })).toBe(true);
    }
    expect(store().session!.outcome).not.toBeNull();
    expect(store().botMove()).toBe(false);
    const { records, aggregates } = useHistoryStore.getState();
    expect(records).toHaveLength(1);
    expect(records[0]!.participants.map((p) => p.profileId)).toEqual(['pa']);
    expect(Object.keys(aggregates)).toEqual(['pa']);
    expect(aggregates.pa!.wins).toBe(0);
  });

  it('does nothing for a game without bot support', () => {
    const noBot = { ...dummyModule, selectBotAction: undefined };
    begin([createBotPlayer('medium', []), human('a')], noBot);
    if (current() !== BOT_ID) useSessionStore.getState().dispatch('a', { type: 'draw' });
    expect(useSessionStore.getState().botMove()).toBe(false);
  });
});

describe('SessionShell computer turns', () => {
  function shell(players: Player[]) {
    useSessionStore.getState().start(botGame, dummyModule, players, SETTINGS, 3);
    function Harness() {
      const session = useSessionStore((s) => s.session)!;
      return <SessionShell session={session} onExit={() => {}} />;
    }
    render(<Harness />);
  }
  const taken = () => (useSessionStore.getState().session!.state as { taken: number }).taken;

  it('the computer moves by itself after a short pause, never while paused', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Two bots: every turn is the computer's, so the game plays itself.
    shell([createBotPlayer('easy', []), { ...createBotPlayer('hard', ['#ef4444']), id: 'bot2' }]);
    expect(screen.getByText(`${BOT_NAME} is thinking…`)).toBeInTheDocument();
    expect(taken()).toBe(0);
    act(() => vi.advanceTimersByTime(BOT_DELAY_MS - 50));
    expect(taken()).toBe(0);
    act(() => vi.advanceTimersByTime(100));
    expect(taken()).toBe(1);

    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => vi.advanceTimersByTime(BOT_DELAY_MS * 5));
    expect(taken()).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    for (let i = 1; i < 2 * TURNS_EACH; i++) act(() => vi.advanceTimersByTime(BOT_DELAY_MS));
    expect(useSessionStore.getState().session!.outcome).not.toBeNull();
  });
});

describe('PlayerSetup "Play against the computer"', () => {
  function setup(game: GameDefinition) {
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

  it('is offered only for games that declare support', () => {
    setup(testGame);
    expect(screen.queryByLabelText('Play against the computer')).not.toBeInTheDocument();
  });

  it('lets one person start a two-player game against the computer at a chosen strength', async () => {
    const onStart = setup(botGame);
    await addGuest('Ann');
    expect(start()).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Play against the computer'));
    expect(screen.getByText('Lineup (1/1)')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Computer strength'), 'hard');
    expect(start()).toBeEnabled();
    await userEvent.click(start());
    const players = onStart.mock.calls[0]![0] as Player[];
    expect(players.map((p) => p.name)).toEqual(['Ann', BOT_NAME]);
    expect(players[1]).toMatchObject({ bot: true, difficulty: 'hard' });
    expect(players[1]!.colour).not.toBe(players[0]!.colour);
  });

  it('a full lineup plus the computer is too many, with a reason', async () => {
    setup(botGame);
    await addGuest('Ann');
    await addGuest('Ben');
    await userEvent.click(screen.getByLabelText('Play against the computer'));
    expect(start()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/up to 1/);
  });
});
