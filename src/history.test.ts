import { describe, expect, it } from 'vitest';
import { HISTORY_MAX, migrateHistory, pushHistory, withoutHistory } from './history';
import type { LastReview } from './review';

const g = (at: number, pad = 0): LastReview => ({ botId: 'b', won: true, at, entries: [], seed: 'x'.repeat(pad) });

describe('game history', () => {
  it('puts the newest first and caps at 10', () => {
    let h: LastReview[] = [];
    for (let i = 1; i <= 11; i++) h = pushHistory(h, g(i));
    expect(h).toHaveLength(HISTORY_MAX);
    expect(h[0].at).toBe(11);
    expect(h[9].at).toBe(2);
  });
  it('de-duplicates by at', () => {
    const h = pushHistory(pushHistory([], g(1)), g(1));
    expect(h).toHaveLength(1);
  });
  it('drops the oldest games past the byte budget but keeps the newest', () => {
    let h: LastReview[] = [];
    for (let i = 1; i <= 5; i++) h = pushHistory(h, g(i, 400), 10, 1000);
    expect(h.length).toBeLessThan(5);
    expect(h[0].at).toBe(5);
    expect(pushHistory([], g(1, 5000), 10, 1000)).toHaveLength(1);
  });
  it('migrates old saves from the last review', () => {
    expect(migrateHistory(undefined, g(3))).toEqual([g(3)]);
    expect(migrateHistory(undefined, null)).toEqual([]);
    expect(migrateHistory([g(2)], g(3))).toEqual([g(2)]);
    expect(migrateHistory([], g(3))).toEqual([g(3)]);
    expect(migrateHistory('junk', null)).toEqual([]);
  });
  it('strips history for the cloud', () => {
    expect(withoutHistory({ a: 1, history: [g(1)] }).history).toEqual([]);
  });
});
