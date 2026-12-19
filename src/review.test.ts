import { describe, expect, it } from 'vitest';
import { initialPosition } from './engine/board';
import type { CubeDecision } from './engine/gnubg';
import { legalPlays } from './engine/moves';
import { assembleAlts, cubeEntry, errorRates, notate, prBand } from './review';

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

import { chancesCost } from './review';

describe('chancesCost', () => {
  it('reads equity loss as winning chances', () => {
    expect(chancesCost(0)).toBe('–');
    expect(chancesCost(0.005)).toBe('<1%');
    expect(chancesCost(0.123)).toBe('−6%');
  });
});

import { costParts, costSplit } from './review';

describe('costSplit', () => {
  it('splits the cost into fewer wins and gammons & cube', () => {
    expect(costParts(0.08, 0.59, 0.56)).toEqual({ total: 4, wins: 3, rest: 1 });
    expect(costSplit(0.08, 0.59, 0.56)).toBe('3% fewer wins + 1% gammons & cube');
  });
  it('says when the wins are the same and only gammons differ', () => {
    expect(costSplit(0.04, 0.59, 0.59)).toBe('same wins + 2% gammons & cube');
  });
  it('drops the second part when it rounds to nothing', () => {
    expect(costSplit(0.06, 0.6, 0.57)).toBe('3% fewer wins');
  });
  it('says when a play wins more often but loses on gammons', () => {
    expect(costSplit(0.04, 0.55, 0.57)).toBe('2% more wins + 4% gammons & cube');
  });
  it('says when gammons win some of it back', () => {
    expect(costSplit(0.04, 0.6, 0.57)).toBe('3% fewer wins, 1% back in gammons & cube');
  });
  it('is empty when nothing is lost', () => {
    expect(costSplit(0.004, 0.6, 0.6)).toBe('');
  });
});
