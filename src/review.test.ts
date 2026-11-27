import { describe, expect, it } from 'vitest';
import { initialPosition } from './engine/board';
import type { CubeDecision } from './engine/gnubg';
import { cubeEntry } from './review';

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
