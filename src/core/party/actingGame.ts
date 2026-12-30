import { difficultyFor } from '../questions/engine';
import { advanceTurn } from '../turns';
import type { Difficulty, GameOutcome, GameSettings, Player, Rng } from '../types';

/**
 * Generic pure engine for "one player acts, the others guess aloud" party games (Charades,
 * Pictionary). Each turn: the device is handed to the actor (handoff), the actor sees the secret
 * word, starts the timer, then taps "Got it" (and picks who guessed) or "Skip" before time runs
 * out. The engine never reads a clock: the view sends one `tick` per second while acting.
 * The word stays in state but views only show it in the `secret` and `reveal` phases.
 */
export interface ActingWord {
  id: string;
  text: string;
  category: string;
  difficulty: Difficulty;
}

export interface ActingConfig {
  words: readonly ActingWord[];
  /** Seconds the actor has per word. */
  seconds: number;
  /** How many times each player acts. */
  turnsPerPlayer: number;
}

export const POINTS_ACTOR = 1;
export const POINTS_GUESSER = 1;

export type ActingPhase = 'handoff' | 'secret' | 'acting' | 'guesser' | 'reveal' | 'finished';

export interface TurnOutcome {
  outcome: 'guessed' | 'skipped' | 'timeout';
  guesserId: string | null;
}

export interface ActingState {
  order: string[];
  /** Index into `order` of the actor. */
  turn: number;
  turnsTaken: number;
  totalTurns: number;
  difficulties: Record<string, Difficulty>;
  phase: ActingPhase;
  /** The current secret word. */
  word: ActingWord | null;
  /** Word ids already used this session (no repeats until a difficulty runs out). */
  used: string[];
  timeLeft: number;
  scores: Record<string, number>;
  last: TurnOutcome | null;
}

export type ActingAction =
  | { type: 'ready' }
  | { type: 'start' }
  | { type: 'tick' }
  | { type: 'gotIt' }
  /** Back from the guesser picker to acting (tapped "Got it" by mistake). */
  | { type: 'resume' }
  | { type: 'guessedBy'; playerId: string }
  | { type: 'skip' }
  | { type: 'next' };

/**
 * Picks an unused word at `difficulty`. When that difficulty is used up its words become available
 * again; a bank with no words at that difficulty falls back to every word.
 */
export function pickWord(
  words: readonly ActingWord[],
  difficulty: Difficulty,
  used: readonly string[],
  rng: Rng,
): { word: ActingWord; used: string[] } {
  if (words.length === 0) throw new RangeError('the word list is empty');
  const tier = words.filter((w) => w.difficulty === difficulty);
  const pool = tier.length > 0 ? tier : words;
  const fresh = pool.filter((w) => !used.includes(w.id));
  const poolIds = new Set(pool.map((w) => w.id));
  const keep = fresh.length > 0 ? used : used.filter((id) => !poolIds.has(id));
  const word = rng.pick(fresh.length > 0 ? fresh : pool);
  return { word, used: [...keep, word.id] };
}

export function createActingEngine(config: ActingConfig) {
  function beginTurn(state: ActingState, rng: Rng): ActingState {
    const actor = state.order[state.turn]!;
    const { word, used } = pickWord(config.words, state.difficulties[actor]!, state.used, rng);
    return { ...state, phase: 'handoff', word, used, timeLeft: config.seconds, last: null };
  }

  function createInitialState(ctx: {
    players: Player[];
    settings: GameSettings;
    rng: Rng;
  }): ActingState {
    if (ctx.players.length < 2) throw new RangeError('needs at least 2 players');
    const ids = ctx.players.map((p) => p.id);
    const initial: ActingState = {
      order: ids,
      turn: 0,
      turnsTaken: 0,
      totalTurns: ids.length * config.turnsPerPlayer,
      difficulties: Object.fromEntries(
        ctx.players.map((p) => [p.id, difficultyFor(p, ctx.settings)]),
      ),
      phase: 'handoff',
      word: null,
      used: [],
      timeLeft: config.seconds,
      scores: Object.fromEntries(ids.map((id) => [id, 0])),
      last: null,
    };
    return beginTurn(initial, ctx.rng);
  }

  const endTurn = (state: ActingState, last: TurnOutcome, scores = state.scores): ActingState => ({
    ...state,
    phase: 'reveal',
    scores,
    last,
    turnsTaken: state.turnsTaken + 1,
  });

  function reducer(state: ActingState, action: ActingAction, ctx: { rng: Rng }): ActingState {
    const actor = state.order[state.turn]!;
    switch (action.type) {
      case 'ready':
        return state.phase === 'handoff' ? { ...state, phase: 'secret' } : state;
      case 'start':
        return state.phase === 'secret' ? { ...state, phase: 'acting' } : state;
      case 'tick': {
        if (state.phase !== 'acting') return state;
        const timeLeft = state.timeLeft - 1;
        if (timeLeft > 0) return { ...state, timeLeft };
        return endTurn({ ...state, timeLeft: 0 }, { outcome: 'timeout', guesserId: null });
      }
      case 'gotIt':
        return state.phase === 'acting' ? { ...state, phase: 'guesser' } : state;
      case 'resume':
        return state.phase === 'guesser' ? { ...state, phase: 'acting' } : state;
      case 'guessedBy': {
        const guesser = action.playerId;
        if (state.phase !== 'guesser' || guesser === actor || !state.order.includes(guesser)) {
          return state;
        }
        const scores = {
          ...state.scores,
          [actor]: state.scores[actor]! + POINTS_ACTOR,
          [guesser]: state.scores[guesser]! + POINTS_GUESSER,
        };
        return endTurn(state, { outcome: 'guessed', guesserId: guesser }, scores);
      }
      case 'skip':
        return state.phase === 'acting'
          ? endTurn(state, { outcome: 'skipped', guesserId: null })
          : state;
      case 'next': {
        if (state.phase !== 'reveal') return state;
        if (state.turnsTaken >= state.totalTurns) return { ...state, phase: 'finished' };
        return beginTurn({ ...state, turn: advanceTurn(state.turn, state.order.length) }, ctx.rng);
      }
      default:
        return assertNever(action);
    }
  }

  return {
    createInitialState,
    reducer,
    /** The actor dispatches every action (including who guessed). */
    selectCurrentPlayerId: (s: ActingState): string | null =>
      s.phase === 'finished' ? null : s.order[s.turn]!,
    selectScores: (s: ActingState): Record<string, number> => s.scores,
    selectResult(s: ActingState): GameOutcome | null {
      if (s.phase !== 'finished') return null;
      const top = Math.max(...Object.values(s.scores));
      // Nobody guessed anything: a draw with no winner.
      return {
        winnerIds: top > 0 ? s.order.filter((id) => s.scores[id] === top) : [],
        scores: s.scores,
      };
    },
  };
}

function assertNever(x: never): never {
  throw new Error(`Unhandled action ${JSON.stringify(x)}`);
}
