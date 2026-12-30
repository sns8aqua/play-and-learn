import { GAME_CATEGORIES } from '@/core/types';
import { GAMES } from './registry';

describe('game registry', () => {
  it('has unique ids', () => {
    const ids = GAMES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses valid categories and player ranges', () => {
    for (const g of GAMES) {
      expect(GAME_CATEGORIES).toContain(g.category);
      expect(g.minPlayers).toBeGreaterThanOrEqual(1);
      expect(g.maxPlayers).toBeGreaterThanOrEqual(g.minPlayers);
      expect(g.maxPlayers).toBeLessThanOrEqual(4);
    }
  });

  it('planned games have no load; playable games have one', () => {
    for (const g of GAMES) {
      if (g.status === 'planned') expect(g.load).toBeUndefined();
      else expect(g.load).toBeTypeOf('function');
    }
  });

  it('covers every category', () => {
    for (const c of GAME_CATEGORIES) expect(GAMES.some((g) => g.category === c)).toBe(true);
  });
});
