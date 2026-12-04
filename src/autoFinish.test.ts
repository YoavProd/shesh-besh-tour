import { describe, expect, it } from 'vitest';
import { closedOut, initialPosition, Position } from './engine/board';
import { autoFinishable, maxBearOff } from './autoFinish';

const race = (): Position => {
  const s = initialPosition();
  s.points.fill(0);
  s.bar = [0, 0];
  s.off = [9, 9];
  s.points[0] = 3; // player 0: three on its ace point
  s.points[1] = 2; // and two on the deuce
  s.points[23] = -3;
  s.points[22] = -2;
  return s;
};

describe('auto-finish', () => {
  it('applies only to a no-contact bear-off, whatever the cube or game mode', () => {
    expect(autoFinishable(race())).toBe(true);
    expect(autoFinishable(initialPosition())).toBe(false);
  });
  it('takes as many checkers off as the dice allow', () => {
    const p = maxBearOff(race(), 0, [2, 1])!;
    expect(p.result.off[0]).toBe(11);
  });
  it('skips the roll when on the bar against a closed board', () => {
    const s = initialPosition();
    s.points.fill(0);
    s.bar = [1, 0];
    for (let i = 18; i < 24; i++) s.points[i] = -2; // opponent holds all six entry points
    expect(closedOut(s, 0)).toBe(true);
    s.points[20] = -1; // an open blot lets you in
    expect(closedOut(s, 0)).toBe(false);
    s.points[20] = -2;
    s.bar = [0, 0];
    expect(closedOut(s, 0)).toBe(false);
  });
});
