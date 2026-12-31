import type { AppTheme } from '@/core/types';

export const THEMES: readonly { id: AppTheme; name: string; icon: string; description: string }[] =
  [
    { id: 'classic', name: 'Classic', icon: '🎨', description: 'Our original playful colours.' },
    {
      id: 'unicorn',
      name: 'Unicorn',
      icon: '🦄',
      description: 'Bouncy letters, rainbow trails and unicorn magic.',
    },
    { id: 'ocean', name: 'Ocean', icon: '🌊', description: 'Fresh blues and peaceful sea greens.' },
    {
      id: 'minimal',
      name: 'Minimal',
      icon: '⚪',
      description: 'Clean graphite, soft shadows and frosted bars.',
    },
  ];
