import type { GameCategory } from '@/core/types';

export interface CategoryMeta {
  label: string;
  path: string;
  /** static class strings so Tailwind can see them */
  soft: string;
  solid: string;
  text: string;
  ring: string;
}

export const CATEGORY_META: Record<GameCategory, CategoryMeta> = {
  geography: {
    label: 'Geography Explorer',
    path: '/geography',
    soft: 'bg-geography-100',
    solid: 'bg-geography-500',
    text: 'text-geography-700',
    ring: 'ring-geography-500',
  },
  general: {
    label: 'General Knowledge',
    path: '/general',
    soft: 'bg-general-100',
    solid: 'bg-general-500',
    text: 'text-general-700',
    ring: 'ring-general-500',
  },
  board: {
    label: 'Board Games',
    path: '/board',
    soft: 'bg-board-100',
    solid: 'bg-board-500',
    text: 'text-board-700',
    ring: 'ring-board-500',
  },
  brain: {
    label: 'Brain Games',
    path: '/brain',
    soft: 'bg-brain-100',
    solid: 'bg-brain-500',
    text: 'text-brain-700',
    ring: 'ring-brain-500',
  },
  party: {
    label: 'Party Games',
    path: '/party',
    soft: 'bg-party-100',
    solid: 'bg-party-500',
    text: 'text-party-700',
    ring: 'ring-party-500',
  },
  little: {
    label: 'Little Ones',
    path: '/little',
    soft: 'bg-little-100',
    solid: 'bg-little-500',
    text: 'text-little-700',
    ring: 'ring-little-500',
  },
  arcade: {
    label: 'Arcade',
    path: '/arcade',
    soft: 'bg-arcade-100',
    solid: 'bg-arcade-500',
    text: 'text-arcade-700',
    ring: 'ring-arcade-500',
  },
};
