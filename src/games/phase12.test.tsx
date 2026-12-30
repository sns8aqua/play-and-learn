import { beforeEach, describe, expect, it } from 'vitest';
import { BOT_ID, createBotPlayer } from '@/core/players';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores } from '@/test/fixtures';
import { GAMES } from './registry';
import { ticTacToeModule } from './tic-tac-toe';
import { selectCurrentPlayerId, type TttState } from './tic-tac-toe/engine';

// Phase 12 through the session store: the computer opponent, turn guard and history.

beforeEach(resetStores);

const ann: Player = {
  id: 'ann',
  name: 'Ann',
  avatar: '🦊',
  colour: '#ef4444',
  ageGroup: 'adult',
  score: 0,
  profileId: 'p-ann',
};
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const def = (id: string) => GAMES.find((g) => g.id === id)!;
const store = useSessionStore.getState;

describe('Tic-Tac-Toe against the computer (session)', () => {
  it('a full game against the computer records the human only, never a win', () => {
    const game = def('tic-tac-toe');
    useSessionStore
      .getState()
      .start(game, ticTacToeModule, [ann, createBotPlayer('easy', [ann.colour])], settings, 9);
    const rng = createRng(4);
    for (let i = 0; i < 100 && !store().session!.outcome; i++) {
      const s = store().session!.state as TttState;
      const id = selectCurrentPlayerId(s);
      if (id === null) expect(store().dispatch(ann.id, { type: 'nextRound' })).toBe(true);
      else if (id === BOT_ID) expect(store().botMove()).toBe(true);
      else {
        const free = s.board.flatMap((c, n) => (c ? [] : [n]));
        expect(store().dispatch(ann.id, { type: 'place', cell: rng.pick(free) })).toBe(true);
      }
    }
    expect(store().session!.outcome).not.toBeNull();
    const { records, aggregates } = useHistoryStore.getState();
    expect(records).toHaveLength(1);
    expect(records[0]!.participants.map((p) => p.profileId)).toEqual(['p-ann']);
    expect(aggregates['p-ann']!.wins).toBe(0);
  });
});
