import { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { buildLeaderboard, variantsOf, type Period } from '@/core/leaderboard';
import { GAMES } from '@/games/registry';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { LeaderboardTable } from './LeaderboardTable';
import { UsageSummary } from './UsageSummary';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: 'month', label: 'Last 30 days' },
  { id: 'week', label: 'Last 7 days' },
];

const SELECT = 'min-h-touch rounded-2xl border-2 border-edge-strong bg-surface px-4 text-base';

export function LeaderboardPage() {
  const records = useHistoryStore((s) => s.records);
  const aggregates = useHistoryStore((s) => s.aggregates);
  const profiles = useProfilesStore((s) => s.profiles);
  const [period, setPeriod] = useState<Period>('all');
  const [gameId, setGameId] = useState('');
  const [variant, setVariant] = useState('');
  const [now] = useState(Date.now); // fixed at page open; reopening refreshes the window

  const gameName = (id: string) => GAMES.find((g) => g.id === id)?.name ?? id;
  const gameIds = useMemo(
    () =>
      [...new Set(records.map((r) => r.gameId))].sort((a, b) =>
        gameName(a).localeCompare(gameName(b)),
      ),
    [records],
  );
  const variants = useMemo(() => (gameId ? variantsOf(records, gameId) : []), [records, gameId]);

  const rows = useMemo(
    () =>
      buildLeaderboard({
        records,
        aggregates,
        names: Object.fromEntries(profiles.map((p) => [p.id, p.name])),
        period,
        now,
        gameId: gameId || undefined,
        variant: variant || undefined,
      }),
    [records, aggregates, profiles, period, gameId, variant, now],
  );
  const avatar = (id: string) => profiles.find((p) => p.id === id)?.avatar ?? '🙂';
  const metric = records.find((r) => r.gameId === gameId && r.metricLabel);
  // A best is only meaningful within one variant: hide the column while variants are mixed.
  const mixed = variants.length > 1 && !variant;
  const bestLabel = gameId && !mixed ? (metric?.metricLabel ?? 'Best score') : undefined;
  const caption = [
    gameId ? gameName(gameId) : 'Overall',
    variant,
    'leaderboard,',
    PERIODS.find((p) => p.id === period)!.label,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl font-bold sm:text-4xl">Leaderboard</h1>
      <UsageSummary />
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <select
          aria-label="Game"
          value={gameId}
          onChange={(e) => {
            setGameId(e.target.value);
            setVariant('');
          }}
          className={SELECT}
        >
          <option value="">Overall</option>
          {gameIds.map((id) => (
            <option key={id} value={id}>
              {gameName(id)}
            </option>
          ))}
        </select>
        {variants.length > 0 && (
          <select
            aria-label="Variant"
            value={variant}
            onChange={(e) => setVariant(e.target.value)}
            className={SELECT}
          >
            <option value="">All variants</option>
            {variants.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Time period"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
          className={SELECT}
        >
          {PERIODS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>
      {mixed && rows.length > 0 && (
        <p className="text-muted">Pick a variant to see the best for each one.</p>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={<Trophy size={36} aria-hidden />}
          title="No games recorded yet"
          message="Play a game with saved profiles and the results will show up here. Guests are not listed."
        />
      ) : (
        <LeaderboardTable rows={rows} caption={caption} bestLabel={bestLabel} avatar={avatar} />
      )}
    </div>
  );
}
