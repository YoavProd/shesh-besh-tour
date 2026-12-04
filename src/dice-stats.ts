import type { Player } from './engine/board';

export interface RollEntry {
  by: Player;
  d: [number, number];
  /** Position before the roll (gnubg Position ID, roller on roll), for luck. Missing in older games. */
  pid?: string;
  /** Cube value and owner when rolled. */
  cv?: number;
  co?: Player | null;
  /** The opening roll (never a double). */
  open?: boolean;
}

export interface SumBar {
  /** Sum of the two dice, 2..12 (a double counts once, e.g. 3-3 = 6). */
  sum: number;
  count: number;
  /** rolls × ways / 36 */
  expected: number;
}

export interface Matrix {
  /** cells[first die - 1][second die - 1] */
  cells: number[][];
  /** The same for every cell: rolls / 36 */
  expected: number;
}

export interface SideStats {
  rolls: number;
  doubles: number;
  /** rolls / 6 */
  expectedDoubles: number;
  /** Average pips moved per roll (a double counts four times). Expected 49/6 ≈ 8.17. */
  avgPips: number;
  /** Distribution of the sum of the two dice. */
  sums: SumBar[];
  /** How often each ordered pair (first die, second die) came up. */
  matrix: Matrix;
}

export const EXPECTED_PIPS = 49 / 6;

const WAYS = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]; // ways to make 2..12 out of 36

function side(log: RollEntry[]): SideStats {
  const sums = new Array(11).fill(0);
  const cells = Array.from({ length: 6 }, () => new Array(6).fill(0));
  let doubles = 0;
  let pips = 0;
  for (const { d } of log) {
    sums[d[0] + d[1] - 2]++;
    cells[d[0] - 1][d[1] - 1]++;
    if (d[0] === d[1]) doubles++;
    pips += d[0] === d[1] ? d[0] * 4 : d[0] + d[1];
  }
  return {
    rolls: log.length,
    doubles,
    expectedDoubles: log.length / 6,
    avgPips: log.length ? pips / log.length : 0,
    sums: sums.map((count, i) => ({ sum: i + 2, count, expected: (log.length * WAYS[i]) / 36 })),
    matrix: { cells, expected: log.length / 36 },
  };
}

/** Per-side dice statistics (index 0 = you, 1 = the bot) from a game's roll log. */
export const diceStats = (log: RollEntry[]): [SideStats, SideStats] => [side(log.filter((r) => r.by === 0)), side(log.filter((r) => r.by === 1))];
