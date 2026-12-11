/**
 * Puzzle of the day (TL-14), with a gentle weekly rhythm: no streak to break, nothing lost for a missed day.
 *
 * Every device shows the same puzzle on the same local calendar date, offline: the pool is shuffled once with a
 * fixed seed, and the day number picks the next one in that order, so the whole pool goes by before a repeat.
 */
import { makeRng } from '../engine/dice';
import { POOL } from './pool';
import type { Puzzle } from './types';

/** "solved": the first attempt was right; "missed": it wasn't. Days without an attempt have no entry. */
export type DayResult = 'solved' | 'missed';
export type Daily = Record<string, DayResult>;

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date as "YYYY-MM-DD" (never UTC: the puzzle turns over at the player's midnight). */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseKey = (k: string): [number, number, number] => k.split('-').map(Number) as [number, number, number];

/** Days since 1970-01-01 for a local calendar date (counted on the calendar, so DST changes don't matter). */
export const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

/** The pool in its fixed daily order. Changing the pool changes the order: that's fine, it only shifts future days. */
function shuffled<T>(xs: T[], seed: string): T[] {
  const rng = makeRng(seed);
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
let order: Puzzle[] | null = null;
const ordered = (pool: Puzzle[]) => (pool === POOL ? (order ??= shuffled(POOL, 'puzzles:v1')) : shuffled(pool, 'puzzles:v1'));

/** Today's puzzle for a local date. */
export function puzzleFor(d: Date, pool: Puzzle[] = POOL): Puzzle {
  const o = ordered(pool);
  const n = dayNumber(d);
  return o[((n % o.length) + o.length) % o.length];
}

/** Monday of the week holding `d`, as a local Date at midnight. */
export function mondayOf(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

/** The seven days (Mon..Sun) of the week holding `d`, as date keys. */
export function weekKeys(d: Date): string[] {
  const m = mondayOf(d);
  return Array.from({ length: 7 }, (_, i) => dateKey(new Date(m.getFullYear(), m.getMonth(), m.getDate() + i)));
}

/** Puzzles solved in the week holding `d`. */
export const solvedThisWeek = (daily: Daily, d: Date) => weekKeys(d).filter((k) => daily[k] === 'solved').length;

/** The most puzzles solved in any one Monday-to-Sunday week. */
export function bestWeek(daily: Daily): number {
  const weeks = new Map<string, number>();
  for (const [k, r] of Object.entries(daily)) {
    if (r !== 'solved') continue;
    const [y, m, day] = parseKey(k);
    const w = dateKey(mondayOf(new Date(y, m - 1, day)));
    weeks.set(w, (weeks.get(w) ?? 0) + 1);
  }
  return Math.max(0, ...weeks.values());
}

/** Record the first attempt at a day's puzzle. A retry never changes the record. */
export const recordDay = (daily: Daily, key: string, result: DayResult): Daily => (daily[key] ? daily : { ...daily, [key]: result });

const DIFF = { easy: 'Easy', medium: 'Medium', hard: 'Hard' } as const;
export const difficultyText = (p: Puzzle) => DIFF[p.difficulty];
