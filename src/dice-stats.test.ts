import { describe, expect, it } from 'vitest';
import { diceStats } from './dice-stats';

const L = (by: 0 | 1, a: number, b: number) => ({ by, d: [a, b] as [number, number] });

describe('diceStats', () => {
  it('diceStats_empty log', () => {
    const s = diceStats([]);
    for (const side of [s[0], s[1]]) {
      expect(side.rolls).toBe(0);
      expect(side.doubles).toBe(0);
      expect(side.expectedDoubles).toBe(0);
      expect(side.avgPips).toBe(0);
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

  it('diceStats_sums: counts per sum 2..12 with expected = rolls * ways / 36', () => {
    const s = diceStats([L(0, 3, 4), L(0, 6, 1), L(0, 3, 3), L(0, 1, 1), L(1, 6, 6)]);
    expect(s[0].sums.map((x) => x.sum)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const by = (n: number) => s[0].sums.find((x) => x.sum === n)!;
    expect(by(7).count).toBe(2); // 3-4 and 6-1
    expect(by(6).count).toBe(1);
    expect(by(2).count).toBe(1);
    expect(by(7).expected).toBeCloseTo((4 * 6) / 36); // 4 rolls, 6 ways
    expect(by(2).expected).toBeCloseTo(4 / 36);
    expect(s[0].sums.reduce((n, x) => n + x.count, 0)).toBe(4);
    expect(s[0].sums.reduce((n, x) => n + x.expected, 0)).toBeCloseTo(4);
    expect(s[1].sums.find((x) => x.sum === 12)!.count).toBe(1);
  });

  it('diceStats_matrix: ordered 6x6 (first die = row, second = column), expected rolls/36 per cell', () => {
    const m = diceStats([L(0, 6, 1), L(0, 1, 6), L(0, 6, 1), L(0, 2, 2)])[0].matrix;
    expect(m.cells).toHaveLength(6);
    expect(m.cells.every((r) => r.length === 6)).toBe(true);
    expect(m.cells[5][0]).toBe(2); // 6 then 1
    expect(m.cells[0][5]).toBe(1); // 1 then 6
    expect(m.cells[1][1]).toBe(1);
    expect(m.expected).toBeCloseTo(4 / 36);
    expect(m.cells.flat().reduce((n, x) => n + x, 0)).toBe(4);
  });

  it('diceStats_empty matrix and sums are all zero', () => {
    const e = diceStats([])[0];
    expect(e.matrix.cells.flat().every((x) => x === 0)).toBe(true);
    expect(e.matrix.expected).toBe(0);
    expect(e.sums.every((x) => x.count === 0 && x.expected === 0)).toBe(true);
  });
});
