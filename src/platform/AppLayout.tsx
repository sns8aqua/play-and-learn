import { Outlet, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PageTransition } from '@/components/motion/PageTransition';
import { useSyncMotionAttribute } from '@/platform/motion/useMotion';
import { ThemeQuickSwitch } from '@/platform/theme/ThemeQuickSwitch';
import { useSyncTextSizeAttribute, useSyncThemeAttribute } from '@/platform/theme/useTheme';
import { MainNav } from './MainNav';
import { MobileMenu } from './MobileMenu';
import { NoticeBanner } from './NoticeBanner';
import { PwaStatus } from './pwa/PwaStatus';
import { useScrollToTop } from './useScrollToTop';
import { useUsageTracker } from './useUsageTracker';

export function AppLayout() {
  useSyncMotionAttribute();
  useSyncThemeAttribute();
  useSyncTextSizeAttribute();
  useUsageTracker();
  const { pathname } = useLocation();
  useScrollToTop(pathname);
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        className="fixed left-2 top-2 z-50 inline-flex min-h-touch -translate-y-24 items-center rounded-2xl bg-surface px-4 font-bold text-brand-700 shadow-pop focus:translate-y-0"
      >
        Skip to main content
      </a>
      <MobileMenu />
      <aside className="pal-sidebar hidden w-64 shrink-0 border-r border-edge bg-surface p-4 md:block">
        <div className="pal-brand-title mb-4 px-2 font-display text-2xl font-bold text-brand-700">
          Play &amp; Learn
        </div>
        <MainNav label="Main" />
        <div
          className="pal-unicorn-sidebar-art mt-6 rounded-card p-4 text-center"
          aria-hidden="true"
        >
          <span className="block text-5xl">🦄</span>
          <span className="mt-2 block font-display text-xl font-bold">A little magic.</span>
          <span className="block font-display text-lg">A lot to discover.</span>
          <span className="mt-3 block text-2xl">☁️ 🌈 ✨</span>
        </div>
      </aside>
      <main
        id="main"
        tabIndex={-1}
        className="min-w-0 outline-none flex-1 p-4 pb-8 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] md:p-8 md:pr-[max(2rem,env(safe-area-inset-right))]"
      >
        {/* On phones the theme picker lives in the menu. */}
        <div className="hidden md:block">
          <ThemeQuickSwitch />
        </div>
        <NoticeBanner />
        <PwaStatus />
        {/* Keyed by route so a crashed page recovers as soon as the family navigates away. */}
        <ErrorBoundary key={pathname}>
          <PageTransition routeKey={pathname}>
            <Outlet />
          </PageTransition>
        </ErrorBoundary>
      </main>
    </div>
  );
}
