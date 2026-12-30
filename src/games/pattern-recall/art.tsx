import { Droplet, Heart, Leaf, Moon, Star, Sun, type LucideIcon } from 'lucide-react';
import type { TileId } from './data/tiles';

/**
 * Each tile has a symbol, a name and a colour, so it is never told apart by colour alone.
 * `strong` (lit) colours all reach at least 4.5:1 with white text; `soft` is the resting tint.
 */
export const TILE_ART: Record<
  TileId,
  { name: string; icon: LucideIcon; strong: string; soft: string }
> = {
  star: { name: 'Star', icon: Star, strong: '#b45309', soft: '#fef3c7' },
  heart: { name: 'Heart', icon: Heart, strong: '#be123c', soft: '#ffe4e6' },
  moon: { name: 'Moon', icon: Moon, strong: '#4338ca', soft: '#e0e7ff' },
  leaf: { name: 'Leaf', icon: Leaf, strong: '#15803d', soft: '#dcfce7' },
  sun: { name: 'Sun', icon: Sun, strong: '#c2410c', soft: '#ffedd5' },
  drop: { name: 'Drop', icon: Droplet, strong: '#0369a1', soft: '#e0f2fe' },
};
