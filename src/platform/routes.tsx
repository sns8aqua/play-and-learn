import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { GAME_CATEGORIES } from '@/core/types';
import { CATEGORY_META } from '@/components/categories';
import { AppLayout } from './AppLayout';
import { CategoryPage } from './pages/CategoryPage';
import { HomePage } from './pages/HomePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { PlayPage } from './pages/PlayPage';
import { SettingsPage } from './pages/SettingsPage';

// Learn pages (no game, no scoring) load on demand so they stay out of the main chunk.
const lazyPage = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));
const SpiritualityHome = lazyPage(
  () => import('./pages/spirituality/SpiritualityHome'),
  'SpiritualityHome',
);
const GodsPage = lazyPage(() => import('./pages/spirituality/GodsPage'), 'GodsPage');
const GodPage = lazyPage(() => import('./pages/spirituality/GodPage'), 'GodPage');
const MantrasPage = lazyPage(() => import('./pages/spirituality/MantrasPage'), 'MantrasPage');
const FestivalsPage = lazyPage(() => import('./pages/spirituality/FestivalsPage'), 'FestivalsPage');
const FestivalPage = lazyPage(() => import('./pages/spirituality/FestivalPage'), 'FestivalPage');

const learn = (el: React.ReactNode) => (
  <Suspense fallback={<p role="status">Loading…</p>}>{el}</Suspense>
);

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        {GAME_CATEGORIES.map((c) => (
          <Route key={c} path={CATEGORY_META[c].path} element={<CategoryPage category={c} />} />
        ))}
        <Route path="/spirituality" element={learn(<SpiritualityHome />)} />
        <Route path="/spirituality/gods" element={learn(<GodsPage />)} />
        <Route path="/spirituality/gods/:godId" element={learn(<GodPage />)} />
        <Route path="/spirituality/mantras" element={learn(<MantrasPage />)} />
        <Route path="/spirituality/festivals" element={learn(<FestivalsPage />)} />
        <Route path="/spirituality/festivals/:festivalId" element={learn(<FestivalPage />)} />
        <Route path="/play/:gameId" element={<PlayPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
