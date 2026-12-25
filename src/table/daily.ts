/** The daily deal: one seed and one House opponent per day, the same for every table. */
import { BOTS, type Bot } from '../economy';
import { cyrb128 } from '../engine/dice';
import type { Rng } from '../engine/game';
import type { DayKey } from './types';

/** The House always plays at Shark strength (level 3), without noise, so it answers identical positions identically. */
export const HOUSE_LEVEL = 3 as const;

const ISRAEL = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Today's key in Israel time ('YYYY-MM-DD'). */
export function dayKey(now: number = Date.now()): DayKey {
  const parts = ISRAEL.formatToParts(new Date(now));
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** The day's dice seed (12 lowercase hex, like makeSeed). Same day, same seed, everywhere. */
export function dailySeed(day: DayKey): string {
  const [a, b] = cyrb128(`sbt-table-v1:${day}`);
  return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 12);
}

/** Whole days since 1970-01-01 for a day key. */
export function dayNumber(day: DayKey): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** The day's House opponent: one of the level-3 bots, rotating by date. */
export function houseFor(day: DayKey): Bot {
  const pool = BOTS.filter((b) => b.level === HOUSE_LEVEL);
  const n = dayNumber(day);
  return pool[(((Number.isFinite(n) ? n : 0) % pool.length) + pool.length) % pool.length];
}

/** The rng the House's choosePlay uses: constant 0.5 cancels the bot's noise, making it deterministic. */
export const houseRng: Rng = () => 0.5;
