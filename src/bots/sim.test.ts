import { describe, expect, it } from 'vitest';
import { CHECKERS, initialPosition, other, own, Player, Position, positionKey } from '../engine/board';
import { gameResult, openingRoll, rollDice } from '../engine/game';
import { legalPlays } from '../engine/moves';
import { rookiePlay } from './rookie';

/** Small seeded RNG so failures can be reproduced. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function checkerTotal(s: Position, p: Player) {
  let n = s.bar[p] + s.off[p];
  for (let pip = 1; pip <= 24; pip++) n += own(s, p, pip);
  return n;
}

describe('bot vs bot simulation', () => {
  it('plays 300 Rookie games to completion with only legal moves', () => {
    const rng = mulberry32(42);
    const kinds = { single: 0, gammon: 0, backgammon: 0 };
    for (let g = 0; g < 300; g++) {
      let s = initialPosition();
      let { first: turn, dice } = openingRoll(rng);
      let plies = 0;
      for (;;) {
        const legal = new Set(legalPlays(s, turn, dice).map((pl) => positionKey(pl.result)));
        const play = rookiePlay(s, turn, dice, rng);
        expect(legal.has(positionKey(play.result))).toBe(true);
        s = play.result;
        for (const p of [0, 1] as Player[]) expect(checkerTotal(s, p)).toBe(CHECKERS);
        const res = gameResult(s);
        if (res) {
          kinds[res.kind]++;
          break;
        }
        turn = other(turn);
        dice = rollDice(rng);
        expect(++plies).toBeLessThan(2000);
      }
    }
    expect(kinds.single).toBeGreaterThan(0);
    expect(kinds.gammon).toBeGreaterThan(0);
  });
});
