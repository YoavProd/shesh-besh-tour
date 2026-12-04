import { describe, expect, it } from 'vitest';
import { DICE_VERSION, DiceSource, makeRng, makeSeed } from './dice';

const take = (s: DiceSource, n: number) => Array.from({ length: n }, () => s.roll());

describe('dice', () => {
  it('makeSeed: 12 lowercase hex chars, fresh each time', () => {
    const a = makeSeed();
    expect(a).toMatch(/^[0-9a-f]{12}$/);
    expect(makeSeed()).not.toBe(a);
  });

  it('same_seed_same_sequence (pinned: bump DICE_VERSION if this changes)', () => {
    expect(DICE_VERSION).toBe(1);
    const run = take(new DiceSource('0123456789ab'), 20);
    expect(take(new DiceSource('0123456789ab'), 20)).toEqual(run);
    expect(run).toEqual(PINNED);
    expect(makeRng('0123456789ab')()).toBeCloseTo(PINNED_FIRST_FLOAT, 12);
  });

  it('different_seed_different_sequence', () => {
    expect(take(new DiceSource('0123456789ab'), 20)).not.toEqual(take(new DiceSource('0123456789ac'), 20));
  });

  it('resume_continues_sequence', () => {
    const full = new DiceSource('aaaaaaaaaaaa');
    const all = take(full, 12);
    const part = new DiceSource('aaaaaaaaaaaa');
    take(part, 5);
    const resumed = new DiceSource('aaaaaaaaaaaa', part.used);
    expect(Array.from({ length: 7 }, () => resumed.roll())).toEqual(all.slice(5));
    expect(resumed.used).toBe(full.used);
  });

  it('resume_continues_sequence after an opening roll that tied', () => {
    // find a seed whose opening roll needs more than one attempt
    let seed = '';
    for (let i = 0; i < 500 && !seed; i++) {
      const s = i.toString(16).padStart(12, '0');
      const d = new DiceSource(s);
      d.opening();
      if (d.used > 2) seed = s;
    }
    expect(seed).not.toBe('');
    const full = new DiceSource(seed);
    full.opening();
    const after = take(full, 6);
    const part = new DiceSource(seed);
    part.opening();
    expect(part.used).toBeGreaterThan(2);
    expect(part.used % 2).toBe(0);
    const resumed = new DiceSource(seed, part.used);
    expect(take(resumed, 6)).toEqual(after);
  });

  it('opening_never_ties_and_is_seeded', () => {
    for (let i = 0; i < 300; i++) {
      const s = i.toString(16).padStart(12, '0');
      const o = new DiceSource(s).opening();
      expect(o.dice[0]).not.toBe(o.dice[1]);
      expect(o.first).toBe(o.dice[0] > o.dice[1] ? 0 : 1);
      expect(new DiceSource(s).opening()).toEqual(o);
    }
  });

  it('fairness smoke: 36,000 rolls, every roll type within 10% of expectation', () => {
    const src = new DiceSource('fa1r5eed0001');
    const n = 36000;
    const counts = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const [a, b] = src.roll();
      const k = `${Math.max(a, b)}${Math.min(a, b)}`;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    expect(counts.size).toBe(21);
    for (const [k, c] of counts) {
      const expected = k[0] === k[1] ? n / 36 : n / 18;
      expect(Math.abs(c - expected) / expected, k).toBeLessThan(0.1);
    }
  });
});

const PINNED: [number, number][] = [[1,6],[3,5],[1,6],[2,5],[6,3],[1,5],[6,1],[4,1],[2,5],[1,4],[5,2],[1,5],[6,6],[2,1],[4,1],[5,1],[4,6],[2,3],[2,4],[2,2]];
const PINNED_FIRST_FLOAT = 0.12477079057134688;
