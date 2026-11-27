import { describe, expect, it } from 'vitest';
import { newMatch } from './game';
import { matchEquity, takePoint } from './met';
import { MET_DATA } from './met-data';

describe('match equity tables', () => {
  it('matches known Kazaross-XG2 values', () => {
    expect(matchEquity(1, 1)).toBe(0.5);
    expect(matchEquity(1, 2)).toBe(0.67736);
    expect(matchEquity(2, 1)).toBeCloseTo(0.32264, 5);
    expect(matchEquity(3, 3)).toBeCloseTo(0.5, 5);
    expect(matchEquity(2, 3)).toBeCloseTo(0.59947, 5);
    expect(matchEquity(1, 2, true)).toBeCloseTo(1 - 0.48803, 5);
    expect(matchEquity(2, 1, true)).toBeCloseTo(0.48803, 5);
    expect(matchEquity(1, 3, true)).toBeCloseTo(1 - 0.32264, 5);
    expect(matchEquity(0, 3)).toBe(1);
    expect(matchEquity(3, 0)).toBe(0);
  });

  it('differs for Rockwell-Kazaross', () => {
    expect(matchEquity(2, 1, true, 'rockwell-kazaross')).toBeCloseTo(0.487677, 5);
  });

  it('is symmetric', () => {
    for (const id of Object.keys(MET_DATA) as ('kazaross-xg2' | 'rockwell-kazaross')[])
      for (let a = 1; a <= 25; a++) for (let b = 1; b <= 25; b++) expect(matchEquity(a, b, false, id) + matchEquity(b, a, false, id)).toBeCloseTo(1, 3);
  });

  it('gives sensible take points', () => {
    const m = newMatch(5);
    expect(takePoint(m, 1, 1)).toBeGreaterThan(0.2);
    expect(takePoint(m, 1, 1)).toBeLessThan(0.3);
    // Trailing 1-away vs 4-away... leader 4 points up doubling to 2 is a heavy take for the trailer.
    expect(takePoint({ ...m, score: [4, 0] }, 1, 1)).toBeCloseTo(0, 1);
  });
});
