import { describe, expect, it } from 'vitest';
import {
  addCoins,
  canLoan,
  champOpponent,
  enterChamp,
  exportCode,
  finishChampMatch,
  hintPrice,
  importCode,
  loadProfile,
  newGame,
  recordGame,
  newProfile,
  prizes,
  takeLoan,
  TIERS,
} from './economy';

describe('economy', () => {
  it('never goes below zero and keeps tables unlocked', () => {
    let p = addCoins(newProfile(), 1500); // 2500
    expect(p.unlocked).toContain('club');
    p = addCoins(p, -99999);
    expect(p.coins).toBe(0);
    expect(p.unlocked).toContain('club');
  });

  it('offers a loan once a day when broke', () => {
    let p = addCoins(newProfile(), -990);
    expect(canLoan(p, 1e12)).toBe(true);
    p = takeLoan(p, 1e12);
    expect(p.coins).toBe(510);
    expect(canLoan(addCoins(p, -500), 1e12 + 1000)).toBe(false);
  });

  it('runs a championship to the title and unlocks the next tier', () => {
    const local = TIERS[0];
    let p = enterChamp(newProfile(), local);
    expect(p.coins).toBe(900);
    expect(p.champ!.rounds[0]).toHaveLength(8);
    expect(p.champ!.rounds[0]).toContain(champOpponent(p.champ!));
    for (let r = 0; r < 3; r++) p = finishChampMatch(p, true).profile;
    expect(p.champ!.result).toBe('champion');
    expect(p.coins).toBe(900 + prizes(local).first);
    expect(p.stats.coinsEarned).toBe(prizes(local).first);
    expect(p.stats.titles[local.id]).toBe(1);
    expect(p.unlocked).toContain('national');
  });

  it('pays the runner-up and eliminates early losers', () => {
    let p = enterChamp(newProfile(), TIERS[0]);
    p = finishChampMatch(p, false).profile;
    expect(p.champ!.result).toBe('out');
    let q = enterChamp(newProfile(), TIERS[0]);
    q = finishChampMatch(q, true).profile;
    q = finishChampMatch(q, true).profile;
    q = finishChampMatch(q, false).profile;
    expect(q.champ!.result).toBe('runnerUp');
    expect(q.coins).toBe(900 + prizes(TIERS[0]).second);
  });

  it('counts coins earned from table wins and prizes, and copes with saves from before it was tracked', () => {
    let p = recordGame(newProfile(), 'rosa', true, 'single', 40);
    p = recordGame(p, 'rosa', false, 'single', 0);
    expect(p.stats.coinsEarned).toBe(40);
    const old = { ...newProfile(), stats: { games: 2, wins: 1, gammons: 0, biggestWin: 40, vsBot: {}, titles: {} } };
    expect(recordGame(old, 'rosa', true, 'single', 25).stats.coinsEarned).toBe(25);
    expect(finishChampMatch(enterChamp(old, TIERS[0]), false).profile.stats.coinsEarned).toBe(0);
  });

  it('round-trips a backup code and rejects junk', () => {
    const p = addCoins(newProfile(), 1234);
    expect(importCode(exportCode(p))!.coins).toBe(2234);
    expect(importCode('not a code')).toBeNull();
  });

  it('defaults the turn commit mode to auto, including for backups made before the setting', () => {
    expect(newProfile().commit).toBe('auto');
    const { commit: _drop, ...old } = newProfile();
    expect(importCode(exportCode(old as never))!.commit).toBe('auto');
    expect(importCode(exportCode({ ...newProfile(), commit: 'confirm' }))!.commit).toBe('confirm');
  });

  it('keeps hints free unless the player opts into the hint tax, and defaults the new settings for old backups', () => {
    const table = { type: 'table', id: 'cafe' } as const;
    expect(hintPrice(table, undefined)).toBe(0);
    expect(hintPrice({ type: 'champ' }, 'local')).toBe(0);
    expect(hintPrice(table, undefined, true)).toBeGreaterThan(0);
    expect(hintPrice({ type: 'champ' }, 'local', true)).toBe(5);
    expect(hintPrice({ type: 'train', level: 2 }, undefined, true)).toBe(0);
    const { competition: _a, hintTax: _b, trainLength: _c, hidePips: _d, ...old } = newProfile();
    const p = importCode(exportCode(old as never))!;
    expect([p.competition, p.hintTax, p.trainLength, p.hidePips]).toEqual([false, false, 0, true]);
  });
});

describe('verifiable dice saves', () => {
  const g = globalThis as { localStorage?: unknown };

  it('old_save_without_seed_loads', () => {
    const old = JSON.parse(JSON.stringify(newProfile()));
    const game = { ...newGame({ type: 'train', level: 2 }, 'x', 0), fresh: false, dice: [3, 5], toAct: 0 } as Record<string, unknown>;
    delete game.seed;
    delete game.diceVersion;
    delete game.used;
    delete game.rollLog;
    old.game = game;
    g.localStorage = { getItem: () => JSON.stringify(old), setItem: () => {} };
    const p = loadProfile();
    expect(p.game!.seed).toMatch(/^[0-9a-f]{12}$/);
    expect(p.game!.used).toBe(0);
    expect(p.game!.rollLog).toEqual([]);
    expect(p.game!.dice).toEqual([3, 5]);
    // and through a backup code
    expect(importCode(exportCode({ ...p, game: { ...p.game!, seed: undefined as never } }))!.game!.seed).toMatch(/^[0-9a-f]{12}$/);
    delete g.localStorage;
  });

  it('newGame keeps a given seed (replay) and draws a fresh one otherwise', () => {
    const a = newGame({ type: 'train', level: 2 }, 'x', 0, 'abcabcabcabc');
    expect(a.seed).toBe('abcabcabcabc');
    expect(newGame({ type: 'train', level: 2 }, 'x', 0).seed).not.toBe(newGame({ type: 'train', level: 2 }, 'x', 0).seed);
  });
});
