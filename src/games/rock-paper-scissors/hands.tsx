import { Hand as PaperIcon, HandFist, Scissors } from 'lucide-react';
import { Button } from '@/components/Button';
import type { HandoffPlayer } from '@/components/HandoffScreen';
import { HANDS, type Hand } from './engine';

const ICONS = { rock: HandFist, paper: PaperIcon, scissors: Scissors } as const;
const HAND_LABELS: Record<Hand, string> = {
  rock: 'Rock',
  paper: 'Paper',
  scissors: 'Scissors',
};

/** Icon plus text, never the icon alone. */
export function HandBadge({ hand, size = 40 }: { hand: Hand; size?: number }) {
  const Icon = ICONS[hand];
  return (
    <span className="inline-flex items-center gap-2 font-display text-2xl font-bold">
      <Icon aria-hidden size={size} />
      {HAND_LABELS[hand]}
    </span>
  );
}

/** One player's private picker. Rendered only while that player holds the device. */
export function HandPicker({
  player,
  onPick,
}: {
  player: HandoffPlayer;
  onPick: (hand: Hand) => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 text-center">
      <h2 className="text-xl font-bold sm:text-2xl">{player.name}, pick in secret</h2>
      <div role="group" aria-label="Your pick" className="grid gap-3 sm:grid-cols-3">
        {HANDS.map((hand) => (
          <Button
            key={hand}
            variant="secondary"
            className="h-auto min-h-24 flex-col py-3"
            onClick={() => onPick(hand)}
          >
            <HandBadge hand={hand} />
          </Button>
        ))}
      </div>
    </div>
  );
}
