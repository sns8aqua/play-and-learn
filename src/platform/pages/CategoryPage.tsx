import { CATEGORY_META } from '@/components/categories';
import type { GameCategory } from '@/core/types';
import { gamesByCategory } from '@/games/registry';
import { GameBrowser } from '../GameBrowser';

export function CategoryPage({ category }: { category: GameCategory }) {
  const meta = CATEGORY_META[category];
  return (
    <div className="flex flex-col gap-5">
      <h1 className={`text-3xl font-bold sm:text-4xl ${meta.text}`}>{meta.label}</h1>
      <GameBrowser games={gamesByCategory(category)} />
    </div>
  );
}
