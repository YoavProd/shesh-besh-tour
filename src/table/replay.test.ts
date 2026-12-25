import { describe, expect, it } from 'vitest';
import { applyStep, initialPosition, type Move, type Position } from '../engine/board';
import { legalPlays } from '../engine/moves';
import { replayStart } from './replay';
import type { Split, SplitSide } from './types';

const side = (playerId: string, played: Move[], action?: SplitSide['action']): SplitSide => ({
  playerId,
  name: playerId,
  played,
  playedText: '',
  action,
  loss: 0,
  tone: 'best',
  win: null,
});
const split = (kind: Split['kind'], start: Position, a: SplitSide, b: SplitSide, dice?: [number, number]): Split => ({
  kind,
  turn: 1,
  start,
  dice,
  a,
  b,
  bestText: '',
  winner: 'even',
  why: '',
});

describe('replayStart', () => {
  const start = initialPosition();
  const plays = legalPlays(start, 0, [3, 1]);
  const [p1, p2] = [plays[0].moves, plays[1].moves];
  const s = split('move', start, side('me', p1), side('dana', p2), [3, 1]);

  it("plays the chosen side's checker play from the split, then hands the House the dice", () => {
    for (const [pick, moves] of [['a', p1], ['b', p2]] as const) {
      let want = start;
      for (const m of moves) want = applyStep(want, 0, m.from, m.die).pos;
      const r = replayStart(s, pick);
      expect(r.pos).toEqual(want);
      expect(r.toAct).toBe(1);
      expect(r.cube).toEqual({ value: 1, owner: null });
    }
    expect(replayStart(s, 'a').pos).not.toEqual(replayStart(s, 'b').pos);
  });

  it('does not change the split position', () => {
    const before = JSON.stringify(start);
    replayStart(s, 'a');
    expect(JSON.stringify(start)).toBe(before);
  });

  it('your own cube decision: you are still on roll, with the cube as that side left it', () => {
    const c = split('cube', start, side('me', [], 'double'), side('dana', [], 'no double'));
    expect(replayStart(c, 'a')).toEqual({ pos: start, toAct: 0, cube: { value: 2, owner: 1 } });
    expect(replayStart(c, 'b')).toEqual({ pos: start, toAct: 0, cube: { value: 1, owner: null } });
  });

  it("answering the House's double: the House rolls next", () => {
    const c = split('cube', start, side('me', [], 'take'), side('dana', [], 'pass'));
    expect(replayStart(c, 'a')).toEqual({ pos: start, toAct: 1, cube: { value: 2, owner: 0 } });
    expect(replayStart(c, 'b')).toEqual({ pos: start, toAct: 1, cube: { value: 1, owner: null } });
  });
});
