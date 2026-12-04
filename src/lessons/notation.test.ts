import { describe, expect, it } from 'vitest';

import { readablePlay, readableText } from './notation';
describe('readable moves', () => {
  it('spells a play with arrows, hits and counts', () => {
    expect(readablePlay('6/5* 8/5')).toBe('6 → 5 (hit), 8 → 5');
    expect(readablePlay('24/18/14*')).toBe('24 → 18 → 14 (hit)');
    expect(readablePlay('8/5(2) 6/off')).toBe('8 → 5 ×2, 6 → off');
    expect(readablePlay('bar/22')).toBe('bar → 22');
  });
  it('rewrites moves inside prose only', () => {
    expect(readableText('It scores +0.78 against 24/20 13/11 and 27 of 36.')).toBe('It scores +0.78 against 24 → 20, 13 → 11 and 27 of 36.');
  });
});
