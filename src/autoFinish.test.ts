import { describe, expect, it } from 'vitest';
import { initialPosition, Position } from './engine/board';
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
  it('applies only to a no-contact bear-off with a dead cube', () => {
    expect(autoFinishable(race(), true)).toBe(true);
    expect(autoFinishable(race(), false)).toBe(false);
    expect(autoFinishable(initialPosition(), true)).toBe(false);
  });
  it('takes as many checkers off as the dice allow', () => {
    const p = maxBearOff(race(), 0, [2, 1])!;
    expect(p.result.off[0]).toBe(11);
  });
});
