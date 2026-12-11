import { describe, expect, it } from 'vitest';
import { tileClass } from './tiles';

describe('tileClass', () => {
  it('gives the same tile for the same key', () => {
    expect(tileClass('g-goa')).toBe(tileClass('g-goa'));
  });

  it('always returns one of the four tiles', () => {
    const keys = ['a', 'b', 'group-1', 'user-42', '', 'ऊ', '00000000-0000-0000-0000-000000000000'];
    for (const key of keys) expect(tileClass(key)).toMatch(/^tile-[1-4]$/);
  });

  it('handles missing keys', () => {
    expect(tileClass(null)).toBe(tileClass(''));
    expect(tileClass(undefined)).toBe('tile-1');
  });

  it('spreads different keys across tiles', () => {
    const tiles = new Set(Array.from({ length: 40 }, (_, i) => tileClass(`user-${i}`)));
    expect(tiles.size).toBe(4);
  });
});
