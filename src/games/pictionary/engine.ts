import { createActingEngine } from '@/core/party/actingGame';
import { PICTIONARY_WORDS } from './data/words';

export type {
  ActingState as PictionaryState,
  ActingAction as PictionaryAction,
} from '@/core/party/actingGame';

/** Seconds the artist has to draw the word. */
export const PICTIONARY_SECONDS = 90;
export const TURNS_PER_PLAYER = 2;

/** Same turn flow as Charades, but the actor draws on the board instead of acting. */
export const engine = createActingEngine({
  words: PICTIONARY_WORDS,
  seconds: PICTIONARY_SECONDS,
  turnsPerPlayer: TURNS_PER_PLAYER,
});
