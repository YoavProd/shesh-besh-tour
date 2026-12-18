import { describe, expect, it } from 'vitest';
import { initialPosition } from '../engine/board';
import type { CubeDecision } from '../engine/gnubg';
import { legalPlays } from '../engine/moves';
import { accuracy, cubeEntry, describe as describeMoves, type LastReview, type MoveEntry, type ReviewEntry } from '../review';
import { dailyResultFrom } from './result';

const move = (loss: number): MoveEntry => {
  const play = legalPlays(initialPosition(), 0, [3, 1])[0];
  return { start: initialPosition(), dice: [3, 1], played: play.moves, best: play.moves, loss, playedText: describeMoves(play.moves), bestText: describeMoves(play.moves), why: '', bestWin: 0.5 };
};
const dec: CubeDecision = { nd: 0.6, dt: 0.8, dp: 1, proper: 'double, take', win: 0.7, takeLimit: 0.75, plies: 2 };
const cube = cubeEntry(initialPosition(), { value: 1, owner: null }, 0, 'no double', dec, 'House')!;

describe('dailyResultFrom', () => {
  it('keeps every rated decision, checker plays and cube decisions, in order', () => {
    const entries: ReviewEntry[] = [move(0), cube, move(0.1)];
    const lr: LastReview = { botId: 'viktor', won: true, entries, at: 1234, seed: 'abcdef012345', points: 2 };
    const r = dailyResultFrom(lr, '2026-12-18', 'viktor');
    expect(r).toEqual({ v: 1, day: '2026-12-18', seed: 'abcdef012345', houseId: 'viktor', won: true, points: 2, accuracy: accuracy(entries), entries, at: 1234 });
    expect(r.entries.map((e) => e.kind ?? 'move')).toEqual(['move', 'cube', 'move']);
  });

  it('scores a loss as negative points and no rated decisions as null accuracy', () => {
    const r = dailyResultFrom({ botId: 'leila', won: false, entries: [], at: 5, seed: 's', points: -4 }, '2026-12-19', 'leila');
    expect(r.points).toBe(-4);
    expect(r.won).toBe(false);
    expect(r.accuracy).toBeNull();
  });

  it('falls back to one point and an empty seed for an older review shape', () => {
    expect(dailyResultFrom({ botId: 'x', won: true, entries: [], at: 1 }, 'd', 'x')).toMatchObject({ points: 1, seed: '' });
    expect(dailyResultFrom({ botId: 'x', won: false, entries: [], at: 1 }, 'd', 'x').points).toBe(-1);
  });
});
