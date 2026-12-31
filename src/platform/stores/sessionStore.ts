import { create } from 'zustand';
import { buildRecord, isPersonalBest } from '@/core/history';
import { createRng } from '@/core/rng';
import { randomOrder } from '@/core/turns';
import type {
  AnyGameModule,
  GameDefinition,
  GameOutcome,
  GameSettings,
  Player,
  Rng,
} from '@/core/types';
import { useHistoryStore } from './historyStore';
import { useUsageStore } from './usageStore';

export interface Session {
  game: GameDefinition;
  module: AnyGameModule;
  players: Player[];
  settings: GameSettings;
  state: unknown;
  outcome: GameOutcome | null;
  /** Ids of saved players who beat their previous best in this game (set when it finishes). */
  personalBests: string[];
  seed: number;
  rng: Rng;
}

interface SessionState {
  session: Session | null;
  /** Last rejected-action message (e.g. out of turn); cleared on the next accepted action. */
  rejection: string | null;
  start: (
    game: GameDefinition,
    module: AnyGameModule,
    players: Player[],
    settings: GameSettings,
    seed?: number,
  ) => void;
  dispatch: (playerId: string, action: unknown) => boolean;
  /**
   * Plays the computer's move when the current player is a bot (Phase 12). Returns false when it
   * is not a bot's turn, the game has no bot support, or the bot has nothing to do yet.
   */
  botMove: () => boolean;
  restart: () => void;
  exit: () => void;
}

const freshSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

function init(
  game: GameDefinition,
  module: AnyGameModule,
  players: Player[],
  settings: GameSettings,
  seed: number,
): Session {
  const rng = createRng(seed);
  const ordered = randomOrder(players, rng).map((p) => ({ ...p, score: 0 }));
  const state = module.createInitialState({ players: ordered, settings, rng });
  return {
    game,
    module,
    players: ordered,
    settings,
    state,
    outcome: module.selectResult(state),
    personalBests: [],
    seed,
    rng,
  };
}

/** Session state is never persisted; only the finished result is recorded to history. */
export const useSessionStore = create<SessionState>((set, get) => ({
  session: null,
  rejection: null,
  start: (game, module, players, settings, seed = freshSeed()) => {
    useUsageStore.getState().addPlay(Date.now(), game.id);
    set({ session: init(game, module, players, settings, seed), rejection: null });
  },
  dispatch: (playerId, action) => {
    const { session } = get();
    if (!session || session.outcome) return false;
    const { module, state, rng } = session;
    if (!session.players.some((p) => p.id === playerId)) return false;
    const current = module.selectCurrentPlayerId(state);
    if (current !== null && current !== playerId) {
      const who = session.players.find((p) => p.id === current)?.name ?? 'another player';
      set({ rejection: `It is ${who}'s turn.` });
      return false;
    }
    const next = module.reducer(state, action, { rng });
    const outcome = module.selectResult(next);
    let personalBests: string[] = [];
    if (outcome) {
      const record = buildRecord(
        session.game.id,
        session.players,
        outcome,
        crypto.randomUUID(),
        Date.now(),
      );
      if (record) {
        const history = useHistoryStore.getState();
        // Checked before recording, while the stored best is still the previous one.
        personalBests = session.players
          .filter((p) => {
            const part = record.participants.find((r) => r.profileId === p.profileId);
            return part !== undefined && isPersonalBest(history.aggregates, record, part);
          })
          .map((p) => p.id);
        history.record(record);
      }
    }
    set({ session: { ...session, state: next, outcome, personalBests }, rejection: null });
    return true;
  },
  botMove: () => {
    const { session, dispatch } = get();
    if (!session || session.outcome || !session.module.selectBotAction) return false;
    const currentId = session.module.selectCurrentPlayerId(session.state);
    const bot = session.players.find((p) => p.id === currentId && p.bot);
    if (!bot) return false;
    const action = session.module.selectBotAction(session.state, { player: bot, rng: session.rng });
    return action !== null && dispatch(bot.id, action);
  },
  restart: () => {
    const { session } = get();
    if (!session) return;
    // New seed so a restart is a genuinely new game, with the same lineup.
    set({
      session: init(session.game, session.module, session.players, session.settings, freshSeed()),
      rejection: null,
    });
  },
  exit: () => set({ session: null, rejection: null }),
}));
