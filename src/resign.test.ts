import { describe, expect, it } from 'vitest';
import { newCube, newMatch } from './engine/game';
import { botAcceptsResign, botValueOfPlayingOn, flip, gamePoints, Probs, resignOffers } from './resign';

const money = { cube: newCube(), match: newMatch(0) };
const hopeless: Probs = [0.05, 0, 0, 0.6, 0.05]; // human on roll: mostly losing, often a gammon
const even: Probs = [0.5, 0.15, 0.01, 0.15, 0.01];

describe('resign pricing', () => {
  it('prices single, gammon and backgammon at the cube, uncapped in money play', () => {
    expect(resignOffers(money).map((o) => o.points)).toEqual([1, 2, 3]);
    expect(resignOffers({ ...money, cube: { value: 2, owner: 1 } }).map((o) => o.points)).toEqual([2, 4, 6]);
  });

  it('caps at what the bot still needs in a match and collapses equal prices into the cheapest level', () => {
    const m = newMatch(3);
    m.score = [0, 2]; // bot needs 1
    expect(resignOffers({ cube: newCube(), match: m })).toEqual([{ kind: 'single', points: 1 }]);
    m.score = [0, 1]; // bot needs 2
    expect(resignOffers({ cube: newCube(), match: m })).toEqual([
      { kind: 'single', points: 1 },
      { kind: 'gammon', points: 2 },
    ]);
    expect(gamePoints('backgammon', { cube: newCube(), match: m }, 1)).toBe(2);
  });
});

describe('bot decision', () => {
  it('values playing on for the bot, gammons included', () => {
    expect(botValueOfPlayingOn(hopeless, money)).toBeCloseTo(1.55, 2);
    expect(botValueOfPlayingOn(even, money)).toBeCloseTo(0, 2);
    expect(flip(flip(even)).map((x) => +x.toFixed(2))).toEqual(even);
  });

  it('a rational bot plays on for the gammon, takes a gammon resign, and takes any resign in an even game', () => {
    const [single, gammon] = resignOffers(money);
    expect(botAcceptsResign(4, hopeless, single, money)).toBe(false);
    expect(botAcceptsResign(4, hopeless, gammon, money)).toBe(true);
    expect(botAcceptsResign(4, even, single, money)).toBe(true);
  });

  it('weaker bots misjudge by up to their noise band, in both directions', () => {
    const [single] = resignOffers(money); // worth 1 against playing on worth 1.55
    expect(botAcceptsResign(1, hopeless, single, money, () => 0.999)).toBe(true); // lenient
    expect(botAcceptsResign(1, hopeless, single, money, () => 0.001)).toBe(false);
    expect(botAcceptsResign(4, hopeless, single, money, () => 0.999)).toBe(false); // top level never errs
  });

  it('in a match, judges by match equity: a gammon-hungry bot still refuses a single, but not when the gammon is worth no more', () => {
    const m = newMatch(5);
    const ctx = { cube: newCube(), match: m };
    const [single, gammon] = resignOffers(ctx);
    expect(botAcceptsResign(4, hopeless, single, ctx)).toBe(false);
    expect(botAcceptsResign(4, hopeless, gammon, ctx)).toBe(true);
    m.score = [0, 4]; // bot needs 1: gammons are worth nothing extra, so any resign is accepted
    const only = resignOffers(ctx);
    expect(only).toHaveLength(1);
    expect(botAcceptsResign(4, hopeless, only[0], ctx)).toBe(true);
  });
});

import { botResignOffer } from './resign';

describe('bot resigns', () => {
  const money = { cube: { value: 1, owner: null }, match: { length: 0, score: [0, 0], crawford: false, crawfordDone: false } } as unknown as Parameters<typeof botResignOffer>[1];
  it('never resigns a game it can still win', () => {
    expect(botResignOffer([0.02, 0, 0, 0, 0], money)).toBeNull();
    expect(botResignOffer(null, money)).toBeNull();
  });
  it('resigns a plain lost game as a single', () => {
    expect(botResignOffer([0, 0, 0, 0.01, 0], money)).toEqual({ kind: 'single', points: 1 });
  });
  it('resigns a gammon when a gammon is still possible', () => {
    expect(botResignOffer([0, 0, 0, 0.4, 0], money)).toEqual({ kind: 'gammon', points: 2 });
  });
  it('moves up after you refuse, and stops once nothing is left', () => {
    expect(botResignOffer([0, 0, 0, 0.01, 0], money, ['single'])).toEqual({ kind: 'gammon', points: 2 });
    expect(botResignOffer([0, 0, 0, 0.01, 0], money, ['single', 'gammon', 'backgammon'])).toBeNull();
  });
  it('caps at what you still need in a match', () => {
    const m = { ...money, match: { length: 5, score: [4, 0], crawford: false, crawfordDone: true } } as typeof money;
    expect(botResignOffer([0, 0, 0, 0.4, 0], m)).toEqual({ kind: 'gammon', points: 1 });
  });
});
