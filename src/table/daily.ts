/** The daily deal: one seed and one House opponent per day, the same for every table. */
import type { Bot } from '../economy';
import type { Rng } from '../engine/game';
import type { DayKey } from './types';

/** The House always plays at Shark strength (level 3), without noise, so it answers identical positions identically. */
export const HOUSE_LEVEL = 3 as const;

/** Today's key in Israel time ('YYYY-MM-DD'). */
export function dayKey(now: number = Date.now()): DayKey {
  void now;
  throw new Error('not implemented');
}

/** The day's dice seed (12 lowercase hex, like makeSeed). Same day, same seed, everywhere. */
export function dailySeed(day: DayKey): string {
  void day;
  throw new Error('not implemented');
}

/** The day's House opponent: one of the level-3 bots, rotating by date. */
export function houseFor(day: DayKey): Bot {
  void day;
  throw new Error('not implemented');
}

/** The rng the House's choosePlay uses: constant 0.5 cancels the bot's noise, making it deterministic. */
export const houseRng: Rng = () => 0.5;
