import { describe, expect, it } from 'vitest';
import { lengthLabel, startLabel } from './SetupSheet';

describe('setup sheet labels', () => {
  it('names the length', () => {
    expect(lengthLabel(0)).toBe('Money game');
    expect(lengthLabel(5)).toBe('5-point match');
  });
  it('training start is free, table start names the stake', () => {
    expect(startLabel('train', 5)).toBe('Start 5-point match');
    expect(startLabel('train', 0)).toBe('Start money game');
    expect(startLabel('table', 0, 250)).toMatch(/^Sit down · 250 a point$/);
  });
});
