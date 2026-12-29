import { describe, expect, it } from 'vitest';
import { TERMS, termsIn } from './terms';

describe('the glossary', () => {
  it('has unique keys, and words and a plain explanation for each', () => {
    expect(new Set(TERMS.map((t) => t.key)).size).toBe(TERMS.length);
    for (const t of TERMS) {
      expect(t.forms.length, t.key).toBeGreaterThan(0);
      expect(t.plain.trim(), t.key).not.toBe('');
      expect(termsIn(t.forms[0]), t.key).toContain(t.key);
    }
  });

  it('finds words, plurals and marked first uses', () => {
    expect(termsIn('You hit their blot and make your 5 point')).toEqual(['blot']);
    expect(termsIn('Two anchors hold')).toEqual(['anchor']);
    expect(termsIn('This is an _anchor_: a pair')).toEqual(['anchor']);
    expect(termsIn('Your BAR POINT')).toEqual(['bar-point']);
  });

  it('does not take doubles (the dice) for a double of the cube', () => {
    expect(termsIn('Doubles are the best opening replies')).toEqual([]);
    expect(termsIn('They double')).toEqual(['double']);
  });

  it('tells direct and indirect shots apart', () => {
    expect(termsIn('an indirect shot')).toEqual(['shot', 'indirect-shot']);
    expect(termsIn('two direct shots')).toEqual(['shot', 'direct-shot']);
  });

  it('ignores moves and dice', () => {
    expect(termsIn('13/7* 8/7 with 6-1, or 8/5(2) and bar/22')).toEqual([]);
  });

  it('matches whole words only', () => {
    expect(termsIn('a passenger on the embraced gapless racetrack')).toEqual([]);
  });
});
