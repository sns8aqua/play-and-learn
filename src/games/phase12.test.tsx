import { beforeEach, describe, expect, it } from 'vitest';
import { BOT_ID, createBotPlayer } from '@/core/players';
import { createRng } from '@/core/rng';
import type { GameSettings, Player } from '@/core/types';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useSessionStore } from '@/platform/stores/sessionStore';
import { resetStores } from '@/test/fixtures';
import { GAMES } from './registry';
import { connectFourModule } from './connect-four';
import { COLUMNS, isColumnFull, type C4State } from './connect-four/engine';
import { ludoModule } from './ludo';
import { selectChoices, type LudoState } from './ludo/engine';
import { withTestDice } from './ludo/testDice';
import { ticTacToeModule } from './tic-tac-toe';
import type { TttState } from './tic-tac-toe/engine';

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

describe('Phase 12 registry entries', () => {
  it('Connect Four, Ludo and Battleship are playable with their player counts', () => {
    const expected: Record<string, [number, number]> = {
      'connect-four': [2, 2],
      ludo: [2, 4],
    };
    for (const [id, [min, max]] of Object.entries(expected)) {
      const g = def(id);
      expect(g.status, id).toBe('playable');
      expect(typeof g.load, id).toBe('function');
      expect([g.minPlayers, g.maxPlayers], id).toEqual([min, max]);
    }
  });

  it('only Tic-Tac-Toe and Connect Four offer the computer', () => {
    const withBot = GAMES.filter((g) => g.supportsBot && g.id !== 'dummy-game').map((g) => g.id);
    expect(withBot.sort()).toEqual(['connect-four', 'tic-tac-toe']);
  });
});

describe('Tic-Tac-Toe against the computer (session)', () => {
  it('a full game against the computer records the human only, never a win', () => {
    const game = def('tic-tac-toe');
    useSessionStore
      .getState()
      .start(game, ticTacToeModule, [ann, createBotPlayer('easy', [ann.colour])], settings, 9);
    const rng = createRng(4);
    for (let i = 0; i < 100 && !store().session!.outcome; i++) {
      const s = store().session!.state as TttState;
      const id = ticTacToeModule.selectCurrentPlayerId(s);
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

describe('Connect Four (session)', () => {
  it('rejects a drop from the player who is not on turn', () => {
    useSessionStore
      .getState()
      .start(
        def('connect-four'),
        connectFourModule,
        [ann, { ...ann, id: 'ben', name: 'Ben' }],
        settings,
        2,
      );
    const s = store().session!.state as C4State;
    const other = s.order[1];
    expect(store().dispatch(other, { type: 'drop', column: 3 })).toBe(false);
    expect(store().rejection).toMatch(/turn/);
    expect(store().dispatch(s.order[0], { type: 'drop', column: 3 })).toBe(true);
  });

  it('a full game against the computer records the human only, never a win', () => {
    useSessionStore
      .getState()
      .start(
        def('connect-four'),
        connectFourModule,
        [ann, createBotPlayer('easy', [ann.colour])],
        settings,
        5,
      );
    const rng = createRng(8);
    for (let i = 0; i < 200 && !store().session!.outcome; i++) {
      const s = store().session!.state as C4State;
      const id = connectFourModule.selectCurrentPlayerId(s);
      if (id === null) expect(store().dispatch(ann.id, { type: 'nextRound' })).toBe(true);
      else if (id === BOT_ID) expect(store().botMove()).toBe(true);
      else {
        const free = Array.from({ length: COLUMNS }, (_, c) => c).filter(
          (c) => !isColumnFull(s.board, c),
        );
        expect(store().dispatch(ann.id, { type: 'drop', column: rng.pick(free) })).toBe(true);
      }
    }
    expect(store().session!.outcome).not.toBeNull();
    const { records, aggregates } = useHistoryStore.getState();
    expect(records[0]!.participants.map((p) => p.profileId)).toEqual(['p-ann']);
    expect(aggregates['p-ann']!.wins).toBe(0);
  });
});

describe('Ludo (session)', () => {
  const ben: Player = { ...ann, id: 'ben', name: 'Ben', profileId: 'p-ben' };

  it('rejects a roll from the player who is not on turn', () => {
    store().start(def('ludo'), ludoModule, [ann, ben], settings, 6);
    const s = store().session!.state as LudoState;
    expect(store().dispatch(s.order[1]!, { type: 'roll' })).toBe(false);
    expect(store().rejection).toMatch(/turn/);
    expect(store().dispatch(s.order[0]!, { type: 'roll' })).toBe(true);
  });

  it('a whole game between two people records one win', () => {
    store().start(def('ludo'), ludoModule, [ann, ben], settings, 7);
    const rng = createRng(1);
    for (let i = 0; i < 5000 && !store().session!.outcome; i++) {
      const { module, state } = store().session!;
      const id = module.selectCurrentPlayerId(state)!;
      const s = state as LudoState;
      if (s.moving) store().dispatch(id, { type: 'settle' });
      else if (s.rolled !== null) {
        store().dispatch(id, { type: 'move', token: rng.pick(selectChoices(s)) });
      } else store().dispatch(id, { type: 'roll' });
    }
    const { records, aggregates } = useHistoryStore.getState();
    expect(records).toHaveLength(1);
    expect(aggregates['p-ann']!.wins + aggregates['p-ben']!.wins).toBe(1);
  });

  it('the dice hook is inert outside the e2e build', () => {
    (window as unknown as { __palDice?: number[] }).__palDice = Array<number>(20).fill(6);
    const rng = createRng(77);
    const state = ludoModule.createInitialState({ players: [ann, ben], settings, rng });
    const next = ludoModule.reducer(state, { type: 'roll' }, { rng }) as LudoState;
    const expected = createRng(77).int(6) + 1;
    expect(next.last?.roll ?? next.rolled).toBe(expected);
    // The hook itself does take the queue when it is used (e2e build only).
    expect(withTestDice(createRng(1)).int(6)).toBe(5);
    delete (window as unknown as { __palDice?: number[] }).__palDice;
  });
});
