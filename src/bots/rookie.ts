import { own, Player, Position } from '../engine/board';
import { legalPlays, Play, uniquePlays } from '../engine/moves';
import type { Rng } from '../engine/game';

/** Single checkers player p leaves where the opponent could hit them. */
export function blots(s: Position, p: Player): number {
  let n = 0;
  for (let pip = 1; pip <= 24; pip++) if (own(s, p, pip) === 1) n++;
  return n;
}

/** Rookie: plays mostly at random, with a mild dislike of leaving blots and a liking for hits. */
export function rookiePlay(s: Position, p: Player, dice: [number, number], rng: Rng = Math.random): Play {
  const plays = uniquePlays(legalPlays(s, p, dice));
  let best = plays[0];
  let bestScore = -Infinity;
  for (const pl of plays) {
    const hits = pl.moves.filter((m) => m.hit).length;
    const score = rng() * 3 - blots(pl.result, p) * 0.6 + hits * 0.8 + pl.result.off[p] * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = pl;
    }
  }
  return best;
}
