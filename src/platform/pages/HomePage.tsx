import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORY_META } from '@/components/categories';
import { GameIcon } from '@/components/GameIcon';
import { GAME_CATEGORIES } from '@/core/types';
import { GAMES, gamesByCategory } from '@/games/registry';
import { GameBrowser } from '../GameBrowser';
import { PlayAgain } from './PlayAgain';

const CATEGORY_ICON = {
  geography: 'Globe',
  general: 'Lightbulb',
  board: 'Dices',
  brain: 'Brain',
  party: 'Hand',
  arcade: 'Rocket',
  little: 'Baby',
} as const;

export function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <header className="pal-home-hero flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Play &amp; Learn</h1>
          <p className="text-lg text-muted">Family games to play together on one device.</p>
        </div>
        <span
          aria-hidden="true"
          className="pal-unicorn-motif shrink-0 items-center gap-2 text-4xl sm:text-5xl"
        >
          🦄<span className="hidden sm:inline">🌈</span>
        </span>
      </header>
      <PlayAgain />
      <nav aria-label="Categories" className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {GAME_CATEGORIES.map((c) => {
          const m = CATEGORY_META[c];
          return (
            <Link
              key={c}
              to={m.path}
              className={`flex min-h-touch flex-col items-center gap-1 rounded-card p-4 max-sm:last:col-span-2 text-center font-display text-lg font-bold shadow-card ${m.soft} ${m.text}`}
            >
              <GameIcon name={CATEGORY_ICON[c]} size={32} />
              {m.label}
              <span className="text-sm font-medium">{gamesByCategory(c).length} games</span>
            </Link>
          );
        })}
      </nav>
      <Link
        to="/spirituality"
        className="flex min-h-touch items-center gap-3 rounded-card bg-spirit-100 p-4 font-display text-lg font-bold text-spirit-700 shadow-card"
      >
        <Sparkles size={28} aria-hidden />
        <span>
          Spirituality
          <span className="block text-sm font-medium">Gods, mantras and festivals of India</span>
        </span>
      </Link>
      <GameBrowser games={GAMES} showCategoryFilter />
    </div>
  );
}
