import { describe, expect, it } from 'vitest';
import { diceStats, rollKey, ROLL_KEYS } from './dice-stats';

const L = (by: 0 | 1, a: number, b: number) => ({ by, d: [a, b] as [number, number] });

describe('diceStats', () => {
  it('diceStats_empty log', () => {
    const s = diceStats([]);
    for (const side of [s[0], s[1]]) {
      expect(side.rolls).toBe(0);
      expect(side.doubles).toBe(0);
      expect(side.expectedDoubles).toBe(0);
      expect(side.avgPips).toBe(0);
      expect(side.histogram).toHaveLength(21);
      expect(side.histogram.every((h) => h.count === 0)).toBe(true);
    }
  });

  it('diceStats_doubles count and expected', () => {
    const s = diceStats([L(0, 3, 3), L(0, 1, 2), L(0, 6, 6), L(0, 4, 5), L(0, 2, 1), L(0, 5, 4), L(1, 2, 2)]);
    expect(s[0].rolls).toBe(6);
    expect(s[0].doubles).toBe(2);
    expect(s[0].expectedDoubles).toBeCloseTo(1);
    expect(s[1].rolls).toBe(1);
    expect(s[1].doubles).toBe(1);
  });

  it('diceStats_average pips: doubles count four times', () => {
    expect(diceStats([L(0, 3, 3)])[0].avgPips).toBe(12);
    expect(diceStats([L(0, 1, 2), L(0, 6, 5)])[0].avgPips).toBe((3 + 11) / 2);
  });

  it('diceStats_histogram bucketing ignores die order', () => {
    const h = diceStats([L(0, 6, 1), L(0, 1, 6), L(0, 2, 2)])[0].histogram;
    expect(h.find((x) => x.key === '61')).toEqual({ key: '61', a: 6, b: 1, count: 2 });
    expect(h.find((x) => x.key === '22')!.count).toBe(1);
    expect(h.reduce((n, x) => n + x.count, 0)).toBe(3);
    expect(ROLL_KEYS).toHaveLength(21);
    expect(rollKey(1, 6)).toBe('61');
  });
});
