import { describe, expect, it } from 'vitest';
import { initialPosition, Position } from './engine/board';
import type { CubeDecision } from './engine/gnubg';
import { explainCube } from './explainCube';
import { cubeEntry } from './review';
import { doublerAdvice, takerAdvice } from './cubeHint';

function board(mine: Record<number, number>, theirs: Record<number, number> = {}): Position {
  const points = new Array(24).fill(0);
  for (const [q, n] of Object.entries(mine)) points[Number(q) - 1] += n;
  for (const [q, n] of Object.entries(theirs)) points[24 - Number(q)] -= n;
  return { points, bar: [0, 0], off: [0, 0] };
}
const race = board({ 6: 2, 5: 2, 4: 2, 3: 1, 2: 1, 1: 1 }, { 6: 2, 5: 2, 4: 2, 3: 2, 2: 2 });
const d = (proper: CubeDecision['proper'], win: number, nd: number, dt: number, probs?: CubeDecision['probs'], takeLimit = 0.75): CubeDecision => ({ nd, dt, dp: 1, proper, win, takeLimit, plies: 2, probs });

describe('explainCube', () => {
  it('needs the win and gammon chances', () => {
    expect(explainCube(race, d('no double', 0.5, 0.1, 0.1), 0, 'Bot')).toBeNull();
  });

  it('explains a double with the race lead and the take point', () => {
    const e = explainCube(race, d('double, take', 0.72, 0.5, 0.8, [0.72, 0.2, 0, 0.05, 0]), 0, 'Bot')!;
    expect(e.headline).toMatch(/72% to win/);
    expect(e.headline).toMatch(/still above the roughly 25% needed to take/);
    expect(e.headline).toMatch(/pure race/i);
    expect(e.details.join(' ')).toMatch(/Pure race: you lead by/);
    expect(e.details.join(' ')).toMatch(/money play/);
    expect(e.theme).toBe('Race');
  });

  it('explains why not to double yet, with the equities', () => {
    const e = explainCube(initialPosition(), d('no double', 0.52, 0.1, 0.05, [0.52, 0.15, 0.01, 0.15, 0.01]), 0, 'Bot')!;
    expect(e.headline).toMatch(/not enough of a lead/);
    expect(e.headline).toMatch(/Playing on is worth \+0\.10; doubling would be \+0\.05/);
  });

  it('explains a pass from the taker side, using the doubler odds flipped to yours', () => {
    const e = explainCube(race, d('double, pass', 0.82, 0.9, 1.3, [0.82, 0.3, 0.02, 0.01, 0]), 1, 'Bot')!;
    expect(e.headline).toMatch(/only about 18% to win/);
    expect(e.headline).toMatch(/Taking is worth −1\.30 to you; passing costs −1\.00/);
    expect(e.details.join(' ')).toMatch(/You need about 25% wins to take \(you have 18%\)/);
  });

  it('explains a take', () => {
    const e = explainCube(race, d('double, take', 0.7, 0.5, 0.8, [0.7, 0.2, 0, 0.05, 0]), 1, 'Bot')!;
    expect(e.headline).toMatch(/above the roughly 25% you need to take/);
  });

  it('explains playing on when too good', () => {
    const e = explainCube(race, d('too good', 0.9, 1.3, 1.5, [0.9, 0.5, 0.05, 0.01, 0]), 0, 'Bot')!;
    expect(e.headline).toMatch(/55% gammons/);
    expect(e.headline).toMatch(/more than the 1 point/);
  });
});

describe('cube text uses the reasons when available', () => {
  it('review: an early double gets "Too early" plus the facts, and keeps the numbers', () => {
    const e = cubeEntry(initialPosition(), { value: 1, owner: null }, 0, 'double', d('no double', 0.52, 0.1, 0.5, [0.52, 0.15, 0.01, 0.15, 0.01]), 'Bot')!;
    expect(e.why).toMatch(/^Too early to double\./);
    expect(e.more?.length).toBeGreaterThan(2);
    expect(e.theme).toBeTruthy();
  });
  it('review: older analyses without probabilities keep the plain text', () => {
    const e = cubeEntry(initialPosition(), { value: 1, owner: null }, 0, 'double', d('no double', 0.52, 0.1, 0.5), 'Bot')!;
    expect(e.why).toMatch(/too early to double/);
    expect(e.more).toBeUndefined();
  });
  it('live hint: carries the numbers when the position is given', () => {
    const a = doublerAdvice(d('no double', 0.52, 0.1, 0.5, [0.52, 0.15, 0.01, 0.15, 0.01]), 'Bot', initialPosition());
    expect(a.more?.length).toBeGreaterThan(0);
    expect(takerAdvice(d('double, take', 0.7, 0.5, 0.8, [0.7, 0.2, 0, 0.05, 0]), race, 'Bot').more?.length).toBeGreaterThan(0);
    expect(doublerAdvice(d('no double', 0.52, 0.1, 0.5), 'Bot', initialPosition()).more).toBeUndefined();
  });
});
