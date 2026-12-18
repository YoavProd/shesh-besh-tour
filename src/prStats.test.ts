import { describe, expect, it } from 'vitest';
import { fromSave, newProfile } from './economy';
import { byBot, gameSum, inWindow, median, PR_LOG_MAX, pushSum, seedPrLog, SMALL_SAMPLE, summarizePr, type GameSum } from './prStats';
import type { LastReview, ReviewEntry } from './review';

const mv = (loss: number, forced = false) => ({ kind: 'move', loss, alts: forced ? [{}] : [{}, {}] }) as unknown as ReviewEntry;
const cube = (loss: number) => ({ kind: 'cube', loss }) as unknown as ReviewEntry;
const lr = (at: number, entries: ReviewEntry[], botId = 'b', won = true): LastReview => ({ botId, won, at, entries });
const sum = (at: number, c: [number, number], k: [number, number] = [0, 0], botId = 'b', won = true): GameSum => ({ at, botId, won, c, k });
const DAY = 86_400_000;

describe('SH-8 error-rate stats', () => {
  it('sums checker and cube decisions separately and skips forced plays', () => {
    const s = gameSum(lr(1, [mv(0.02), mv(0.5, true), mv(0.04), cube(0.1)]), { mode: 'train', length: 5 });
    expect(s.c[0]).toBeCloseTo(0.06);
    expect(s.c[1]).toBe(2);
    expect(s.k).toEqual([0.1, 1]);
    expect(s).toMatchObject({ mode: 'train', length: 5, botId: 'b', won: true });
  });

  it('mean is pooled per decision, median is per game', () => {
    // game A: 10 decisions losing 0.01 each → PR 5; game B: 2 decisions losing 0.1 each → PR 50; game C: PR 10.
    const log = [sum(1, [0.1, 10]), sum(2, [0.2, 2]), sum(3, [0.04, 2])];
    const s = summarizePr(log);
    expect(s.decisions).toBe(14);
    expect(s.mean).toBeCloseTo((500 * 0.34) / 14); // ≈ 12.1, not the per-game average (21.7)
    expect(s.median).toBeCloseTo(10);
    expect(s.cube).toBeNull();
  });

  it('flags a small sample by decisions', () => {
    expect(summarizePr([sum(1, [0, SMALL_SAMPLE - 1])]).small).toBe(true);
    expect(summarizePr([sum(1, [0, SMALL_SAMPLE])]).small).toBe(false);
    expect(summarizePr([]).mean).toBeNull();
  });

  it('median of an even count averages the middle pair', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it('windows by age', () => {
    const now = 100 * DAY;
    const log = [sum(now - 1 * DAY, [0, 1]), sum(now - 20 * DAY, [0, 1]), sum(now - 60 * DAY, [0, 1]), sum(now - 400 * DAY, [0, 1])];
    expect(inWindow(log, '7d', now)).toHaveLength(1);
    expect(inWindow(log, '30d', now)).toHaveLength(2);
    expect(inWindow(log, '90d', now)).toHaveLength(3);
    expect(inWindow(log, 'max', now)).toHaveLength(4);
  });

  it('groups by opponent, most games first, with wins', () => {
    const rows = byBot([sum(1, [0, 1], [0, 0], 'x', false), sum(2, [0, 1], [0, 0], 'y'), sum(3, [0, 1], [0, 0], 'y', false)]);
    expect(rows.map((r) => r.botId)).toEqual(['y', 'x']);
    expect(rows[0].s).toMatchObject({ games: 2, wins: 1 });
  });

  it('keeps newest first, de-duplicated and capped', () => {
    let log: GameSum[] = [];
    for (let i = 1; i <= PR_LOG_MAX + 5; i++) log = pushSum(log, sum(i, [0, 1]));
    log = pushSum(log, sum(PR_LOG_MAX + 5, [1, 1]));
    expect(log).toHaveLength(PR_LOG_MAX);
    expect(log[0]).toMatchObject({ at: PR_LOG_MAX + 5, c: [1, 1] });
  });

  it('seeds an old save from its past games without duplicates, and drops junk', () => {
    const seeded = seedPrLog([sum(5, [0, 1]), null, { at: 'x' }], [lr(5, [mv(0.1)]), lr(9, [mv(0.1)])]);
    expect(seeded.map((s) => s.at)).toEqual([9, 5]);
    expect(seedPrLog(undefined, [])).toEqual([]);
  });

  it('travels with a backup or cloud copy', () => {
    const p = { ...newProfile(), prLog: [sum(1, [0.1, 3])] };
    expect(fromSave(JSON.parse(JSON.stringify(p)))!.prLog).toEqual(p.prLog);
    const { prLog: _, ...old } = newProfile();
    expect(fromSave(old)!.prLog).toEqual([]);
  });
});
