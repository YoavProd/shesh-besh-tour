import { describe, expect, it } from 'vitest';
import type { CubeDecision } from './engine/gnubg';
import { doublerAdvice, takerAdvice } from './cubeHint';

const d = (nd: number, dt: number, proper: CubeDecision['proper'], win = 0.7): CubeDecision => ({ nd, dt, dp: 1, proper, win, takeLimit: 0.75, plies: 2 });

describe('doublerAdvice', () => {
  it('marks the proper action', () => {
    const a = doublerAdvice(d(0.4, 0.7, 'double, take'), 'Rosa');
    expect(a.title).toBe('Double');
    expect(a.rows.filter((r) => r[2]).map((r) => r[0])).toEqual(['Double, take']);
    expect(doublerAdvice(d(0.2, 0.1, 'no double', 0.5), 'Rosa').title).toBe("Don't double yet");
    expect(doublerAdvice(d(1.3, 1.5, 'too good', 0.9), 'Rosa').rows[0][2]).toBe(true);
  });
});

describe('takerAdvice', () => {
  it('passes when the doubler is better off after a take than a pass', () => {
    const a = takerAdvice(d(0.8, 1.2, 'double, pass', 0.85));
    expect(a.title).toBe('Pass');
    expect(a.rows).toEqual([['Take', -1.2, false], ['Pass', -1, true]]);
  });
  it('takes when the doubler gives up equity by doubling', () => {
    const a = takerAdvice(d(0.5, 0.8, 'double, take', 0.7));
    expect(a.title).toBe('Take');
    expect(a.rows[0]).toEqual(['Take', -0.8, true]);
  });
});
