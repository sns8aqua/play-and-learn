import { useMemo, useState } from 'react';
import { Clock, Flame } from 'lucide-react';
import { formatDuration, summarizeUsage } from '@/core/usage';
import { GAMES } from '@/games/registry';
import { useUsageStore } from '@/platform/stores/usageStore';

const TOP_GAMES = 3;

function dayLabel(index: number, key: string): string {
  if (index === 0) return 'Today';
  if (index === 1) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long' });
}

/** Time in the app for the last three days and the most played games. Stored on this device only. */
export function UsageSummary() {
  const days = useUsageStore((s) => s.days);
  const [now] = useState(Date.now); // fixed at page open; reopening refreshes it
  const summary = useMemo(() => summarizeUsage({ days }, now), [days, now]);
  const gameName = (id: string) => GAMES.find((g) => g.id === id)?.name ?? id;
  const busiest = Math.max(...summary.days.map((d) => d.ms), 1);
  const top = summary.games.filter((g) => g.plays > 0).slice(0, TOP_GAMES);

  return (
    <section
      aria-labelledby="usage-title"
      className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="usage-title" className="flex items-center gap-2 text-xl font-bold">
          <Clock aria-hidden size={22} /> Time played
        </h2>
        <span className="text-sm text-muted">Last 3 days · {formatDuration(summary.totalMs)}</span>
      </div>

      <ul className="flex flex-col gap-3">
        {summary.days.map((d, i) => (
          <li key={d.key} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate font-bold">{dayLabel(i, d.key)}</span>
            <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-surface-soft">
              <span
                className="block h-full rounded-full bg-brand-600"
                style={{ width: `${(d.ms / busiest) * 100}%` }}
              />
            </span>
            <span className="text-muted tabular-nums">
              {d.ms > 0 ? formatDuration(d.ms) : '—'}
              {d.plays > 0 ? ` · ${d.plays} ${d.plays === 1 ? 'game' : 'games'}` : ''}
            </span>
          </li>
        ))}
      </ul>

      <div>
        <h3 className="mb-2 flex items-center gap-2 text-base font-bold">
          <Flame aria-hidden size={18} /> Most played
        </h3>
        {top.length === 0 ? (
          <p className="text-sm text-muted">Play a game and it will show up here.</p>
        ) : (
          <ol className="flex flex-col gap-1 text-sm">
            {top.map((g, i) => (
              <li key={g.gameId} className="flex items-center justify-between gap-3">
                <span className="truncate">
                  {i + 1}. {gameName(g.gameId)}
                </span>
                <span className="shrink-0 text-muted">
                  {g.plays} {g.plays === 1 ? 'play' : 'plays'}
                  {g.ms > 0 ? ` · ${formatDuration(g.ms)}` : ''}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
