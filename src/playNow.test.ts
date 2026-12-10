import { describe, expect, it } from 'vitest';
import { playNowLevel } from './playNow';

describe('playNowLevel', () => {
  it('starts new players at Rookie', () => {
    expect(playNowLevel(undefined)).toBe(1);
  });
  it('reuses the last trained level', () => {
    expect(playNowLevel(3)).toBe(3);
    expect(playNowLevel(4)).toBe(4);
  });
  it('falls back to 1 for junk', () => {
    expect(playNowLevel(0)).toBe(1);
    expect(playNowLevel(9)).toBe(1);
    expect(playNowLevel('2')).toBe(1);
    expect(playNowLevel(null)).toBe(1);
  });
});
