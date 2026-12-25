import { beforeEach, describe, expect, it } from 'vitest';
import { newGame, type Profile } from '../economy';
import { DAILY_GAME_KEY, dayBefore, dayClosed, loadDailyGame, takeDaily } from './slot';

const mem: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k];
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem[k] ?? null,
    setItem: (k: string, v: string) => void (mem[k] = v),
    removeItem: (k: string) => void delete mem[k],
  };
});

describe('the daily slot', () => {
  it('takes a daily game out of the profile and leaves other games alone', () => {
    const daily = { game: newGame({ type: 'daily', day: '2026-12-18' }, 'viktor', 0) } as Profile;
    expect(takeDaily(daily).game).toBeNull();
    expect(loadDailyGame()?.ctx).toEqual({ type: 'daily', day: '2026-12-18' });
    const table = { game: newGame({ type: 'table', id: 'rookie' }, 'viktor', 0) } as Profile;
    expect(takeDaily(table)).toBe(table);
    expect(mem[DAILY_GAME_KEY]).toContain('daily');
  });

  it('a day closes after the next one', () => {
    expect(dayBefore('2026-03-01')).toBe('2026-02-28');
    expect(dayClosed('2026-12-17', '2026-12-18')).toBe(false);
    expect(dayClosed('2026-12-16', '2026-12-18')).toBe(true);
  });
});
