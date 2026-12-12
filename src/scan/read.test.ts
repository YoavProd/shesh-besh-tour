import { describe, expect, it } from 'vitest';
import { initialPosition } from '../engine/board';
import { BoardRead, borneOff, nudge, parseRead, problems, slotPip, startingRead, toPosition } from './read';

describe('board photo read', () => {
  it('maps the standard starting layout onto the game position, whichever colour you are', () => {
    const light = toPosition(startingRead(), 'light', 'br');
    expect(light).toEqual(initialPosition());
    // Play the dark checkers from the same photo: the same board with the colours swapped (you are still positive).
    const dark = toPosition(startingRead(), 'dark', 'br');
    expect(dark.points).toEqual(initialPosition().points.map((v) => -v));
  });

  it('puts your pip 1 in the corner you name, and 24 diagonally across', () => {
    expect(slotPip('br', 'bottom', 11)).toBe(1);
    expect(slotPip('br', 'top', 11)).toBe(24);
    expect(slotPip('bl', 'bottom', 0)).toBe(1);
    expect(slotPip('bl', 'top', 0)).toBe(24);
    expect(slotPip('tr', 'top', 11)).toBe(1);
    expect(slotPip('tr', 'bottom', 11)).toBe(24);
    expect(slotPip('tl', 'top', 0)).toBe(1);
    expect(slotPip('tl', 'bottom', 0)).toBe(24);
  });

  it('every slot is a different pip for every corner', () => {
    for (const corner of ['br', 'bl', 'tr', 'tl'] as const) {
      const pips = new Set<number>();
      for (const row of ['top', 'bottom'] as const) for (let c = 0; c < 12; c++) pips.add(slotPip(corner, row, c));
      expect(pips.size).toBe(24);
    }
  });

  it('turning the photo half way round and naming the opposite corner gives the same position', () => {
    const r = startingRead();
    const turned: BoardRead = { ...r, top: [...r.bottom].reverse(), bottom: [...r.top].reverse() };
    expect(toPosition(turned, 'light', 'tl')).toEqual(toPosition(r, 'light', 'br'));
  });

  it('counts the checkers that are off the board as borne off, and flags a side with too many', () => {
    const r = startingRead();
    r.bottom[6] = 2; // three of the checkers on the 6 point have been borne off
    r.top[0] = 3; // and two from the 13 point
    const p = toPosition(r, 'light', 'br');
    expect(p.off[0]).toBe(borneOff(r).light);
    expect(problems(r)).toEqual([]);
    r.bottom[1] = 9;
    expect(problems(r)[0]).toMatch(/Light has/);
  });

  it('puts the bar in the right hands', () => {
    const r = { ...startingRead(), bar: { light: 1, dark: 2 } };
    r.bottom[11] = 4;
    expect(toPosition(r, 'light', 'br').bar).toEqual([1, 2]);
    expect(toPosition(r, 'dark', 'br').bar).toEqual([2, 1]);
  });

  it('nudges a point by one checker and swaps colours cleanly', () => {
    expect(nudge(0, 'light', 1)).toBe(1);
    expect(nudge(3, 'light', -1)).toBe(2);
    expect(nudge(2, 'dark', 1)).toBe(-1);
    expect(nudge(-2, 'light', 1)).toBe(1);
    expect(nudge(-2, 'dark', -1)).toBe(-1);
    expect(nudge(0, 'light', -1)).toBe(0);
    expect(nudge(15, 'light', 1)).toBe(15);
  });

  it('accepts a well-formed read and refuses a malformed one', () => {
    expect(parseRead({ top: new Array(12).fill(0), bottom: new Array(12).fill(0), bar: { light: 1, dark: 0 }, confidence: 'high' })?.bar.light).toBe(1);
    expect(parseRead({ top: [1, 2], bottom: [], bar: {} })).toBeNull();
    expect(parseRead(null)).toBeNull();
    const r = parseRead({ top: new Array(12).fill(99), bottom: new Array(12).fill('x'), bar: { light: -3 } })!;
    expect(r.top[0]).toBe(15);
    expect(r.bottom[0]).toBe(0);
    expect(r.bar.light).toBe(0);
    expect(r.confidence).toBe('low');
  });
});
