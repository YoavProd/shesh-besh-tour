import type { Player } from './engine/board';
import type { RollEntry } from './dice-stats';

/** The 21 distinct rolls, high die first, with how many of the 36 they stand for. */
export const ROLLS: { d: [number, number]; w: number }[] = [];
for (let a = 1; a <= 6; a++) for (let b = 1; b <= a; b++) ROLLS.push({ d: [a, b], w: a === b ? 1 : 2 });

/** Equity (roller's view, cube = 1) after the roller's best play with these dice. */
export type BestAfter = (d: [number, number]) => number;

/**
 * gnubg's luck for one roll: the equity after the best play with the dice rolled, minus the
 * average over every roll that could have come. The opening roll can't be a double, so it is
 * measured against the 30 non-double rolls only.
 */
export function rollLuck(best: BestAfter, d: [number, number], opening = false): number {
  let sum = 0;
  let w = 0;
  let actual = NaN;
  const hi = Math.max(d[0], d[1]);
  const lo = Math.min(d[0], d[1]);
  for (const r of ROLLS) {
    if (opening && r.d[0] === r.d[1]) continue;
    const e = best(r.d);
    sum += r.w * e;
    w += r.w;
    if (r.d[0] === hi && r.d[1] === lo) actual = e;
  }
  return actual - sum / w;
}

export interface SideLuck {
  /** Total luck in points (each roll's luck × the cube value at the time). */
  total: number;
  /** Rolls worth at least 0.6 more than average ("jokers") and 0.6 less. */
  jokers: number;
  antiJokers: number;
}

export interface LuckSummary {
  sides: [SideLuck, SideLuck];
  /** Your luck minus the bot's, in points. */
  net: number;
}

/** gnubg's thresholds for a very lucky or very unlucky roll. */
export const VERY = 0.6;

/** Luck per side from per-roll luck values (same order as the log). Null when the log can't be measured. */
export function summarizeLuck(log: RollEntry[], luck: number[] | undefined): LuckSummary | null {
  if (!luck || luck.length !== log.length || luck.some((x) => !Number.isFinite(x))) return null;
  const sides: [SideLuck, SideLuck] = [
    { total: 0, jokers: 0, antiJokers: 0 },
    { total: 0, jokers: 0, antiJokers: 0 },
  ];
  log.forEach((r, i) => {
    const s = sides[r.by];
    s.total += luck[i] * (r.cv ?? 1);
    if (luck[i] >= VERY) s.jokers++;
    if (luck[i] <= -VERY) s.antiJokers++;
  });
  return { sides, net: sides[0].total - sides[1].total };
}

/** Whether every roll carries the position it was rolled in (games from before this was logged don't). */
export const canMeasure = (log: RollEntry[]) => log.length > 0 && log.every((r) => typeof r.pid === 'string');

/** Per-roll luck for a whole log. `bestAfter(pid, by, cubeOwner)` builds the equity function for one position. */
export function logLuck(log: RollEntry[], bestAfter: (pid: string, by: Player, cubeOwner: Player | null) => BestAfter): number[] {
  return log.map((r) => rollLuck(bestAfter(r.pid!, r.by, r.co ?? null), r.d, !!r.open));
}

/** Plain words for a luck total in points. */
export function luckWord(x: number): string {
  if (x >= 1) return 'very lucky';
  if (x >= 0.3) return 'lucky';
  if (x <= -1) return 'very unlucky';
  if (x <= -0.3) return 'unlucky';
  return 'about even';
}
