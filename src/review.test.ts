import { describe, expect, it } from 'vitest';
import { initialPosition } from './engine/board';
import type { CubeDecision } from './engine/gnubg';
import { legalPlays } from './engine/moves';
import { assembleAlts, atLeast, countAtLeast, cubeEntry, errorRates, findMistake, notate, prBand } from './review';

const dec = (nd: number, dt: number, win = 0.7): CubeDecision => ({
  nd,
  dt,
  dp: 1,
  proper: dt >= nd && 1 >= nd ? (dt >= 1 ? 'double, pass' : 'double, take') : nd > 1 && dt > 1 ? 'too good' : 'no double',
  win,
  takeLimit: 0.75,
  plies: 2,
});
const rate = (a: 'double' | 'no double' | 'take' | 'pass', d: CubeDecision) => cubeEntry(initialPosition(), { value: 1, owner: null }, 0, a, d, 'Bot');

describe('cube review', () => {
  it('flags a missed double with the equity given up', () => {
    const e = rate('no double', dec(0.6, 0.8))!;
    expect(e.label).toBe('Missed double');
    expect(e.loss).toBeCloseTo(0.2);
  });
  it('flags a wrong double and too-good doubles', () => {
    expect(rate('double', dec(0.5, 0.3))!.label).toBe('Wrong double');
    const tg = rate('double', dec(1.3, 1.5))!;
    expect(tg.label).toBe('Wrong double');
    expect(tg.loss).toBeCloseTo(0.3);
    expect(rate('no double', dec(1.3, 1.5))).toBeNull(); // right, and not close: not recorded
  });
  it('flags wrong takes and passes', () => {
    expect(rate('take', dec(0.8, 1.2))!.label).toBe('Wrong take');
    expect(rate('pass', dec(0.6, 0.8))!.label).toBe('Wrong pass');
    expect(rate('take', dec(0.5, 0.8))!.label).toBeNull();
    expect(rate('pass', dec(0.9, 1.2))!.label).toBeNull();
  });
  it('skips a no-double that was not close, keeps a close one', () => {
    expect(rate('no double', dec(0.5, 0.1))).toBeNull();
    expect(rate('no double', dec(0.2, 0.15))!.label).toBeNull();
  });
});

const m = (from: number, to: number, hit = false) => ({ from, to, die: Math.abs(from - to), hit });

describe('notate', () => {
  it('formats bar, off, hits and doubles', () => {
    expect(notate([m(13, 7), m(8, 7)])).toBe('13/7 8/7');
    expect(notate([m(25, 22, true), m(6, 0)])).toBe('bar/22* 6/off');
    expect(notate([m(8, 5), m(8, 5)])).toBe('8/5(2)');
    expect(notate([])).toBe('pass');
  });
});

describe('assembleAlts', () => {
  it('fills from the 0-ply order with re-searched plays, appends the played play, and sorts best first', () => {
    // Without loaded nets rankPlays can't run, so build stubs from legal plays.
    const plays = legalPlays(initialPosition(), 0, [3, 1]);
    const r = (i: number, equity: number) => ({ play: plays[i], equity, win: 0.5, winGammon: 0.1, loseGammon: 0.1, winBackgammon: 0, loseBackgammon: 0 });
    const top2 = [r(0, 0.2), r(1, 0.1)];
    const top0 = plays.slice(0, 10).map((_, i) => r(i, 0));
    const deepen = (x: ReturnType<typeof r>) => ({ ...x, equity: x.play === plays[3] ? 0.15 : -0.1 });
    const out = assembleAlts(top2, top0, r(9, -0.3), deepen, 4);
    expect(out.map((a) => a.equity)).toEqual([0.2, 0.15, 0.1, -0.1, -0.3]);
    expect(assembleAlts(top2, top0, r(1, 0.1), deepen, 4)).toHaveLength(4);
  });
});

describe('errorRates', () => {
  const mv = (loss: number, n?: number) => ({ loss, alts: n ? Array(n).fill({}) : undefined }) as never;
  const cb = (loss: number) => ({ kind: 'cube', loss }) as never;
  it('uses 500 × mean loss, skipping forced plays', () => {
    const r = errorRates([mv(0.02, 3), mv(0, 1), mv(0.01), cb(0.04)]);
    expect(r.checker).toBeCloseTo(7.5);
    expect(r.cube).toBeCloseTo(20);
    expect(r.pr).toBeCloseTo((500 * 0.07) / 3);
    expect(errorRates([]).pr).toBeNull();
    expect(prBand(7.4)).toBe('Expert');
  });
});

describe('findMistake (AE-9)', () => {
  const at = (...losses: number[]) => losses.map((loss) => ({ loss }));
  // tones: best, doubtful, good, blunder, error, best
  const xs = at(0, 0.05, 0.01, 0.2, 0.1, 0);
  it('steps forward and back to the next mistake at or above the size', () => {
    expect(findMistake(xs, 0, 1, 'doubtful')).toBe(1);
    expect(findMistake(xs, 1, 1, 'doubtful')).toBe(3);
    expect(findMistake(xs, 0, 1, 'error')).toBe(3);
    expect(findMistake(xs, 3, 1, 'error')).toBe(4);
    expect(findMistake(xs, 3, 1, 'blunder')).toBeNull();
    expect(findMistake(xs, 5, -1, 'blunder')).toBe(3);
    expect(findMistake(xs, 3, -1, 'doubtful')).toBe(1);
    expect(findMistake(xs, 1, -1, 'doubtful')).toBeNull();
  });
  it('counts mistakes at or above a size', () => {
    expect(countAtLeast(xs, 'doubtful')).toBe(3);
    expect(countAtLeast(xs, 'error')).toBe(2);
    expect(countAtLeast(xs, 'blunder')).toBe(1);
    expect(atLeast(0.08, 'error')).toBe(true);
    expect(atLeast(0.079, 'error')).toBe(false);
  });
});
