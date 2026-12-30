import type { GameCategory } from '@/core/types';
import { CATEGORY_META } from './categories';

export function CategoryChip({ category }: { category: GameCategory }) {
  const m = CATEGORY_META[category];
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${m.soft} ${m.text}`}>
      {m.label}
    </span>
  );
}
