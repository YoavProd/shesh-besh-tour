import { describe, expect, it } from 'vitest';
import { choosePlay } from '../bots';
import { BOTS } from '../economy';
import { initialPosition, positionKey } from '../engine/board';
import { legalPlays } from '../engine/moves';
import { dailySeed, dayKey, HOUSE_LEVEL, houseFor, houseRng } from './daily';

describe('daily deal', () => {
  it('keys the day in Israel time, not UTC', () => {
    // Winter: Israel is UTC+2. 21:59 UTC is 23:59 in Israel, 22:00 UTC is already tomorrow there.
    expect(dayKey(Date.UTC(2026, 11, 17, 21, 59))).toBe('2026-12-17');
    expect(dayKey(Date.UTC(2026, 11, 17, 22, 0))).toBe('2026-12-18');
    // Summer: UTC+3.
    expect(dayKey(Date.UTC(2026, 6, 1, 20, 59))).toBe('2026-07-01');
    expect(dayKey(Date.UTC(2026, 6, 1, 21, 0))).toBe('2026-07-02');
    expect(dayKey(Date.UTC(2026, 0, 5, 12))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('gives one seed per day: stable, 12 hex, different day to day', () => {
    const s = dailySeed('2026-12-18');
    expect(s).toMatch(/^[0-9a-f]{12}$/);
    expect(dailySeed('2026-12-18')).toBe(s);
    const week = ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'].map(dailySeed);
    expect(new Set(week).size).toBe(7);
  });

  it('rotates the House through the level-3 bots by date', () => {
    const pool = BOTS.filter((b) => b.level === HOUSE_LEVEL).map((b) => b.id);
    const days = ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'];
    const ids = days.map((d) => houseFor(d).id);
    for (const id of ids) expect(pool).toContain(id);
    expect(new Set(ids.slice(0, pool.length)).size).toBe(pool.length);
    expect(ids[pool.length]).toBe(ids[0]);
    expect(houseFor('2026-12-18')).toBe(houseFor('2026-12-18'));
    expect(houseFor('2026-12-18').level).toBe(3);
  });

  it('the House answers the same position the same way every time', () => {
    const pos = legalPlays(initialPosition(), 0, [3, 1])[0].result;
    const first = positionKey(choosePlay(HOUSE_LEVEL, pos, 1, [6, 4], houseRng).result);
    for (let i = 0; i < 5; i++) expect(positionKey(choosePlay(HOUSE_LEVEL, pos, 1, [6, 4], houseRng).result)).toBe(first);
    expect(houseRng()).toBe(0.5);
  });
});
