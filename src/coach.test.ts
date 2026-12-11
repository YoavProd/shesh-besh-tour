import { describe, expect, it } from 'vitest';
import { Move, Position, toIndex } from './engine/board';
import type { LogEntry } from './blunderLog';
import type { CubeEntry, CubeLabel, MoveEntry } from './review';
import { coachNotes, COACH_MIN, gamesToNotes, habitOf, HABITS, HabitId } from './coach';
import { lessonById } from './lessons';

/** A position from player 0's side: `mine` and `theirs` are counts by player 0's pip (1-24). */
const pos = (mine: Record<number, number>, theirs: Record<number, number>): Position => {
  const points = new Array(24).fill(0);
  for (const [q, n] of Object.entries(mine)) points[toIndex(0, +q)] += n;
  for (const [q, n] of Object.entries(theirs)) points[toIndex(0, +q)] -= n;
  return { points, bar: [0, 0], off: [0, 0] };
};
const mv = (from: number, to: number, hit = false): Move => ({ from, to, die: from - to, hit });

let seq = 0;
const entry = (e: MoveEntry | CubeEntry, seenIn: number[] = [1], loss = e.loss): LogEntry => ({
  id: `${seenIn[0]}:${seq++}`,
  game: seenIn[0],
  seenIn,
  botId: 'b1',
  level: 2,
  phase: 'midgame',
  entry: { ...e, loss },
});
const move = (start: Position, played: Move[], best: Move[], loss = 0.1): MoveEntry => ({
  start,
  dice: [played[0]?.die ?? 1, played[1]?.die ?? 1] as [number, number],
  played,
  best,
  loss,
  playedText: '',
  bestText: '',
  why: '',
  bestWin: 0.5,
});
const cube = (label: CubeLabel | null, action: CubeEntry['action'] = 'no double', loss = 0.1): CubeEntry => ({
  kind: 'cube',
  start: pos({ 6: 15 }, { 19: 15 }),
  cube: { value: 1, owner: null },
  doubler: 0,
  action,
  d: { nd: 0, dt: 0, dp: 1, proper: 'double, take', win: 0.6, takeLimit: 0.75, plies: 2 },
  loss,
  label,
  why: '',
});

// Their back checkers on your 1 point (their 24 point) keep contact in the checker-play cases.
const BACK = { 1: 2 };

describe('habitOf: checker plays', () => {
  it('missing a hit outside your home board', () => {
    const s = pos({ 13: 5, 6: 5, 8: 3 }, { ...BACK, 10: 1 });
    expect(habitOf(entry(move(s, [mv(13, 11), mv(13, 12)], [mv(13, 10, true)])))).toBe('missed-hit');
  });
  it('passing up a loose hit at home (the hitter is left alone there)', () => {
    const s = pos({ 13: 5, 6: 5, 8: 3 }, { ...BACK, 4: 1 });
    expect(habitOf(entry(move(s, [mv(13, 11), mv(13, 12)], [mv(6, 4, true), mv(13, 12)])))).toBe('loose-hit-home');
  });
  it('a hit at home that makes the point is a plain missed hit', () => {
    const s = pos({ 13: 5, 6: 5, 8: 3 }, { ...BACK, 4: 1 });
    expect(habitOf(entry(move(s, [mv(13, 11), mv(13, 9)], [mv(8, 4, true), mv(6, 4)])))).toBe('missed-hit');
  });
  it('hitting when the better play does not', () => {
    const s = pos({ 13: 5, 6: 5, 8: 3 }, { ...BACK, 10: 1 });
    expect(habitOf(entry(move(s, [mv(13, 10, true)], [mv(13, 11), mv(13, 12)])))).toBe('risky-hit');
  });
  it('giving up a key point', () => {
    const s = pos({ 13: 5, 8: 3, 6: 5, 5: 2 }, BACK);
    expect(habitOf(entry(move(s, [mv(5, 2), mv(5, 3)], [mv(13, 9), mv(13, 10)])))).toBe('broke-point');
  });
  it('missing a point-making play', () => {
    const s = pos({ 13: 5, 8: 3, 6: 5 }, BACK);
    expect(habitOf(entry(move(s, [mv(13, 9), mv(13, 11)], [mv(8, 4), mv(6, 4)])))).toBe('missed-point');
  });
  it('leaving an extra blot', () => {
    const s = pos({ 13: 3, 8: 2, 6: 4 }, BACK);
    expect(habitOf(entry(move(s, [mv(13, 11), mv(6, 5)], [mv(13, 11), mv(11, 10)])))).toBe('extra-blot');
  });
  it('a hit outranks a broken point (fixed order)', () => {
    const s = pos({ 13: 5, 8: 3, 6: 5, 5: 2 }, { ...BACK, 10: 1 });
    expect(habitOf(entry(move(s, [mv(5, 2), mv(5, 3)], [mv(13, 10, true)])))).toBe('missed-hit');
  });
  it('wasting pips in a race (no contact)', () => {
    const s = pos({ 3: 3, 8: 2 }, { 20: 3 });
    expect(habitOf(entry(move(s, [mv(3, 1), mv(3, 2)], [mv(8, 6), mv(8, 7)])))).toBe('race-waste');
  });
  it('bearing off with contact', () => {
    const s = pos({ 6: 5, 5: 5, 4: 3 }, { 2: 2 });
    expect(habitOf(entry(move(s, [mv(6, 1)], [mv(6, 1)])))).toBe('bearoff-contact');
  });
  it('old entries without plays are "other"', () => {
    expect(habitOf(entry(move(pos({ 13: 5 }, BACK), [], [])))).toBe('other');
  });
});

describe('habitOf: cube', () => {
  it('uses the label', () => {
    expect(habitOf(entry(cube('Missed double')))).toBe('missed-double');
    expect(habitOf(entry(cube('Wrong double', 'double')))).toBe('wrong-double');
    expect(habitOf(entry(cube('Wrong take', 'take')))).toBe('wrong-take');
    expect(habitOf(entry(cube('Wrong pass', 'pass')))).toBe('wrong-pass');
  });
  it('falls back to the action when the label is missing', () => {
    expect(habitOf(entry(cube(null, 'no double')))).toBe('missed-double');
    expect(habitOf(entry(cube(null, 'double')))).toBe('wrong-double');
    expect(habitOf(entry(cube(null, 'take')))).toBe('wrong-take');
    expect(habitOf(entry(cube(null, 'pass')))).toBe('wrong-pass');
  });
});

describe('habits', () => {
  it('every lesson link opens a real lesson', () => {
    for (const h of Object.values(HABITS)) if (h.lesson) expect(lessonById(h.lesson.id), h.id).toBeTruthy();
  });
  it('every habit has a name and a meaning', () => {
    for (const [id, h] of Object.entries(HABITS)) expect([h.id, !!h.name, !!h.meaning]).toEqual([id as HabitId, true, true]);
  });
});

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

describe('coachNotes', () => {
  it('sums count and loss, sorts by loss, and drills the distinct decisions worst first', () => {
    const log = [
      entry(cube('Wrong take', 'take'), [1, 2, 3], 0.1), // 3 × 0.1
      entry(cube('Missed double'), [4], 0.5),
      entry(cube('Missed double'), [5], 0.2),
    ];
    const n = coachNotes(log);
    expect(n.games).toBe(5);
    expect(n.habits.map((h) => h.habit.id)).toEqual(['missed-double', 'wrong-take']);
    expect(n.habits[0].count).toBe(2);
    expect(n.habits[0].loss).toBeCloseTo(0.7);
    expect(n.habits[0].ids).toEqual([log[1].id, log[2].id]);
    expect(n.habits[1].count).toBe(3);
    expect(n.habits[1].ids).toHaveLength(1);
    expect(n.habits[1].loss).toBeCloseTo(0.3);
  });
  it('leaves "other" out of the habits', () => {
    const n = coachNotes([entry(move(pos({ 13: 5 }, BACK), [], []), [1], 0.9), entry(cube('Wrong pass', 'pass'), [1])]);
    expect(n.habits.map((h) => h.habit.id)).toEqual(['wrong-pass']);
  });
  it('uses all games below the window, with no trend', () => {
    const n = coachNotes([entry(cube('Missed double'), range(1, 12))]);
    expect(n.games).toBe(12);
    expect(n.earlier).toBe(0);
    expect(n.habits[0].before).toBeNull();
    expect(n.habits[0].trend).toBeNull();
    expect(n.better).toBeNull();
  });
  it('counts only the last 30 games, and compares with the 30 before', () => {
    // Games 1..60. Missed doubles: 9 in the earlier window (1..30), 4 in the current one (31..60).
    const log = [entry(cube('Missed double'), [...range(1, 9), ...range(31, 34)]), entry(cube('Wrong take', 'take'), range(1, 60))];
    const n = coachNotes(log);
    expect(n.games).toBe(30);
    expect(n.earlier).toBe(30);
    const md = n.habits.find((h) => h.habit.id === 'missed-double')!;
    expect(md.count).toBe(4);
    expect(md.now).toBeCloseTo(4 / 3);
    expect(md.before).toBeCloseTo(3);
    expect(md.trend).toBe('down');
    expect(n.habits.find((h) => h.habit.id === 'wrong-take')!.trend).toBe('flat');
    expect(n.better?.stat.habit.id).toBe('missed-double');
    expect(n.better?.pct).toBe(56);
  });
  it('counts games known from history that had no logged mistakes', () => {
    const n = coachNotes([entry(cube('Missed double'), [1, 2])], [3, 4, 5, 6]);
    expect(n.games).toBe(6);
    expect(n.habits[0].now).toBeCloseTo(20 / 6);
  });
  it('a habit that went away entirely is the best improvement', () => {
    const log = [entry(cube('Wrong pass', 'pass'), range(1, 5)), entry(cube('Missed double'), range(1, 40))];
    const n = coachNotes(log);
    expect(n.habits.map((h) => h.habit.id)).toEqual(['missed-double']);
    expect(n.better?.stat.habit.id).toBe('wrong-pass');
    expect(n.better?.pct).toBe(100);
  });
  it('says how many more games the notes need', () => {
    expect(gamesToNotes(0)).toBe(COACH_MIN / 2);
    expect(gamesToNotes(19)).toBe(1);
    expect(gamesToNotes(25)).toBe(1);
  });
});
