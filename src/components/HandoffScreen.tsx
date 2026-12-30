import { EyeOff } from 'lucide-react';
import type { Player } from '@/core/types';
import { Button } from './Button';

export type HandoffPlayer = Pick<Player, 'id' | 'name' | 'avatar' | 'colour'>;

interface Props {
  /** Who the device is being passed to. */
  player: HandoffPlayer;
  /** Optional line under the heading (e.g. "Ben has chosen"). */
  message?: string;
  /** Button text (default "I'm <name>, show my choice"). */
  readyLabel?: string;
  onReady: () => void;
}

/** A cover screen that hides everything while the device changes hands. */
export function HandoffScreen({ player, message, readyLabel, onReady }: Props) {
  return (
    <section
      aria-label="Pass the device"
      className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-card bg-surface p-6 text-center shadow-pop"
      style={{ borderTop: `8px solid ${player.colour}` }}
    >
      <EyeOff size={40} aria-hidden className="text-slate-500" />
      <span className="text-6xl" aria-hidden>
        {player.avatar}
      </span>
      <h2 className="text-3xl font-bold">Pass the device to {player.name}</h2>
      <p className="text-lg text-muted">
        {message ?? 'Everyone else, look away! Your choice stays secret.'}
      </p>
      {/* autoFocus: the device just changed hands, so keyboard and switch users land on the button */}
      <Button autoFocus onClick={onReady}>
        {readyLabel ?? `I'm ${player.name}, show my choice`}
      </Button>
    </section>
  );
}
