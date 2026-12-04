import type { Player } from './engine/board';

export interface RollEntry {
  by: Player;
  d: [number, number];
}

export interface HistBar {
  /** Higher die then lower die, e.g. '61'. */
  key: string;
  a: number;
  b: number;
  count: number;
}

export interface SideStats {
  rolls: number;
  doubles: number;
  /** rolls / 6 */
  expectedDoubles: number;
  /** Average pips moved per roll (a double counts four times). Expected 49/6 ≈ 8.17. */
  avgPips: number;
  /** The 21 distinct rolls. */
  histogram: HistBar[];
}

export const EXPECTED_PIPS = 49 / 6;

export const rollKey = (x: number, y: number) => `${Math.max(x, y)}${Math.min(x, y)}`;

export const ROLL_KEYS: { key: string; a: number; b: number }[] = [];
for (let a = 1; a <= 6; a++) for (let b = 1; b <= a; b++) ROLL_KEYS.push({ key: `${a}${b}`, a, b });

function side(log: RollEntry[]): SideStats {
  const counts = new Map<string, number>();
  let doubles = 0;
  let pips = 0;
  for (const { d } of log) {
    counts.set(rollKey(d[0], d[1]), (counts.get(rollKey(d[0], d[1])) ?? 0) + 1);
    if (d[0] === d[1]) doubles++;
    pips += d[0] === d[1] ? d[0] * 4 : d[0] + d[1];
  }
  return {
    rolls: log.length,
    doubles,
    expectedDoubles: log.length / 6,
    avgPips: log.length ? pips / log.length : 0,
    histogram: ROLL_KEYS.map((k) => ({ ...k, count: counts.get(k.key) ?? 0 })),
  };
}

/** Per-side dice statistics (index 0 = you, 1 = the bot) from a game's roll log. */
export const diceStats = (log: RollEntry[]): [SideStats, SideStats] => [side(log.filter((r) => r.by === 0)), side(log.filter((r) => r.by === 1))];
