import { describe, expect, it } from 'vitest';
import { checkerLoss, luckPos, missCount, prFrom, resultLine, signed2, worstMove } from './resultCard';
import type { ReviewEntry } from './review';

const base = { myPr: 5, botPr: 5, luck: 0, worstMove: null };

describe('resultLine', () => {
  it('credits a better-played win against rough dice', () => {
    expect(resultLine({ ...base, won: true, myPr: 4, botPr: 9, luck: -0.8 })).toBe('You played better and won despite rough dice.');
  });
  it('credits a better-played win with ordinary dice', () => {
    expect(resultLine({ ...base, won: true, myPr: 4, botPr: 9 })).toBe('You played better and earned the win.');
  });
  it('says when the dice won it', () => {
    expect(resultLine({ ...base, won: true, myPr: 12, botPr: 5, luck: 1.1 })).toMatch(/thanks to the dice/);
    expect(resultLine({ ...base, won: true, luck: 0.6 })).toMatch(/dice decided a close game/);
  });
  it('says when you played better but were out-rolled', () => {
    expect(resultLine({ ...base, won: false, myPr: 3, botPr: 8, luck: -1.2 })).toBe('You played better but were out-rolled.');
  });
  it('says the mistakes cost a lucky game', () => {
    expect(resultLine({ ...base, won: false, myPr: 14, botPr: 6, luck: 0.9 })).toMatch(/mistakes cost the game/);
  });
  it('calls an even game a close one', () => {
    expect(resultLine({ ...base, won: false })).toBe('You lost a close one.');
    expect(resultLine({ ...base, won: false, luck: -0.5 })).toBe('You lost a close one to the dice.');
    expect(resultLine({ ...base, won: true })).toBe('A close game, and you came out on top.');
  });
  it('blames the play when the bot played cleaner', () => {
    expect(resultLine({ ...base, won: false, myPr: 15, botPr: 4 })).toBe('The bot played the cleaner game.');
  });
  it('never mentions dice it could not measure', () => {
    for (const won of [true, false])
      for (const [myPr, botPr] of [[3, 9], [9, 3], [5, 5], [null, null]] as const)
        expect(resultLine({ won, myPr, botPr, luck: null, worstMove: null })).not.toMatch(/dice|rolled/);
  });
  it('names the biggest miss', () => {
    expect(resultLine({ ...base, won: true, worstMove: 14 })).toMatch(/Your biggest miss was on move 14\.$/);
  });
  it('has 6 to 8 distinct sentences without the miss', () => {
    const seen = new Set<string>();
    for (const won of [true, false])
      for (const [myPr, botPr] of [[2, 10], [10, 2], [5, 5]])
        for (const luck of [-1, 0, 1, null]) seen.add(resultLine({ won, myPr, botPr, luck, worstMove: null }));
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });
});

const mv = (loss: number, alts = 2): ReviewEntry =>
  ({ kind: 'move', loss, alts: Array.from({ length: alts }, () => ({ moves: [], equity: 0, probs: [0, 0, 0, 0, 0] })) }) as unknown as ReviewEntry;
const cube = (loss: number): ReviewEntry => ({ kind: 'cube', loss }) as unknown as ReviewEntry;

describe('card helpers', () => {
  it('finds the move number of the biggest checker-play miss, counting checker plays only', () => {
    expect(worstMove([mv(0), cube(0.3), mv(0.1), mv(0.2), mv(0.01)])).toBe(3);
    expect(worstMove([mv(0.05), mv(0)])).toBeNull();
  });
  it('counts drillable misses at the drill threshold', () => {
    expect(missCount([mv(0.08), mv(0.079), cube(0.2)])).toBe(2);
  });
  it('sums rated checker loss, skipping forced plays and cube decisions', () => {
    const [sum, n] = checkerLoss([mv(0.1), mv(0.5, 1), cube(0.4), mv(0.02)]);
    expect(sum).toBeCloseTo(0.12, 12);
    expect(n).toBe(2);
    expect(prFrom(0.12, 2)).toBeCloseTo(30);
    expect(prFrom(0, 0)).toBeNull();
  });
  it('places the luck marker centred on zero and clamps it', () => {
    expect(luckPos(0)).toBe(0.5);
    expect(luckPos(1)).toBe(0.75);
    expect(luckPos(-9)).toBe(0);
    expect(signed2(-0.214)).toBe('−0.21');
    expect(signed2(0.001)).toBe('0.00');
  });
});

import { luckChances, prWord } from './resultCard';

describe('plain-language result numbers', () => {
  it('reads luck as winning chances', () => {
    expect(luckChances(0.21)).toBe('+11%');
    expect(luckChances(-0.4)).toBe('−20%');
    expect(luckChances(0.004)).toBe('0%');
  });
  it('names a PR', () => {
    expect([prWord(3), prWord(8), prWord(12), prWord(20), prWord(40)]).toEqual(['expert', 'strong', 'good', 'fair', 'learning']);
  });
});
