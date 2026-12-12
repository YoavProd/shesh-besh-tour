/**
 * From detections to a board read. The model (Nitzan Koll's YOLOv5 backgammon detector, MIT, see docs/scan-model.md)
 * finds checkers of each colour, the two halves of the board and the bar in a photo taken from above. This file is the
 * part that is plain arithmetic: decode the raw output, drop duplicate boxes, and place each checker on a point.
 */
import { CHECKERS } from '../engine/board';
import type { BoardRead } from './read';

/** Class ids of the model, in the order it was trained. */
export const DARK = 0;
export const LIGHT = 1;
export const HALF = 2;
export const BAR = 3;
export const CLASSES = 4;
export const SIZE = 640;

/** A box in photo pixels: its centre and size. */
export interface Det {
  cls: number;
  conf: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The raw YOLOv5 output (rows of x, y, w, h, objectness and one score per class, in letterboxed 640 pixels) as photo-pixel detections above `conf`. */
export function decode(out: ArrayLike<number>, scale: number, padX: number, padY: number, conf = 0.6): Det[] {
  const stride = 5 + CLASSES;
  const dets: Det[] = [];
  for (let i = 0; i + stride <= out.length; i += stride) {
    const obj = out[i + 4];
    if (obj < conf) continue;
    let best = 0;
    for (let c = 1; c < CLASSES; c++) if (out[i + 5 + c] > out[i + 5 + best]) best = c;
    const score = obj * out[i + 5 + best];
    if (score < conf) continue;
    dets.push({ cls: best, conf: score, x: (out[i] - padX) / scale, y: (out[i + 1] - padY) / scale, w: out[i + 2] / scale, h: out[i + 3] / scale });
  }
  return dets;
}

const iou = (a: Det, b: Det) => {
  const w = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
  const h = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
};

/** Keep the most confident box of each overlapping group, within a class (as YOLOv5 does). */
export function nms(dets: Det[], threshold = 0.45): Det[] {
  const keep: Det[] = [];
  for (const d of [...dets].sort((a, b) => b.conf - a.conf)) if (!keep.some((k) => k.cls === d.cls && iou(k, d) > threshold)) keep.push(d);
  return keep;
}

export type Placed = { ok: true; read: BoardRead } | { ok: false; error: string };

/**
 * Put each checker on a point, the way the photo shows it: left or right half by the bar, top or bottom row by the half's
 * middle, and one of six points by how far across the half it is. Light is positive. Checkers between the two halves are on the bar.
 */
export function place(dets: Det[]): Placed {
  const halves = dets
    .filter((d) => d.cls === HALF)
    .sort((a, b) => b.conf - a.conf)
    .slice(0, 2)
    .sort((a, b) => a.x - b.x);
  if (halves.length < 2) return { ok: false, error: "Couldn't find the whole board. Shoot from straight above, with both halves in the frame." };
  const [L, R] = halves;
  const bar = dets.filter((d) => d.cls === BAR).sort((a, b) => b.conf - a.conf)[0];
  const lo = Math.min(L.x + L.w / 2, R.x - R.w / 2);
  const hi = Math.max(L.x + L.w / 2, R.x - R.w / 2);
  const mid = (L.x + R.x) / 2;
  const top = new Array<number>(12).fill(0);
  const bottom = new Array<number>(12).fill(0);
  const onBar = { light: 0, dark: 0 };
  let weakest = 1;
  let found = 0;
  for (const d of dets) {
    if (d.cls !== DARK && d.cls !== LIGHT) continue;
    found++;
    weakest = Math.min(weakest, d.conf);
    const colour = d.cls === LIGHT ? 'light' : 'dark';
    const inBarBox = bar && Math.abs(d.x - bar.x) <= bar.w / 2 && d.y >= bar.y - bar.h / 2 && d.y <= bar.y + bar.h / 2;
    if ((d.x > lo && d.x < hi) || inBarBox) {
      onBar[colour]++;
      continue;
    }
    const half = d.x < mid ? L : R;
    const col = Math.max(0, Math.min(5, Math.floor((6 * (d.x - (half.x - half.w / 2))) / half.w))) + (half === R ? 6 : 0);
    (d.y < half.y ? top : bottom)[col] += d.cls === LIGHT ? 1 : -1;
  }
  if (!found) return { ok: false, error: "Couldn't see any checkers. Try a sharper photo from straight above." };
  const read: BoardRead = { top, bottom, bar: onBar, confidence: 'high' };
  const total = { light: onBar.light, dark: onBar.dark };
  for (const v of [...top, ...bottom]) v > 0 ? (total.light += v) : (total.dark -= v);
  if (total.light > CHECKERS || total.dark > CHECKERS) {
    read.confidence = 'low';
    read.note = `Found ${total.light} light and ${total.dark} dark checkers; a side has at most ${CHECKERS}.`;
  } else if (total.light < CHECKERS || total.dark < CHECKERS) {
    read.confidence = 'medium';
    read.note = `Found ${total.light} light and ${total.dark} dark checkers. Any that are borne off don't show; tall stacks can be undercounted.`;
  } else if (weakest < 0.75) read.confidence = 'medium';
  return { ok: true, read };
}
