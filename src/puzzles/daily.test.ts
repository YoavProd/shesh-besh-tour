import { describe, expect, it } from 'vitest';
import { exportCode, fromSave, importCode, newProfile } from '../economy';
import { isFresh } from '../cloud/sync';
import { parseItem, checkerAnswers } from '../lessons/grade';
import { lessonById } from '../lessons';
import { sameNotation } from '../lessons/notation';
import { bestWeek, dateKey, dayNumber, mondayOf, puzzleFor, recordDay, solvedThisWeek, weekKeys, type Daily } from './daily';
import { POOL } from './pool';

const day = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('puzzle of the day: picking', () => {
  it('uses the local calendar date, not UTC', () => {
    expect(dateKey(day(2026, 12, 11, 0))).toBe('2026-12-11');
    expect(dateKey(day(2026, 12, 11, 23))).toBe('2026-12-11');
    expect(dateKey(day(2027, 1, 5))).toBe('2027-01-05');
  });

  it('is the same puzzle all day on the same local date, on any device', () => {
    const early = puzzleFor(new Date(2026, 11, 11, 0, 1));
    const late = puzzleFor(new Date(2026, 11, 11, 23, 59));
    expect(late).toBe(early);
    // A fresh computation (as on another device) agrees: nothing depends on state.
    expect(puzzleFor(day(2026, 12, 11)).id).toBe(early.id);
  });

  it('changes at local midnight', () => {
    expect(dayNumber(new Date(2026, 11, 12, 0, 0))).toBe(dayNumber(new Date(2026, 11, 11, 23, 59)) + 1);
  });

  it('goes through the whole pool before repeating', () => {
    const ids = Array.from({ length: POOL.length }, (_, i) => puzzleFor(new Date(2026, 0, 1 + i, 12)).id);
    expect(new Set(ids).size).toBe(POOL.length);
    // ...and then starts the same order again.
    expect(puzzleFor(new Date(2026, 0, 1 + POOL.length, 12)).id).toBe(ids[0]);
  });

  it('spreads themes across a month', () => {
    const themes = new Set(Array.from({ length: 30 }, (_, i) => puzzleFor(day(2026, 12, 1 + i)).theme));
    expect(themes.size).toBeGreaterThanOrEqual(4);
  });
});

describe('puzzle pool', () => {
  it('has 100+ positions with a theme and a difficulty', () => {
    expect(POOL.length).toBeGreaterThanOrEqual(100);
    expect(new Set(POOL.map((p) => p.id)).size).toBe(POOL.length);
    expect(new Set(POOL.map((p) => p.xgid)).size).toBe(POOL.length);
    for (const p of POOL) {
      expect(p.theme).toBeTruthy();
      expect(['easy', 'medium', 'hard']).toContain(p.difficulty);
      expect(p.gap).toBeGreaterThanOrEqual(0.04);
      expect(p.why.length).toBeGreaterThan(20);
    }
  });

  it('explains each answer without engine scores', () => {
    for (const p of POOL) {
      expect(p.why, p.id).not.toMatch(/[+−-]?\b\d+\.\d/);
      expect(p.why, p.id).not.toMatch(/\b(ply|equity|engine rates|scores?|runner-up)\b/i);
    }
  });

  it('explains lesson positions in the words of the lesson', () => {
    for (const p of POOL.filter((x) => x.id.startsWith('lesson:'))) {
      const [, id, i] = p.id.split(':');
      const q = lessonById(id)!.quiz[Number(i)];
      expect([p.xgid, p.why], p.id).toEqual([q.xgid, q.why]);
    }
  });

  it('every position reads, has you on roll, and its best answer is a legal one', () => {
    for (const p of POOL) {
      const s = parseItem(p);
      if (p.kind === 'cube') {
        expect(s.dice).toBeNull();
        expect(s.doubled ? ['take', 'pass'] : ['double', 'no double']).toContain(p.best);
        continue;
      }
      expect(s.onRoll).toBe(0);
      expect(checkerAnswers(p).some((a) => sameNotation(a, p.best))).toBe(true);
    }
  });
});

describe('puzzle of the day: the week', () => {
  it('starts on Monday', () => {
    // Fri 11 Dec 2026 -> Mon 7 Dec.
    expect(dateKey(mondayOf(day(2026, 12, 11)))).toBe('2026-12-07');
    // A Monday is its own week's start; a Sunday belongs to the week before.
    expect(dateKey(mondayOf(day(2026, 12, 7)))).toBe('2026-12-07');
    expect(dateKey(mondayOf(day(2026, 12, 13)))).toBe('2026-12-07');
    expect(dateKey(mondayOf(day(2026, 12, 14)))).toBe('2026-12-14');
  });

  it('lists Mon..Sun across a month and a year boundary', () => {
    expect(weekKeys(day(2026, 12, 31))).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });

  it('has seven calendar days through a daylight-saving change', () => {
    // Clocks change on 8 Mar 2026 (US) and 29 Mar 2026 (EU): both weeks still have seven distinct days.
    expect(weekKeys(day(2026, 3, 8))).toEqual(['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08']);
    expect(weekKeys(day(2026, 3, 29, 1))).toEqual(['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29']);
    expect(weekKeys(day(2026, 10, 25, 3))[6]).toBe('2026-10-25');
  });

  it('counts solved days this week, not tried ones or last week', () => {
    const d: Daily = { '2026-12-06': 'solved', '2026-12-07': 'solved', '2026-12-08': 'missed', '2026-12-10': 'solved' };
    expect(solvedThisWeek(d, day(2026, 12, 11))).toBe(2);
    expect(solvedThisWeek(d, day(2026, 12, 14))).toBe(0);
  });

  it('best week is the most solved in one Monday-to-Sunday week', () => {
    expect(bestWeek({})).toBe(0);
    const d: Daily = {
      // Week of 30 Nov: 3 solved (Sunday 6 Dec counts for it), 1 missed.
      '2026-11-30': 'solved', '2026-12-01': 'solved', '2026-12-03': 'missed', '2026-12-06': 'solved',
      // Week of 7 Dec: 2 solved.
      '2026-12-07': 'solved', '2026-12-11': 'solved',
    };
    expect(bestWeek(d)).toBe(3);
    // Across a year boundary: 28 Dec to 3 Jan is one week.
    expect(bestWeek({ '2026-12-28': 'solved', '2026-12-31': 'solved', '2027-01-01': 'solved', '2027-01-03': 'solved', '2027-01-04': 'solved' })).toBe(4);
  });

  it('records the first attempt only: a retry never changes it, a missed day costs nothing', () => {
    let d: Daily = {};
    d = recordDay(d, '2026-12-11', 'missed');
    d = recordDay(d, '2026-12-11', 'solved');
    expect(d).toEqual({ '2026-12-11': 'missed' });
    d = recordDay(d, '2026-12-13', 'solved');
    expect(bestWeek(d)).toBe(1); // the gap on the 12th took nothing away
  });
});

describe('puzzle of the day: profile', () => {
  it('a new profile starts with no puzzles', () => {
    expect(newProfile().daily).toEqual({});
  });

  it('old saves and backups without the field still load, with an empty record', () => {
    const { daily: _d, ...old } = newProfile();
    expect(fromSave(JSON.parse(JSON.stringify(old)))!.daily).toEqual({});
    expect(importCode(exportCode(old as never))!.daily).toEqual({});
  });

  it('the record travels in backups and the cloud copy', () => {
    const p = { ...newProfile(), daily: { '2026-12-11': 'solved' } as Daily };
    expect(importCode(exportCode(p))!.daily).toEqual({ '2026-12-11': 'solved' });
    expect(fromSave(JSON.parse(JSON.stringify(p)))!.daily).toEqual({ '2026-12-11': 'solved' });
  });

  it('a profile with only puzzles played is not fresh (so the cloud copy never silently replaces it)', () => {
    expect(isFresh(newProfile())).toBe(true);
    expect(isFresh({ ...newProfile(), daily: { '2026-12-11': 'missed' } })).toBe(false);
  });
});
