import { useEffect, useRef, type ReactNode } from 'react';
import type { ActingAction, ActingState } from '@/core/party/actingGame';
import type { Player } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { useTicker } from '@/platform/timers/useTicker';
import { HandoffScreen } from '../HandoffScreen';
import { ActingControls, GuesserPicker, SecretWord, TurnReveal } from './ActingPanels';

const SECOND_MS = 1000;

interface Props {
  state: ActingState;
  players: Player[];
  dispatch: (playerId: string, action: ActingAction) => boolean;
  paused: boolean;
  /** Shown with the secret word, e.g. "Act it out without speaking." */
  instructions: string;
  /** Shown while acting, above the clock (Pictionary's drawing board). Never shows the word. */
  stage?: ReactNode;
}

/**
 * Turn flow shared by Charades and Pictionary: handoff cover -> secret word -> acting (clock,
 * Got it / Skip) -> who guessed -> reveal. The word is only rendered in the secret and reveal
 * phases, so it is never in the DOM while the device is being passed or while others watch.
 */
export function ActingRound({ state, players, dispatch, paused, instructions, stage }: Props) {
  const { play } = useSound();
  const byId = new Map(players.map((p) => [p.id, p]));
  const actor = byId.get(state.order[state.turn]!)!;
  const act = (action: ActingAction) => dispatch(actor.id, action);
  useTicker(() => act({ type: 'tick' }), SECOND_MS, state.phase === 'acting' && !paused);

  const previous = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'reveal' && previous.current !== 'reveal') {
      play(state.last?.outcome === 'guessed' ? 'correct' : 'incorrect');
    }
    previous.current = state.phase;
  }, [state.phase, state.last, play]);

  const turnLine = `Turn ${Math.min(state.turnsTaken + 1, state.totalTurns)} of ${state.totalTurns}`;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <p className="text-center font-bold text-muted">{turnLine}</p>
      {state.phase === 'handoff' && (
        <HandoffScreen
          key={state.turnsTaken}
          player={actor}
          message={`Everyone else, look away! Only ${actor.name} may see the word.`}
          onReady={() => act({ type: 'ready' })}
        />
      )}
      {state.phase === 'secret' && state.word && (
        <SecretWord
          word={state.word}
          actor={actor}
          instructions={instructions}
          onStart={() => act({ type: 'start' })}
        />
      )}
      {state.phase === 'acting' && (
        <section aria-label={`${actor.name} is up`} className="flex flex-col gap-3">
          {stage}
          <ActingControls
            timeLeft={state.timeLeft}
            onGotIt={() => act({ type: 'gotIt' })}
            onSkip={() => act({ type: 'skip' })}
          />
        </section>
      )}
      {state.phase === 'guesser' && (
        <GuesserPicker
          guessers={state.order.filter((id) => id !== actor.id).map((id) => byId.get(id)!)}
          onPick={(playerId) => act({ type: 'guessedBy', playerId })}
          onBack={() => act({ type: 'resume' })}
        />
      )}
      {state.phase === 'reveal' && (
        <TurnReveal state={state} players={players} onNext={() => act({ type: 'next' })} />
      )}
    </div>
  );
}
