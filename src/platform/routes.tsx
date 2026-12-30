import { Navigate, Route, Routes } from 'react-router-dom';
import { GAME_CATEGORIES } from '@/core/types';
import { CATEGORY_META } from '@/components/categories';
import { AppLayout } from './AppLayout';
import { CategoryPage } from './pages/CategoryPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { PlayPage } from './pages/PlayPage';
import { StubPage } from './pages/StubPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        {GAME_CATEGORIES.map((c) => (
          <Route key={c} path={CATEGORY_META[c].path} element={<CategoryPage category={c} />} />
        ))}
        <Route path="/play/:gameId" element={<PlayPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/settings" element={<StubPage title="Settings" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
