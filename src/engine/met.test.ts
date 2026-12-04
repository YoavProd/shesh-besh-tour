import { describe, expect, it } from 'vitest';
import { newMatch } from './game';
import { matchEquity, takePoint } from './met';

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

  it('gives sensible take points', () => {
    const m = newMatch(5);
    expect(takePoint(m, 1, 1)).toBeGreaterThan(0.2);
    expect(takePoint(m, 1, 1)).toBeLessThan(0.3);
    // Leader 1-away: dropping is nearly lost, so the take point is tiny.
    expect(takePoint({ ...m, score: [4, 0] }, 1, 1)).toBeLessThan(0.1);
  });
});
