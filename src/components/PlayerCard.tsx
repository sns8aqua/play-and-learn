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
      className={`flex items-center gap-3 rounded-card bg-white p-3 shadow-card ${
        highlight ? 'ring-4 ring-brand-600' : ''
      }`}
      style={{ borderLeft: `8px solid ${player.colour}` }}
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-3xl">
        {player.avatar}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-bold">{player.name}</div>
        {subtitle && <div className="text-sm text-slate-600">{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}
