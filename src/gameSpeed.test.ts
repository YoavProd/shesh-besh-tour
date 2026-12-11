import { describe, expect, it } from 'vitest';
import { newProfile, loadProfile } from './economy';
import { scaleMs, scaleReadMs, speedFactor, toSpeed } from './gameSpeed';

describe('gameSpeed', () => {
  it('normal keeps the exact timing', () => {
    for (const ms of [1, 90, 250, 700, 1600]) expect(scaleMs(ms, 'normal')).toBe(ms);
  });
  it('quick shortens and relaxed lengthens', () => {
    expect(scaleMs(700, 'quick')).toBe(350);
    expect(scaleMs(700, 'relaxed')).toBe(1050);
  });
  it('clamps: zero and bad input stay safe, tiny stays positive', () => {
    expect(scaleMs(0, 'quick')).toBe(0);
    expect(scaleMs(-5, 'relaxed')).toBe(0);
    expect(scaleMs(NaN, 'normal')).toBe(0);
    expect(scaleMs(1, 'quick')).toBe(1);
  });
  it('read pauses: Quick keeps messages up for a second, others as scaled, never longer than the original', () => {
    expect(scaleReadMs(1600, 'quick')).toBe(1000);
    expect(scaleReadMs(1200, 'quick')).toBe(1000);
    expect(scaleReadMs(600, 'quick')).toBe(600);
    expect(scaleReadMs(1600, 'normal')).toBe(1600);
    expect(scaleReadMs(1200, 'relaxed')).toBe(1800);
    expect(scaleReadMs(0, 'quick')).toBe(0);
  });
  it('unknown speed falls back to normal', () => {
    expect(toSpeed(undefined)).toBe('normal');
    expect(toSpeed('turbo')).toBe('normal');
    expect(speedFactor(null)).toBe(1);
    expect(scaleMs(500, 'turbo')).toBe(500);
  });
  it('new profiles default to normal; old saves without the field load as normal', () => {
    expect(newProfile().gameSpeed).toBe('normal');
    const { gameSpeed: _drop, ...old } = newProfile();
    (globalThis as any).localStorage = { getItem: () => JSON.stringify(old), setItem: () => {} };
    expect(toSpeed(loadProfile().gameSpeed)).toBe('normal');
  });
});
