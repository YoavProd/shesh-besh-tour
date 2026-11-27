import { other, own, pipCount, Player, Position } from '../engine/board';
import type { Cube, MatchState, Rng } from '../engine/game';
import { DEFAULT_MET, MetId, takePoint } from '../engine/met';
import { legalPlays, Play, uniquePlays } from '../engine/moves';

export type Level = 1 | 2 | 3 | 4;

// Of the 36 rolls, how many hit a blot this many pips away (ignoring blocks).
const SHOTS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1];
// Value of owning each of your own points (pip 1..7): the 4/5/bar points matter most.
const POINT_VALUE = [0, 1, 1.5, 2.5, 3, 3.5, 3, 2.5];

/** Deepest checker of p, in p's pips (25 = bar). */
function rearmost(s: Position, p: Player): number {
  if (s.bar[p] > 0) return 25;
  for (let pip = 24; pip >= 1; pip--) if (own(s, p, pip) > 0) return pip;
  return 0;
}

export const inContact = (s: Position, p: Player) => rearmost(s, p) + rearmost(s, other(p)) > 25;

/** Positional score for one side (higher = better for p). */
function sideScore(s: Position, p: Player): number {
  const q = other(p);
  let score = -pipCount(s, p) + s.off[p] * 2 - s.bar[p] * 4;
  let prime = 0;
  let run = 0;
  for (let pip = 1; pip <= 24; pip++) {
    const n = own(s, p, pip);
    if (n >= 2) {
      if (pip <= 7) score += POINT_VALUE[pip] * 2;
      if (pip >= 18) score += 1.5; // an anchor in the opponent's home
      run++;
      prime = Math.max(prime, run);
      score -= Math.max(0, n - 3) * 0.4; // heavy stacks waste checkers
    } else {
      run = 0;
    }
    if (n === 1) {
      // Blot: chance to be hit × pips lost (+ tempo).
      let shots = 0;
      for (let o = 1; o <= 25; o++) {
        const d = o - (25 - pip);
        if (d >= 1 && d <= 24 && own(s, q, o) > 0) shots += SHOTS[d];
      }
      score -= (Math.min(shots, 36) / 36) * (33 - pip) * 0.8;
    }
  }
  return score + Math.pow(prime, 1.5) * 2;
}

/** Static evaluation from p's point of view, in rough pip units. */
export function evaluate(s: Position, p: Player): number {
  const q = other(p);
  if (s.off[p] === 15) return 1000;
  if (s.off[q] === 15) return -1000;
  if (!inContact(s, p)) return pipCount(s, q) - pipCount(s, p) + (s.off[p] - s.off[q]) * 0.5;
  return sideScore(s, p) - sideScore(s, q);
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

/** Rough chance that p wins, with p about to roll. Good enough for cube decisions. */
export function winProb(s: Position, p: Player): number {
  const q = other(p);
  if (!inContact(s, p)) {
    const mine = pipCount(s, p);
    return sigmoid((pipCount(s, q) - mine + 4) / (0.11 * mine + 2));
  }
  return sigmoid(evaluate(s, p) / 18 + 0.1);
}

/** p's expected value after the opponent's best reply, averaged over all 21 rolls. */
function afterReply(s: Position, p: Player): number {
  const q = other(p);
  let total = 0;
  for (let a = 1; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      let best = -Infinity;
      for (const r of uniquePlays(legalPlays(s, q, [a, b]))) best = Math.max(best, evaluate(r.result, q));
      total += (a === b ? 1 : 2) * best;
    }
  }
  return -total / 36;
}

function rookieScore(pl: Play, p: Player, rng: Rng): number {
  let blots = 0;
  for (let pip = 1; pip <= 24; pip++) if (own(pl.result, p, pip) === 1) blots++;
  const hits = pl.moves.filter((m) => m.hit).length;
  return rng() * 3 - blots * 0.6 + hits * 0.8 + pl.result.off[p] * 0.5;
}

/**
 * Rookie: mostly random. Regular: best static evaluation with some noise.
 * Shark: best static evaluation. Grandmaster: looks ahead at the opponent's
 * replies for its top 6 candidates.
 */
export function choosePlay(level: Level, s: Position, p: Player, dice: [number, number], rng: Rng = Math.random): Play {
  const plays = uniquePlays(legalPlays(s, p, dice));
  if (plays.length === 1) return plays[0];
  if (level === 1) return plays.reduce((a, b) => (rookieScore(b, p, rng) > rookieScore(a, p, rng) ? b : a));
  const noise = [0, 0, 18, 3, 0][level];
  const ranked = plays
    .map((pl) => ({ pl, v: evaluate(pl.result, p) + (rng() - 0.5) * noise }))
    .sort((a, b) => b.v - a.v);
  if (level < 4) return ranked[0].pl;
  const top = ranked.slice(0, 6);
  return top.reduce((best, c) => {
    c.v = afterReply(c.pl.result, p);
    return c.v > best.v ? c : best;
  }, { pl: top[0].pl, v: -Infinity }).pl;
}

/** Match context for cube decisions; without it (or in a money game) the money thresholds apply. */
export interface CubeCtx {
  match: MatchState;
  cube: Cube;
  met?: MetId;
}

// Money take point the thresholds below are tuned around; match play shifts them by the MET take point.
const MONEY_TAKE = 0.25;
const shift = (c: CubeCtx | undefined, taker: Player) =>
  c && c.match.length > 0 ? takePoint(c.match, c.cube.value, taker, c.met ?? DEFAULT_MET) - MONEY_TAKE : 0;

/** Whether a bot on roll offers a double. Strong bots don't double when they're "too good" (playing on for a gammon). */
export function botDoubles(level: Level, s: Position, p: Player, ctx?: CubeCtx): boolean {
  const w = winProb(s, p);
  const d = -shift(ctx, other(p)); // a tighter opponent take point means doubling later
  if (level === 1) return false;
  if (level === 2) return w > 0.75 + d;
  if (level === 3) return w > 0.7 + d && w < 0.92;
  return w > 0.68 + d && w < 0.88;
}

/** Whether a bot (player p) takes a double offered by the opponent, who is on roll. */
export function botTakes(level: Level, s: Position, p: Player, takesAll = false, ctx?: CubeCtx): boolean {
  if (takesAll) return true;
  const w = 1 - winProb(s, other(p));
  return w > [0, 0.12, 0.27, 0.24, 0.22][level] + shift(ctx, p);
}
