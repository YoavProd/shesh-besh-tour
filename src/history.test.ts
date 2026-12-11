import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromSave, loadProfile, newProfile, saveProfile } from './economy';
import { carryHistory, HISTORY_MAX, migrateHistory, pushHistory, withoutHistory } from './history';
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
    expect(migrateHistory([], g(3))).toEqual([]); // cleared on purpose: stays cleared
    expect(migrateHistory('junk', null)).toEqual([]);
  });
  it('a backup or cloud copy never brings past games, so it compares equal to this device\'s stripped copy', () => {
    const p = { ...newProfile(), lastReview: g(3), history: [g(3)] };
    expect(fromSave(JSON.parse(JSON.stringify(withoutHistory(p))))!.history).toEqual([]);
    expect(fromSave({ ...p, history: undefined })!.history).toEqual([]);
  });
  it('strips history for the cloud', () => {
    expect(withoutHistory({ a: 1, history: [g(1)] }).history).toEqual([]);
  });
  it('carries this device\'s list over a backup or cloud copy', () => {
    const local = { history: [g(5), g(4)], lastReview: g(5) };
    expect(carryHistory(local, { lastReview: g(5) })).toEqual([g(5), g(4)]); // seen already (or cleared): not added back
    expect(carryHistory({ history: [], lastReview: g(5) }, { lastReview: g(5) })).toEqual([]);
    expect(carryHistory(local, { lastReview: g(9) }).map((h) => h.at)).toEqual([9, 5, 4]); // played on another device
    expect(carryHistory(local, { lastReview: null })).toEqual([g(5), g(4)]);
  });
  describe('storage quota', () => {
    const fakeStorage = (limit: number) => {
      const m = new Map<string, string>();
      vi.stubGlobal('localStorage', {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (v.length > limit) throw new Error('QuotaExceededError');
          m.set(k, v);
        },
      });
      return m;
    };
    afterEach(() => vi.unstubAllGlobals());
    const base = JSON.stringify({ ...newProfile(), coins: 777 }).length;
    const withGames = (n: number, pad: number) => ({ ...newProfile(), coins: 777, history: Array.from({ length: n }, (_, i) => g(n - i, pad)) });

    it('keeps everything when it fits', () => {
      const m = fakeStorage(1e6);
      saveProfile(withGames(10, 100));
      expect(JSON.parse(m.get('sbt.profile.v1')!).history).toHaveLength(10);
    });
    it('sheds the oldest past games, keeps the rest of the profile, and leaves the in-memory list alone', () => {
      const m = fakeStorage(base + 2500);
      const p = withGames(10, 400);
      saveProfile(p);
      const saved = JSON.parse(m.get('sbt.profile.v1')!);
      expect(saved.coins).toBe(777);
      expect(saved.history.length).toBeLessThan(10);
      expect(saved.history[0].at).toBe(10); // newest kept
      expect(p.history).toHaveLength(10);
    });
    it('falls back to no history, and a save that cannot fit changes nothing on disk', () => {
      const m = fakeStorage(base + 50);
      saveProfile(withGames(10, 400));
      expect(JSON.parse(m.get('sbt.profile.v1')!).history).toEqual([]);
      const before = m.get('sbt.profile.v1');
      m.set('sbt.profile.v1', before!);
      const full = withGames(10, 400);
      full.coins = 5e9; // grows past what fits even without any past games
      full.blunders = Array.from({ length: 50 }, (_, i) => ({ id: String(i) }) as never);
      expect(() => saveProfile(full)).not.toThrow();
      expect(m.get('sbt.profile.v1')).toBe(before); // the last good save is untouched
    });
    it('a cleared history stays cleared after a reload', () => {
      const m = fakeStorage(1e6);
      saveProfile({ ...newProfile(), lastReview: g(5), history: [] });
      expect(loadProfile().history).toEqual([]);
      m.clear();
      m.set('sbt.profile.v1', JSON.stringify({ ...newProfile(), history: undefined, lastReview: g(5) })); // an old save
      expect(loadProfile().history.map((h) => h.at)).toEqual([5]);
    });
  });
});
