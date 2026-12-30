import type { ReactNode } from 'react';
import type { Player } from '@/core/types';

type Face = Pick<Player, 'name' | 'avatar' | 'colour'> & { profileId?: string };

interface Props {
  player: Face;
  /** Small text under the name (e.g. "Guest", score). */
  subtitle?: ReactNode;
  highlight?: boolean;
  children?: ReactNode;
}

export function PlayerCard({ player, subtitle, highlight = false, children }: Props) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-surface p-3 shadow-card ${
        highlight ? 'ring-4 ring-brand-600' : ''
      }`}
      style={{ borderLeft: `8px solid ${player.colour}` }}
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-soft text-3xl">
        {player.avatar}
      </span>
      <div className="min-w-[7rem] flex-1">
        <div className="break-words text-lg font-bold">{player.name}</div>
        {subtitle && <div className="text-sm text-muted">{subtitle}</div>}
      </div>
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  );
}
