import { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { buildLeaderboard, type Period } from '@/core/leaderboard';
import { GAMES } from '@/games/registry';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useProfilesStore } from '@/platform/stores/profilesStore';

const PERIODS: { id: Period; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: 'month', label: 'Last 30 days' },
  { id: 'week', label: 'Last 7 days' },
];

const SELECT = 'min-h-touch rounded-2xl border-2 border-indigo-200 bg-white px-4 text-base';

export function LeaderboardPage() {
  const records = useHistoryStore((s) => s.records);
  const aggregates = useHistoryStore((s) => s.aggregates);
  const profiles = useProfilesStore((s) => s.profiles);
  const [period, setPeriod] = useState<Period>('all');
  const [gameId, setGameId] = useState('');
  const [now] = useState(Date.now); // fixed at page open; reopening refreshes the window

  const gameName = (id: string) => GAMES.find((g) => g.id === id)?.name ?? id;
  const gameIds = useMemo(
    () =>
      [...new Set(records.map((r) => r.gameId))].sort((a, b) =>
        gameName(a).localeCompare(gameName(b)),
      ),
    [records],
  );

  const rows = useMemo(
    () =>
      buildLeaderboard({
        records,
        aggregates,
        names: Object.fromEntries(profiles.map((p) => [p.id, p.name])),
        period,
        now,
        gameId: gameId || undefined,
      }),
    [records, aggregates, profiles, period, gameId, now],
  );
  const avatar = (id: string) => profiles.find((p) => p.id === id)?.avatar ?? '🙂';
  const metric = records.find((r) => r.gameId === gameId && r.metricLabel);
  const bestLabel = metric?.metricLabel ?? 'Best score';

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-4xl font-bold">Leaderboard</h1>
      <div className="flex flex-col gap-3 sm:flex-row">
        <select
          aria-label="Game"
          value={gameId}
          onChange={(e) => setGameId(e.target.value)}
          className={SELECT}
        >
          <option value="">Overall</option>
          {gameIds.map((id) => (
            <option key={id} value={id}>
              {gameName(id)}
            </option>
          ))}
        </select>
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

      {rows.length === 0 ? (
        <EmptyState
          icon={<Trophy size={36} aria-hidden />}
          title="No games recorded yet"
          message="Play a game with saved profiles and the results will show up here. Guests are not listed."
        />
      ) : (
        <div className="overflow-x-auto rounded-card bg-white shadow-card">
          <table className="w-full text-left">
            <caption className="sr-only">
              {gameId ? gameName(gameId) : 'Overall'} leaderboard,{' '}
              {PERIODS.find((p) => p.id === period)!.label}
            </caption>
            <thead>
              <tr className="border-b border-indigo-100 text-sm text-slate-600">
                <th scope="col" className="p-3">
                  #
                </th>
                <th scope="col" className="p-3">
                  Player
                </th>
                <th scope="col" className="p-3">
                  Wins
                </th>
                <th scope="col" className="p-3">
                  Win rate
                </th>
                <th scope="col" className="p-3">
                  Games
                </th>
                <th scope="col" className="p-3">
                  Points
                </th>
                {gameId && (
                  <th scope="col" className="p-3">
                    {bestLabel}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.profileId} className="border-b border-indigo-50 text-lg">
                  <td className="p-3 font-bold">{i + 1}</td>
                  <th scope="row" className="p-3 font-bold">
                    <span aria-hidden>{avatar(r.profileId)}</span> {r.name}
                  </th>
                  <td className="p-3">{r.wins}</td>
                  <td className="p-3">{Math.round(r.winRate * 100)}%</td>
                  <td className="p-3">{r.games}</td>
                  <td className="p-3">{r.points}</td>
                  {gameId && <td className="p-3">{r.best}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
