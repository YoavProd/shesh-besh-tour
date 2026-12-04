import { describe, expect, it } from 'vitest';
import { initialPosition, Position } from './engine/board';
import { legalPlays } from './engine/moves';
import { explain, features, playResult, pointName } from './explain';
import { notate } from './review';

const play = (start: Position, dice: [number, number], text: string) => {
  const key = (t: string) => t.split(' ').sort().join(' ');
  const p = legalPlays(start, 0, dice).find((pl) => key(notate(pl.moves)) === key(text));
  if (!p) throw new Error(`no play ${text}`);
  return { moves: p.moves, result: p.result };
};

/** Empty board helper: your checkers in your pips, the opponent's in theirs. */
function board(mine: Record<number, number>, theirs: Record<number, number> = {}, bar: [number, number] = [0, 0]): Position {
  const points = new Array(24).fill(0);
  for (const [q, n] of Object.entries(mine)) points[Number(q) - 1] += n;
  for (const [q, n] of Object.entries(theirs)) points[24 - Number(q)] -= n;
  return { points, bar, off: [0, 0] };
}

describe('features', () => {
  it('counts the rolls that hit a costly blot', () => {
    // A blot on your 8-point with their checker five pips behind it: shots are 5s, plus 4-1 and 3-2.
    const pos = board({ 8: 1, 6: 2, 13: 2 }, { 22: 1, 24: 1 });
    const f = features(pos);
    expect(f.blots.has(8)).toBe(true);
    expect(f.hitRolls).toBeGreaterThanOrEqual(11);
    expect(f.hitRolls).toBeLessThanOrEqual(36);
  });
  it('ignores a lone back checker deep in their board (it loses 1 pip when hit)', () => {
    expect(features(initialPosition()).hitRolls).toBe(0);
    expect(features(board({ 24: 1, 6: 2 }, { 1: 5 })).blots.size).toBe(0);
  });
  it('finds a race when the sides have passed each other', () => {
    expect(features(board({ 3: 2, 2: 2 }, { 3: 2, 4: 2 })).contact).toBe(false);
    expect(features(initialPosition()).contact).toBe(true);
  });
  it('reports points, prime and anchors', () => {
    const f = features(initialPosition());
    expect(f.made).toEqual([6, 8, 13, 24]);
    expect(f.anchors).toEqual([24]);
    expect(f.prime).toBe(1);
  });
});

describe('explain', () => {
  const start = initialPosition();

  it('says a safe point-making play is safer and makes the point, with numbers', () => {
    // 3-1: make the 5-point beats splitting and slotting.
    const best = play(start, [3, 1], '8/5 6/5');
    const other = play(start, [3, 1], '24/23 13/10');
    const e = explain(start, { ...best, equity: 0.2, probs: [0.55, 0.17, 0.01, 0.12, 0.01] }, { ...other, equity: -0.04, probs: [0.5, 0.14, 0.01, 0.14, 0.01] }, 'Bot', 'your move');
    expect(e.headline).toMatch(/5-point/);
    expect(e.details.join(' ')).toMatch(/Win chance: 55\.0% vs 50\.0%/);
    expect(e.details.join(' ')).toMatch(/Equity: 0\.240 better/);
    expect(e.theme).toBe('Opening');
  });

  it('names the hit-risk difference between two plays', () => {
    // Their checkers sit behind your blot on the 11-point; the best play covers it.
    const pos = board({ 13: 3, 6: 3, 8: 2, 11: 1, 24: 2 }, { 22: 2, 20: 2 });
    const safe = play(pos, [2, 1], '13/11 24/23').moves;
    const e = explain(pos, { moves: safe, equity: 0.3 }, { moves: [{ from: 6, to: 4, die: 2, hit: false }, { from: 6, to: 5, die: 1, hit: false }], equity: 0.1 }, 'Bot', 'your move');
    expect(e.details.join(' ')).toMatch(/Chance of being hit/);
  });

  it('shows every figure as a percent of 36 rolls', () => {
    const pos = board({ 8: 1, 6: 2, 13: 2, 24: 2 }, { 22: 1, 20: 1 });
    const stay = { moves: [] as never[], result: pos, equity: 0 };
    const away = { moves: [] as never[], result: board({ 7: 1, 6: 2, 13: 2, 24: 2 }, { 22: 1, 20: 1 }), equity: 0.05 };
    const e = explain(pos, away, stay, 'Bot', 'staying put');
    expect(e.details.find((d) => d.startsWith('Chance of being hit'))).toMatch(/\d+% \(\d+ of 36 rolls\)/);
  });

  it('admits a close call instead of inventing a reason', () => {
    const a = play(start, [6, 2], '24/18 13/11');
    const b = play(start, [6, 2], '24/18 18/16');
    const e = explain(start, { ...a, equity: 0.001 }, { ...b, equity: 0 }, 'Bot', 'the runner-up');
    expect(e.headline).toMatch(/close call|Too close/i);
  });

  it('never claims a reason when the best play only wins a little and nothing structural differs', () => {
    const pos = board({ 3: 2, 2: 2 }, { 3: 2, 4: 2 });
    const e = explain(pos, { moves: [], result: pos, equity: 0.04, probs: [0.6, 0, 0, 0, 0] }, { moves: [], result: pos, equity: 0, probs: [0.59, 0, 0, 0, 0] }, 'Bot', 'the runner-up');
    expect(e.theme).toBe('Race');
    expect(e.headline).not.toMatch(/anchor|wall|builder/);
  });

  it('without a comparison, describes the play on its own', () => {
    const best = play(start, [3, 1], '8/5 6/5');
    const e = explain(start, best, null, 'Bot');
    expect(e.headline).toMatch(/5-point/);
  });
});

describe('explain: new reasons', () => {
  it('does not count points deep in their home board as a prime', () => {
    expect(features(board({ 22: 2, 23: 2, 24: 2, 6: 2 }, { 1: 5 }), 0, false).prime).toBe(1);
    expect(features(board({ 4: 2, 5: 2, 6: 2, 7: 2, 8: 2 }), 0, false).prime).toBe(5);
  });

  it('counts the rolls on which the opponent fails to enter', () => {
    const f = features(board({ 4: 2, 5: 2, 6: 2, 13: 2 }, { 10: 2 }, [0, 1]), 0, false);
    expect(f.dance).toBe(9);
    expect(features(initialPosition(), 0, false).dance).toBe(0);
  });

  it('reports attackable back blots separately from costly shots', () => {
    const f = features(board({ 24: 1, 23: 1, 6: 2 }, { 10: 2, 12: 2 }));
    expect(f.hitRolls).toBe(0);
    expect(f.backBlots.size).toBe(2);
    expect(f.backHit).toBeGreaterThan(0);
  });

  it('finds gaps in a home board', () => {
    expect(features(board({ 6: 2, 4: 2 }), 0, false).gaps).toBe(4);
    expect(features(board({ 6: 2, 5: 2, 4: 2, 3: 2, 2: 2, 1: 2 }), 0, false).gaps).toBe(0);
  });

  it('explains a declined hit by the return shots it would leave', () => {
    const safe = board({ 13: 3, 6: 3, 8: 2, 24: 2 }, { 20: 2, 22: 1 });
    const hit = board({ 13: 3, 6: 3, 8: 2, 24: 2, 11: 1 }, { 20: 2, 22: 1 }, [0, 1]);
    const e = explain(safe, { moves: [], result: safe, equity: 0.2 }, { moves: [], result: hit, equity: 0.1 }, 'Bot', 'the hit');
    expect(e.headline).toMatch(/skips the hit/);
    expect(e.details.join(' ')).toMatch(/Not hitting is right/);
  });

  it('credits a play that closes more of the board against a checker on the bar', () => {
    const start = board({ 6: 2, 5: 2, 13: 2, 8: 2, 7: 1, 4: 1 }, { 10: 2 }, [0, 1]);
    const more = board({ 6: 2, 5: 2, 4: 2, 13: 2, 8: 2 }, { 10: 2 }, [0, 1]);
    const less = board({ 6: 2, 5: 2, 13: 2, 8: 2, 7: 1, 4: 1 }, { 10: 2 }, [0, 1]);
    const e = explain(start, { moves: [], result: more, equity: 0.3 }, { moves: [], result: less, equity: 0.1 }, 'Bot', 'your move');
    expect(e.details.join(' ')).toMatch(/fails to enter from the bar on 9 of 36 rolls \(25%\) instead of 4/);
  });

  it('credits bearing off more checkers, and skips gammon talk when gammons do not count', () => {
    const a = { ...board({ 3: 1, 2: 2 }), off: [12, 0] as [number, number] };
    const b = { ...board({ 3: 1, 2: 3 }), off: [11, 0] as [number, number] };
    const e = explain(a, { moves: [], result: a, equity: 0.1 }, { moves: [], result: b, equity: 0 }, 'Bot', 'the runner-up');
    expect(e.headline).toMatch(/bears off 1 more checker/);
    const g = explain(a, { moves: [], result: a, equity: 0.1, probs: [0.6, 0.3, 0, 0, 0] }, { moves: [], result: a, equity: 0.09, probs: [0.6, 0.1, 0, 0, 0] }, 'Bot', 'x', 0, { gammons: false });
    expect(g.details.join(' ')).not.toMatch(/Gammons won/);
  });

  it('calls the whole early game an opening, not just the first roll', () => {
    const after = playResult(initialPosition(), play(initialPosition(), [3, 1], '8/5 6/5').moves);
    expect(explain(after, { moves: [], result: after, equity: 0 }, null, 'Bot').theme).toBe('Opening');
  });
});

describe('helpers', () => {
  it('names points like players do', () => {
    expect(pointName(5)).toMatch(/golden/);
    expect(pointName(7)).toMatch(/bar/);
    expect(pointName(20)).toMatch(/their 5-point/);
  });
  it('replays moves from the start position', () => {
    const best = play(initialPosition(), [3, 1], '8/5 6/5');
    expect(playResult(initialPosition(), best.moves).points).toEqual(best.result.points);
  });
});
