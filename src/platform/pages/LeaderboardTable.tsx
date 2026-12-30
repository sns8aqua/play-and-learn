import type { LeaderboardRow } from '@/core/leaderboard';

interface Props {
  rows: LeaderboardRow[];
  caption: string;
  /** Header for the per-game best column; omitted when the column is hidden. */
  bestLabel?: string;
  avatar: (profileId: string) => string;
}

const CELL = 'p-3';

export function LeaderboardTable({ rows, caption, bestLabel, avatar }: Props) {
  const headers = ['#', 'Player', 'Wins', 'Win rate', 'Games', 'Points'];
  return (
    <div className="overflow-x-auto rounded-card bg-surface shadow-card">
      <table className="w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-edge text-sm text-muted">
            {headers.map((h) => (
              <th key={h} scope="col" className={CELL}>
                {h}
              </th>
            ))}
            {bestLabel && (
              <th scope="col" className={CELL}>
                {bestLabel}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.profileId} className="border-b border-indigo-50 text-lg">
              <td className={`${CELL} font-bold`}>{i + 1}</td>
              <th scope="row" className={`${CELL} font-bold`}>
                <span aria-hidden>{avatar(r.profileId)}</span> {r.name}
              </th>
              <td className={CELL}>{r.wins}</td>
              <td className={CELL}>{Math.round(r.winRate * 100)}%</td>
              <td className={CELL}>{r.games}</td>
              <td className={CELL}>{r.points}</td>
              {bestLabel && <td className={CELL}>{r.best ?? '–'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
