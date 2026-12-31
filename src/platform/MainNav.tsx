import { NavLink } from 'react-router-dom';
import {
  Baby,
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

const NAV: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'Home', Icon: Home },
  { to: '/geography', label: 'Geography Explorer', Icon: Globe },
  { to: '/general', label: 'General Knowledge', Icon: Lightbulb },
  { to: '/board', label: 'Board Games', Icon: Dices },
  { to: '/brain', label: 'Brain Games', Icon: Brain },
  { to: '/party', label: 'Party Games', Icon: PartyPopper },
  { to: '/arcade', label: 'Arcade', Icon: Gamepad2 },
  { to: '/little', label: 'Little Ones', Icon: Baby },
  { to: '/spirituality', label: 'Spirituality', Icon: Sparkles },
  { to: '/leaderboard', label: 'Leaderboard', Icon: Trophy },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

/** The main links, shared by the desktop sidebar and the mobile menu. */
export function MainNav({ label, onNavigate }: { label: string; onNavigate?: () => void }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1">
      {NAV.map(({ to, label: name, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `pal-nav-item flex min-h-touch shrink-0 items-center gap-3 rounded-2xl px-4 text-base font-bold ${
              isActive ? 'bg-brand-600 text-white' : 'text-brand-700 hover:bg-brand-50'
            }`
          }
        >
          <Icon size={24} aria-hidden />
          <span>{name}</span>
        </NavLink>
      ))}
    </nav>
  );
}
