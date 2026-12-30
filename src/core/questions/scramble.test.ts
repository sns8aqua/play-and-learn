import { describe, expect, it } from 'vitest';
import { createRng } from '../rng';
import type { Rng } from '../types';
import { arrangements, letterKey, scrambleWord } from './scramble';

describe('scrambleWord', () => {
  const words = ['cat', 'ball', 'apple', 'kitchen', 'toothbrush', 'egg', 'aab'];

  it('never returns the word and always keeps the same letters', () => {
    for (const word of words) {
      for (let seed = 0; seed < 200; seed++) {
        const s = scrambleWord(word, createRng(seed));
        expect(s, `${word} seed ${seed}`).not.toBe(word);
        expect(letterKey(s)).toBe(letterKey(word));
      }
    }
  });

  it('is deterministic per seed', () => {
    for (const word of words) {
      expect(scrambleWord(word, createRng(42))).toBe(scrambleWord(word, createRng(42)));
    }
    const seq = (seed: number) => {
      const rng = createRng(seed);
      return [1, 2, 3].map(() => scrambleWord('elephant', rng));
    };
    expect(seq(7)).toEqual(seq(7));
  });

  it('never shows another accepted answer', () => {
    for (let seed = 0; seed < 200; seed++) {
      const s = scrambleWord('kitchen', createRng(seed), ['thicken']);
      expect(s).not.toBe('thicken');
      // 3 letters, 6 orders: the two answers are never shown.
      expect(['tea', 'eat']).not.toContain(scrambleWord('tea', createRng(seed), ['eat']));
    }
  });

  it('falls back to a fixed allowed order when the rng keeps returning the word', () => {
    const stuck: Rng = { ...createRng(1), shuffle: <T>(items: readonly T[]) => [...items] };
    expect(scrambleWord('cab', stuck)).toBe('abc');
    expect(scrambleWord('abc', stuck, ['acb'])).toBe('bac');
  });

  it('throws when no other order exists', () => {
    expect(() => scrambleWord('aaa', createRng(1))).toThrow(RangeError);
    expect(() => scrambleWord('ab', createRng(1), ['ba'])).toThrow(RangeError);
  });

  it('counts letter orders', () => {
    expect(arrangements('abc')).toBe(6);
    expect(arrangements('egg')).toBe(3);
    expect(arrangements('aaa')).toBe(1);
  });
});
