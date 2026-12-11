import { describe, expect, it } from 'vitest';
import { canMeasure, logLuck, luckWordPct, pct, ROLLS, rollLuck, summarizeLuck } from './luck';
import type { RollEntry } from './dice-stats';

const eq = (d: [number, number]) => d[0] * 0.1 - d[1] * 0.03 + (d[0] === d[1] ? 0.4 : 0);

describe('luck', () => {
  it('covers all 36 rolls with 21 entries', () => {
    expect(ROLLS.length).toBe(21);
    expect(ROLLS.reduce((a, r) => a + r.w, 0)).toBe(36);
  });

  it('averages to zero over every roll that could come', () => {
    let s = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) s += rollLuck(eq, [a, b]);
    expect(s / 36).toBeCloseTo(0, 12);
  });

  it('measures the opening roll against the 30 non-doubles only', () => {
    let s = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a !== b) s += rollLuck(eq, [a, b], true);
    expect(s / 30).toBeCloseTo(0, 12);
    expect(rollLuck(eq, [6, 1], true)).not.toBeCloseTo(rollLuck(eq, [6, 1]), 6);
  });

  it('treats 3-5 and 5-3 the same', () => {
    expect(rollLuck(eq, [3, 5])).toBe(rollLuck(eq, [5, 3]));
  });

  it('is zero when every roll is worth the same (e.g. no roll can move)', () => {
    expect(rollLuck(() => -0.4, [6, 6])).toBeCloseTo(0, 12);
  });

  it('sums per side, scaled by the cube, and nets yours minus the bot', () => {
    const log: RollEntry[] = [
      { by: 0, d: [6, 6], pid: 'a', cv: 1 },
      { by: 1, d: [2, 1], pid: 'b', cv: 1 },
      { by: 0, d: [5, 5], pid: 'c', cv: 2 },
    ];
    const s = summarizeLuck(log, [0.7, -0.2, 0.1])!;
    expect(s.sides[0].total).toBeCloseTo(0.9);
    expect(s.sides[1].total).toBeCloseTo(-0.2);
    expect(s.net).toBeCloseTo(1.1);
    expect(s.sides[0].jokers).toBe(1);
  });

  it('gives no summary for old logs or a mismatched result', () => {
    const old: RollEntry[] = [{ by: 0, d: [3, 1] }];
    expect(canMeasure(old)).toBe(false);
    expect(summarizeLuck(old, undefined)).toBeNull();
    expect(summarizeLuck(old, [])).toBeNull();
    expect(summarizeLuck(old, [NaN])).toBeNull();
  });

  it('runs the whole log through the position evaluator', () => {
    const log: RollEntry[] = [
      { by: 0, d: [3, 1], pid: 'x', open: true },
      { by: 1, d: [6, 6], pid: 'y' },
    ];
    const seen: string[] = [];
    const out = logLuck(log, (pid) => (seen.push(pid), eq));
    expect(seen).toEqual(['x', 'y']);
    expect(out[0]).toBeCloseTo(rollLuck(eq, [3, 1], true));
    expect(out[1]).toBeCloseTo(rollLuck(eq, [6, 6]));
  });
});

describe('luck as winning chances', () => {
  it('sums win-chance luck per side in percentage points, not scaled by the cube', () => {
    const log = [
      { by: 0, d: [3, 1], pid: 'a', cv: 2 },
      { by: 1, d: [6, 6], pid: 'b' },
      { by: 0, d: [2, 1], pid: 'c' },
    ] as any;
    const s = summarizeLuck(log, [0.1, 0.2, -0.05], [0.08, 0.05, -0.02])!;
    expect(s.sides[0].winPct).toBeCloseTo(6);
    expect(s.sides[1].winPct).toBeCloseTo(5);
    expect(s.netPct).toBeCloseTo(1);
  });
  it('leaves winPct out when win luck is missing', () => {
    const s = summarizeLuck([{ by: 0, d: [3, 1], pid: 'a' }] as any, [0.1])!;
    expect(s.netPct).toBeUndefined();
  });
  it('words and formats percentages', () => {
    expect(pct(12.4)).toBe('+12%');
    expect(pct(-8.6)).toBe('−9%');
    expect(pct(0.2)).toBe('0%');
    expect(luckWordPct(11)).toBe('lucky');
    expect(luckWordPct(-11)).toBe('unlucky');
    expect(luckWordPct(10)).toBe('even');
  });
});
