import { describe, expect, it } from 'vitest';
import { initialPosition, Position } from './engine/board';
import { activeFilters, applyFilters, DEFAULT_FILTERS, hasContact, logGame, phaseOf, removeGame } from './blunderLog';
import type { CubeEntry, LastReview, MoveEntry } from './review';

const move = (loss: number, dice: [number, number] = [3, 1], start: Position = initialPosition()): MoveEntry => ({
  start,
  dice,
  played: [],
  best: [],
  loss,
  playedText: '',
  bestText: '',
  why: '',
  bestWin: 0.5,
  alts: [],
});
const cube = (loss: number): CubeEntry => ({
  kind: 'cube',
  start: initialPosition(),
  cube: { value: 1, owner: null },
  doubler: 0,
  action: 'no double',
  d: { nd: 0, dt: 0, dp: 1, proper: 'double, take', win: 0.6, takeLimit: 0.75, plies: 2 },
  loss,
  label: 'Missed double',
  why: '',
});
const review = (at: number, entries: LastReview['entries'], botId = 'b1'): LastReview => ({ botId, won: false, entries, at });
const race = (): Position => {
  const p = initialPosition();
  p.points = new Array(24).fill(0);
  p.points[2] = 3; // player 0 on its own 3 point
  p.points[20] = -3; // player 1 on its 3 point: they've passed each other
  return p;
};

describe('logGame', () => {
  it('keeps doubtful and worse, drops smaller losses, and strips alternatives', () => {
    const log = logGame([], review(1, [move(0.01), move(0.039, [6, 5]), move(0.04, [6, 4]), move(0.2, [2, 1])]), 2);
    expect(log.map((l) => l.entry.loss)).toEqual([0.04, 0.2]);
    expect(log[0].id).toBe('1:2');
    expect('alts' in log[0].entry && log[0].entry.alts).toBeFalsy();
    expect(log[0].level).toBe(2);
  });
  it('is idempotent for the same game', () => {
    const r = review(1, [move(0.2), cube(0.3)]);
    const once = logGame([], r, 1);
    expect(logGame(once, r, 1)).toEqual(once);
  });
  it('merges the same decision across games: one entry, seen N times, worst loss shown', () => {
    let log = logGame([], review(1, [move(0.1)]), 1);
    log = logGame(log, review(2, [move(0.3)], 'b2'), 3);
    expect(log).toHaveLength(1);
    expect(log[0].seenIn).toEqual([1, 2]);
    expect(log[0].entry.loss).toBe(0.3);
    expect(log[0].botId).toBe('b2');
    log = logGame(log, review(3, [move(0.1)]), 1);
    expect(log[0].entry.loss).toBe(0.3);
    expect(log[0].seenIn).toEqual([1, 2, 3]);
  });
  it('removes an entry when deeper analysis no longer rates it a mistake', () => {
    const log = logGame([], review(1, [move(0.2), move(0.1, [6, 2])]), 1);
    const again = logGame(log, review(1, [move(0.01), move(0.1, [6, 2])]), 1);
    expect(again.map((l) => l.entry.loss)).toEqual([0.1]);
  });
  it('removeGame drops entries seen only in that game, keeps shared ones', () => {
    let log = logGame([], review(1, [move(0.2), move(0.1, [6, 2])]), 1);
    log = logGame(log, review(2, [move(0.2)]), 1);
    const left = removeGame(log, 1);
    expect(left).toHaveLength(1);
    expect(left[0].seenIn).toEqual([2]);
  });
});

describe('phases', () => {
  it('opening for the first six plays with contact, midgame after', () => {
    expect(phaseOf(initialPosition(), 0)).toBe('opening');
    expect(phaseOf(initialPosition(), 5)).toBe('opening');
    expect(phaseOf(initialPosition(), 6)).toBe('midgame');
  });
  it('race when the sides have passed, bear-off when a side is all home', () => {
    expect(hasContact(initialPosition())).toBe(true);
    expect(hasContact(race())).toBe(false);
    const p = race();
    p.points[2] = 3;
    expect(phaseOf(p, 9)).toBe('bearoff');
    const far = race();
    far.points[2] = 0;
    far.points[12] = 3;
    far.points[20] = 0;
    far.points[14] = -3;
    expect(phaseOf(far, 9)).toBe('race');
  });
});

describe('applyFilters', () => {
  const log = logGame([], review(1, [move(0.05, [1, 2]), move(0.1, [3, 4]), move(0.2, [5, 6]), cube(0.5)]), 2);
  it('hides doubtful by default and lists the worst first', () => {
    expect(applyFilters(log, DEFAULT_FILTERS).map((l) => l.entry.loss)).toEqual([0.5, 0.2, 0.1]);
  });
  it('filters by size, type, phase and bot level', () => {
    expect(applyFilters(log, { ...DEFAULT_FILTERS, sizes: ['doubtful'] })).toHaveLength(1);
    expect(applyFilters(log, { ...DEFAULT_FILTERS, sizes: [], types: ['cube'] })).toHaveLength(1);
    expect(applyFilters(log, { ...DEFAULT_FILTERS, phases: ['race'] })).toHaveLength(0);
    expect(applyFilters(log, { ...DEFAULT_FILTERS, levels: [3] })).toHaveLength(0);
    expect(applyFilters(log, { ...DEFAULT_FILTERS, levels: [2] })).toHaveLength(3);
  });
  it('counts active filter groups, the default size choice not among them', () => {
    expect(activeFilters(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilters({ ...DEFAULT_FILTERS, types: ['cube'], levels: [1] })).toBe(2);
  });
});
