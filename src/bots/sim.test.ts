import { describe, expect, it } from 'vitest';
import { CHECKERS, initialPosition, other, own, Player, Position, positionKey } from '../engine/board';
import { gameResult, openingRoll, rollDice } from '../engine/game';
import { legalPlays } from '../engine/moves';
import { choosePlay, Level } from './index';

/** Small seeded RNG so results are reproducible. */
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

/** Play one game; returns the winner. With `check`, verifies every move is legal. */
function playGame(a: Level, b: Level, rng: () => number, check = false): Player {
  let s = initialPosition();
  let { first: turn, dice } = openingRoll(rng);
  for (let plies = 0; plies < 2000; plies++) {
    const play = choosePlay(turn === 0 ? a : b, s, turn, dice, rng);
    if (check) {
      const legal = new Set(legalPlays(s, turn, dice).map((pl) => positionKey(pl.result)));
      expect(legal.has(positionKey(play.result))).toBe(true);
      for (const p of [0, 1] as Player[]) expect(checkerTotal(play.result, p)).toBe(CHECKERS);
    }
    s = play.result;
    const res = gameResult(s);
    if (res) return res.winner;
    turn = other(turn);
    dice = rollDice(rng);
  }
  throw new Error('game did not finish');
}

const winRate = (a: Level, b: Level, games: number, seed: number) => {
  const rng = mulberry32(seed);
  let w = 0;
  for (let g = 0; g < games; g++) if (playGame(a, b, rng) === 0) w++;
  return w / games;
};

describe('bots', () => {
  it('every level plays only legal moves to the end', () => {
    const rng = mulberry32(42);
    for (const lv of [1, 2, 3, 4] as Level[]) for (let g = 0; g < 10; g++) playGame(lv, 1, rng, true);
  });

  it('each level beats the one below', () => {
    expect(winRate(2, 1, 200, 1)).toBeGreaterThan(0.85);
    expect(winRate(3, 2, 160, 2)).toBeGreaterThan(0.55);
    expect(winRate(4, 3, 160, 3)).toBeGreaterThan(0.55);
  }, 120_000);
});
