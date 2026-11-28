import { describe, expect, it } from 'vitest';
import {
  addCoins,
  canLoan,
  champOpponent,
  enterChamp,
  exportCode,
  finishChampMatch,
  importCode,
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
});
