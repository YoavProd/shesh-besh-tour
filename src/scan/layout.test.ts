import { describe, expect, it } from 'vitest';
import { BAR, DARK, Det, HALF, LIGHT, decode, nms, place } from './layout';

const half = (x: number): Det => ({ cls: HALF, conf: 0.9, x, y: 250, w: 200, h: 480 });
const checker = (cls: number, x: number, y: number, conf = 0.9): Det => ({ cls, conf, x, y, w: 30, h: 30 });
/** Halves at x 120 (left) and 380 (right), a 60-wide bar between them, board middle at y 250. */
const board = [half(120), half(380)];

describe('board photo layout', () => {
  it('puts checkers in the row and point they stand on, left to right as photographed', () => {
    const r = place([...board, checker(LIGHT, 30, 60), checker(DARK, 210, 440), checker(LIGHT, 285, 80), checker(DARK, 470, 450)]);
    expect(r.ok && r.read.top[0]).toBe(1); // left half, top row, first point
    expect(r.ok && r.read.bottom[5]).toBe(-1); // left half, bottom row, sixth point
    expect(r.ok && r.read.top[6]).toBe(1); // right half, top row, first point of the right half
    expect(r.ok && r.read.bottom[11]).toBe(-1); // right half, bottom row, last point
  });

  it('stacks add up and the colours stay apart', () => {
    const r = place([...board, checker(LIGHT, 30, 60), checker(LIGHT, 32, 95), checker(LIGHT, 29, 130)]);
    expect(r.ok && r.read.top[0]).toBe(3);
  });

  it('puts checkers between the halves on the bar', () => {
    const r = place([...board, checker(DARK, 250, 240), checker(LIGHT, 252, 270), checker(LIGHT, 30, 60)]);
    expect(r.ok && r.read.bar).toEqual({ light: 1, dark: 1 });
    expect(r.ok && r.read.top[0]).toBe(1);
  });

  it('says what is wrong when the board or the checkers are missing', () => {
    expect(place([half(120)]).ok).toBe(false);
    expect(place(board).ok).toBe(false);
  });

  it('flags a read with the wrong number of checkers', () => {
    const r = place([...board, checker(LIGHT, 30, 60)]);
    expect(r.ok && r.read.confidence).toBe('medium');
    const full = Array.from({ length: 16 }, (_, i) => checker(LIGHT, 30 + (i % 5) * 40, 60 + i * 2));
    const over = place([...board, ...full]);
    expect(over.ok && over.read.confidence).toBe('low');
  });

  it('reads 15 and 15 as high confidence', () => {
    const l = Array.from({ length: 15 }, (_, i) => checker(LIGHT, 30 + (i % 5) * 40, 60 + Math.floor(i / 5) * 40));
    const d = Array.from({ length: 15 }, (_, i) => checker(DARK, 300 + (i % 5) * 40, 330 + Math.floor(i / 5) * 40));
    const r = place([...board, ...l, ...d]);
    expect(r.ok && r.read.confidence).toBe('high');
  });

  it('decodes raw rows back into photo pixels and drops weak ones', () => {
    // One row: centre (320, 320) in the 640 square, 60x60, objectness .9, class 1 (light) .95; and a weak row.
    const row = (cls: number, obj: number) => [320, 320, 60, 60, obj, ...[0, 0, 0, 0].map((_, i) => (i === cls ? 0.95 : 0.01))];
    const d = decode([...row(LIGHT, 0.9), ...row(DARK, 0.3)], 0.5, 0, 0);
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ cls: LIGHT, x: 640, y: 640, w: 120 });
  });

  it('keeps one box per checker', () => {
    const a = checker(LIGHT, 100, 100, 0.9);
    const b = checker(LIGHT, 103, 102, 0.7);
    const c = checker(DARK, 101, 101, 0.8); // another class on the same spot is a different thing
    expect(nms([a, b, c])).toHaveLength(2);
  });

  it('knows its classes', () => {
    expect(BAR).toBe(3);
  });
});
