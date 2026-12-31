import type { ReactNode } from 'react';
import type { Player } from '@/core/types';

type Face = Pick<Player, 'name' | 'avatar' | 'colour'> & { profileId?: string };

interface Props {
  player: Face;
  /** Small text under the name (e.g. "Guest", score). */
  subtitle?: ReactNode;
  highlight?: boolean;
  /** Scoreboard on a phone: one short line (small avatar, name cut with …, no subtitle). */
  compact?: boolean;
  children?: ReactNode;
}

export function PlayerCard({
  player,
  subtitle,
  highlight = false,
  compact = false,
  children,
}: Props) {
  // `sm:` restores the full card, so `compact` only changes phones.
  const c = compact
    ? {
        box: 'flex-nowrap gap-x-2 p-1.5 sm:flex-wrap sm:gap-x-3 sm:p-3',
        avatar: 'h-8 w-8 text-xl sm:h-12 sm:w-12 sm:text-3xl',
        text: 'min-w-0 sm:min-w-[7rem]',
        name: 'truncate text-base sm:overflow-visible sm:text-lg sm:whitespace-normal sm:[overflow-wrap:anywhere]',
        subtitle: 'hidden sm:block',
      }
    : {
        box: 'gap-x-3 p-3',
        avatar: 'h-12 w-12 text-3xl',
        text: 'min-w-[7rem]',
        name: 'break-words text-lg',
        subtitle: '',
      };
  return (
    <div
      className={`flex flex-wrap items-center gap-y-2 rounded-card bg-surface shadow-card ${c.box} ${
        highlight ? 'ring-4 ring-brand-600' : ''
      }`}
      style={{ borderLeft: `8px solid ${player.colour}` }}
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-full bg-surface-soft ${c.avatar}`}
      >
        {player.avatar}
      </span>
      <div className={`flex-1 ${c.text}`}>
        <div className={`font-bold ${c.name}`}>{player.name}</div>
        {subtitle && <div className={`text-sm text-muted ${c.subtitle}`}>{subtitle}</div>}
      </div>
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  );
}
