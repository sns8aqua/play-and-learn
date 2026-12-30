import type { Player } from '@/core/types';

export function TurnIndicator({ player }: { player: Player | null }) {
  if (!player) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-3 rounded-card px-4 py-3 text-xl font-bold text-white shadow-card"
      style={{ backgroundColor: player.colour }}
    >
      <span className="text-3xl" aria-hidden>
        {player.avatar}
      </span>
      <span className="[text-shadow:0_1px_2px_rgb(0_0_0/0.5)]">{player.name}'s turn</span>
    </div>
  );
}
