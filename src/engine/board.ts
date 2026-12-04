/**
 * Board model.
 *
 * `points[i]` holds the checkers on absolute point i (0..23):
 *   positive = player 0 (the human, light checkers), negative = player 1 (dark).
 * Player 0 moves from index 23 down to 0 and bears off below 0; home is 0..5.
 * Player 1 moves from index 0 up to 23 and bears off above 23; home is 18..23.
 *
 * Moves use each player's own "pip" coordinate: 1..24 on the board,
 * 25 = the bar, 0 = borne off. Pip 1 is the deepest point of the player's home.
 */
export type Player = 0 | 1;

export interface Position {
  points: number[];
  bar: [number, number];
  off: [number, number];
}

export interface Move {
  from: number; // 25 = bar
  to: number; // 0 = off
  die: number;
  hit: boolean;
}

export const BAR = 25;
export const OFF = 0;
export const CHECKERS = 15;

export const other = (p: Player): Player => (p === 0 ? 1 : 0);

/** Absolute index (0..23) for a player's pip (1..24). */
export const toIndex = (p: Player, pip: number): number => (p === 0 ? pip - 1 : 24 - pip);
/** A player's pip (1..24) for an absolute index (0..23). */
export const toPip = (p: Player, index: number): number => (p === 0 ? index + 1 : 24 - index);

export function initialPosition(): Position {
  const points = new Array(24).fill(0);
  // Standard setup in player-0 pips: 24×2, 13×5, 8×3, 6×5. Mirror for player 1.
  const setup: [number, number][] = [
    [24, 2],
    [13, 5],
    [8, 3],
    [6, 5],
  ];
  for (const [pip, n] of setup) {
    points[toIndex(0, pip)] += n;
    points[toIndex(1, pip)] -= n;
  }
  return { points, bar: [0, 0], off: [0, 0] };
}

export function clonePosition(s: Position): Position {
  return { points: s.points.slice(), bar: [s.bar[0], s.bar[1]], off: [s.off[0], s.off[1]] };
}

/** Player p's checkers at p's pip (1..24, or 25 for the bar). */
export function own(s: Position, p: Player, pip: number): number {
  if (pip === BAR) return s.bar[p];
  const v = s.points[toIndex(p, pip)];
  return p === 0 ? Math.max(v, 0) : Math.max(-v, 0);
}

/** Opponent checkers sitting at player p's pip (1..24). */
export function enemy(s: Position, p: Player, pip: number): number {
  const v = s.points[toIndex(p, pip)];
  return p === 0 ? Math.max(-v, 0) : Math.max(v, 0);
}

export function allHome(s: Position, p: Player): boolean {
  if (s.bar[p] > 0) return false;
  for (let pip = 7; pip <= 24; pip++) if (own(s, p, pip) > 0) return false;
  return true;
}

export function pipCount(s: Position, p: Player): number {
  let total = s.bar[p] * 25;
  for (let pip = 1; pip <= 24; pip++) total += own(s, p, pip) * pip;
  return total;
}

export function positionKey(s: Position): string {
  return s.points.join(',') + '|' + s.bar.join(',') + '|' + s.off.join(',');
}

/** Whether player p may move one checker from `from` using die `d` (rules for a single step). */
export function canStep(s: Position, p: Player, from: number, d: number): boolean {
  if (s.bar[p] > 0 && from !== BAR) return false;
  if (own(s, p, from) === 0) return false;
  const to = from - d;
  if (to >= 1) return enemy(s, p, to) <= 1;
  // Bearing off.
  if (!allHome(s, p)) return false;
  if (to === 0) return true;
  // Overshoot: only allowed from the highest occupied point.
  for (let pip = from + 1; pip <= 6; pip++) if (own(s, p, pip) > 0) return false;
  return true;
}

/** On the bar with every entry point held: no roll can move, so the turn can be skipped without throwing the dice. */
export const closedOut = (s: Position, p: Player): boolean => s.bar[p] > 0 && [1, 2, 3, 4, 5, 6].every((d) => !canStep(s, p, BAR, d));

/** Apply a legal single step; returns a new position and the move record. */
export function applyStep(s: Position, p: Player, from: number, d: number): { pos: Position; move: Move } {
  const n = clonePosition(s);
  const sign = p === 0 ? 1 : -1;
  if (from === BAR) n.bar[p]--;
  else n.points[toIndex(p, from)] -= sign;
  const to = Math.max(from - d, 0);
  let hit = false;
  if (to === OFF) {
    n.off[p]++;
  } else {
    const i = toIndex(p, to);
    if (enemy(n, p, to) === 1) {
      hit = true;
      n.points[i] = 0;
      n.bar[other(p)]++;
    }
    n.points[i] += sign;
  }
  return { pos: n, move: { from, to, die: d, hit } };
}
