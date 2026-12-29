/** A half-played daily game has its own slot, so it never blocks (or is blocked by) your other games. */
import type { GameSave, Profile } from '../economy';
import { dayKey, dayNumber } from './daily';
import type { DayKey } from './types';

export const DAILY_GAME_KEY = 'sbt.table.game.v1';

export function loadDailyGame(): GameSave | null {
  try {
    const g = JSON.parse(localStorage.getItem(DAILY_GAME_KEY) ?? 'null') as GameSave | null;
    return g && g.ctx?.type === 'daily' ? g : null;
  } catch {
    return null;
  }
}

export function saveDailyGame(g: GameSave | null): void {
  try {
    if (g) localStorage.setItem(DAILY_GAME_KEY, JSON.stringify(g));
    else localStorage.removeItem(DAILY_GAME_KEY);
  } catch {
    /* storage unavailable: the game lives on for this session */
  }
}

/** A daily game found in the profile (an older version saved it there) moves to its own slot. */
export function takeDaily(p: Profile): Profile {
  if (p.game?.ctx.type !== 'daily') return p;
  if (!loadDailyGame()) saveDailyGame(p.game); // an older cloud copy must not roll back the game in the slot
  return { ...p, game: null };
}

/** The server takes a day's game until the end of the next day (Israel time). */
export const dayClosed = (day: DayKey, today: DayKey = dayKey()) => dayNumber(day) < dayNumber(today) - 1;

/** The day before `day`. */
export const dayBefore = (day: DayKey): DayKey => new Date((dayNumber(day) - 1) * 86400000).toISOString().slice(0, 10);
