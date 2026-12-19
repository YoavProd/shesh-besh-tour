import { describe, expect, it } from 'vitest';
import { lengthLabel, nextTable, startLabel } from './SetupSheet';
import { setupSummary } from './Lobby';

describe('setup sheet labels', () => {
  it('names the length', () => {
    expect(lengthLabel(0)).toBe('Single game');
    expect(lengthLabel(5)).toBe('5-point match');
  });
  it('training start is free, table start names the stake', () => {
    expect(startLabel('train', 5)).toBe('Start 5-point match');
    expect(startLabel('train', 0)).toBe('Start single game');
    expect(startLabel('table', 0, 250)).toMatch(/^Sit down · 250 a point$/);
  });
  it('finds the next locked table', () => {
    expect(nextTable(['cafe', 'local'])?.id).toBe('club');
  });
});

describe('play card summary', () => {
  it('training says the mode, the bot and that it is free', () => {
    const s = setupSummary({ kind: 'train', level: 3 }, 5);
    expect(s).toMatchObject({ tag: 'Training match', who: 'Shark', go: 'Play again' });
    expect(s.specs).toEqual(['5-point match', 'Free']);
  });
  it('competitive names the table and its stake', () => {
    const s = setupSummary({ kind: 'table', id: 'cafe' }, 5);
    expect(s.tag).toBe('Competitive · Café');
    expect(s.specs[1]).toMatch(/^10 coins a point$/);
  });
});
