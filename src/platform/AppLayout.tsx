import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Brain,
  Dices,
  Gamepad2,
  Globe,
  Home,
  Lightbulb,
  PartyPopper,
  Settings,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PageTransition } from '@/components/motion/PageTransition';
import { useSyncMotionAttribute } from '@/platform/motion/useMotion';
import { ThemeQuickSwitch } from '@/platform/theme/ThemeQuickSwitch';
import { useSyncThemeAttribute } from '@/platform/theme/useTheme';
import { NoticeBanner } from './NoticeBanner';
import { PwaStatus } from './pwa/PwaStatus';

const NAV: { to: string; label: string; short: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'Home', short: 'Home', Icon: Home },
  { to: '/geography', label: 'Geography Explorer', short: 'Geography', Icon: Globe },
  { to: '/general', label: 'General Knowledge', short: 'General', Icon: Lightbulb },
  { to: '/board', label: 'Board Games', short: 'Board', Icon: Dices },
  { to: '/brain', label: 'Brain Games', short: 'Brain', Icon: Brain },
  { to: '/party', label: 'Party Games', short: 'Party', Icon: PartyPopper },
  { to: '/arcade', label: 'Arcade', short: 'Arcade', Icon: Gamepad2 },
  { to: '/spirituality', label: 'Spirituality', short: 'Spirit', Icon: Sparkles },
  { to: '/leaderboard', label: 'Leaderboard', short: 'Leaders', Icon: Trophy },
  { to: '/settings', label: 'Settings', short: 'Settings', Icon: Settings },
];

function NavItem({ item, compact }: { item: (typeof NAV)[number]; compact: boolean }) {
  const { to, label, short, Icon } = item;
  return (
    <NavLink
      to={to}
      end={to === '/'}
      aria-label={label}
      className={({ isActive }) =>
        `pal-nav-item flex min-h-touch shrink-0 items-center rounded-2xl font-bold ${
          compact ? 'flex-col justify-center px-2 py-1 text-xs' : 'gap-3 px-4 text-base'
        } ${isActive ? 'bg-brand-600 text-white' : 'text-brand-700 hover:bg-brand-50'}`
      }
    >
      <Icon size={compact ? 22 : 24} aria-hidden />
      <span>{compact ? short : label}</span>
    </NavLink>
  );
}

export function AppLayout() {
  useSyncMotionAttribute();
  useSyncThemeAttribute();
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        className="fixed left-2 top-2 z-50 inline-flex min-h-touch -translate-y-24 items-center rounded-2xl bg-surface px-4 font-bold text-brand-700 shadow-pop focus:translate-y-0"
      >
        Skip to main content
      </a>
      <aside className="pal-sidebar hidden w-64 shrink-0 border-r border-edge bg-surface p-4 md:block">
        <div className="pal-brand-title mb-4 px-2 font-display text-2xl font-bold text-brand-700">
          Play &amp; Learn
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV.map((n) => (
            <NavItem key={n.to} item={n} compact={false} />
          ))}
        </nav>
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
        className="min-w-0 outline-none flex-1 p-4 pb-28 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] md:p-8 md:pb-8 md:pr-[max(2rem,env(safe-area-inset-right))]"
      >
        <ThemeQuickSwitch />
        <NoticeBanner />
        <PwaStatus />
        {/* Keyed by route so a crashed page recovers as soon as the family navigates away. */}
        <ErrorBoundary key={pathname}>
          <PageTransition routeKey={pathname}>
            <Outlet />
          </PageTransition>
        </ErrorBoundary>
      </main>
      <nav
        aria-label="Main mobile"
        className="pal-mobile-nav fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-edge bg-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] md:hidden"
      >
        {NAV.map((n) => (
          <NavItem key={n.to} item={n} compact />
        ))}
      </nav>
    </div>
  );
}
