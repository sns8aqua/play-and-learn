import { useState, type ReactNode } from 'react';
import { HandoffScreen, type HandoffPlayer } from './HandoffScreen';

interface Props<C> {
  players: HandoffPlayer[];
  /** Renders the private picker for one player. Call `submit` with their choice. */
  renderChoice: (player: HandoffPlayer, submit: (choice: C) => void) => ReactNode;
  /** Called once, after the last player has chosen, with every choice by player id. */
  onComplete: (choices: Record<string, C>) => void;
}

/**
 * Simultaneous-choice flow for one shared device (Rock Paper Scissors and similar):
 * cover screen -> that player's private picker -> cover screen for the next player.
 * Choices stay inside this component and only leave through `onComplete`, so nobody can
 * peek at an earlier choice on screen.
 */
export function HiddenChoiceRound<C>({ players, renderChoice, onComplete }: Props<C>) {
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [choices, setChoices] = useState<Record<string, C>>({});
  const player = players[index];
  if (!player) return null;

  const submit = (choice: C) => {
    const next = { ...choices, [player.id]: choice };
    setChoices(next);
    setReady(false);
    if (index + 1 >= players.length) onComplete(next);
    setIndex(index + 1);
  };

  if (!ready) {
    return (
      <HandoffScreen
        key={player.id}
        player={player}
        message={index === 0 ? undefined : 'Choice saved and hidden. Look away, everyone else!'}
        onReady={() => setReady(true)}
      />
    );
  }
  return <section aria-label={`${player.name}'s choice`}>{renderChoice(player, submit)}</section>;
}
