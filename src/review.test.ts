import { describe, expect, it } from 'vitest';
import { initialPosition } from './engine/board';
import { legalPlays } from './engine/moves';
import { assembleAlts, notate } from './review';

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
  it('lists 2-ply first, fills with 0-ply, and appends the played play when missing', () => {
    // Without loaded nets rankPlays can't run, so build stubs from legal plays.
    const plays = legalPlays(initialPosition(), 0, [3, 1]);
    const r = (i: number, equity: number) => ({ play: plays[i], equity, win: 0.5, winGammon: 0.1, loseGammon: 0.1, winBackgammon: 0, loseBackgammon: 0 });
    const top2 = [r(0, 0.2), r(1, 0.1)];
    const top0 = plays.slice(0, 10).map((_, i) => r(i, 0));
    const out = assembleAlts(top2, top0, r(9, -0.3), 4);
    expect(out.map((a) => a.plies)).toEqual([2, 2, 0, 0, 2]);
    expect(out[4].equity).toBe(-0.3);
    expect(assembleAlts(top2, top0, r(1, 0.1), 4)).toHaveLength(4);
  });
});
