import {
  Anchor,
  Bell,
  Bird,
  Cat,
  Dog,
  Fish,
  Flower,
  Moon,
  Rabbit,
  Rocket,
  Snowflake,
  Sun,
  TreePine,
  Turtle,
  Umbrella,
  type LucideIcon,
} from 'lucide-react';
import type { SymbolId } from './data/cards';

interface Art {
  icon: LucideIcon;
  /** Shown under the picture, so a card never relies on colour or drawing alone. */
  name: string;
  colour: string;
}

/**
 * Card art set: 15 bundled SVG illustrations (lucide icons, so no emoji or network fonts):
 * animals (cat, dog, bird, fish, rabbit, turtle), nature (flower, tree, sun, moon, snowflake) and
 * objects (anchor, bell, umbrella, rocket).
 */
export const ART: Record<SymbolId, Art> = {
  cat: { icon: Cat, name: 'Cat', colour: '#c2410c' },
  dog: { icon: Dog, name: 'Dog', colour: '#92400e' },
  bird: { icon: Bird, name: 'Bird', colour: '#0369a1' },
  fish: { icon: Fish, name: 'Fish', colour: '#0e7490' },
  rabbit: { icon: Rabbit, name: 'Rabbit', colour: '#be185d' },
  turtle: { icon: Turtle, name: 'Turtle', colour: '#15803d' },
  flower: { icon: Flower, name: 'Flower', colour: '#c026d3' },
  tree: { icon: TreePine, name: 'Tree', colour: '#166534' },
  sun: { icon: Sun, name: 'Sun', colour: '#b45309' },
  moon: { icon: Moon, name: 'Moon', colour: '#4338ca' },
  snowflake: { icon: Snowflake, name: 'Snow', colour: '#0284c7' },
  anchor: { icon: Anchor, name: 'Anchor', colour: '#1e3a8a' },
  bell: { icon: Bell, name: 'Bell', colour: '#a16207' },
  umbrella: { icon: Umbrella, name: 'Umbrella', colour: '#b91c1c' },
  rocket: { icon: Rocket, name: 'Rocket', colour: '#6d28d9' },
};
