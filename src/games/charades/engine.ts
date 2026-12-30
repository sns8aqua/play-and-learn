import { createActingEngine } from '@/core/party/actingGame';
import { CHARADES_WORDS } from './data/words';

export type {
  ActingState as CharadesState,
  ActingAction as CharadesAction,
} from '@/core/party/actingGame';

/** Seconds the actor has to get the word across. */
export const CHARADES_SECONDS = 60;
export const TURNS_PER_PLAYER = 2;

/** The actor sees a word privately, acts it out in silence; the others guess aloud. */
export const engine = createActingEngine({
  words: CHARADES_WORDS,
  seconds: CHARADES_SECONDS,
  turnsPerPlayer: TURNS_PER_PLAYER,
});
