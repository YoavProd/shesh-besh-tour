/**
 * A photo of a real board, as read by the vision model, and how it becomes a position in the game.
 *
 * The read is laid out the way the photo shows it: two rows of 12 points, each left to right, with light checkers
 * positive and dark ones negative. Which side you play and which corner is your home board are chosen on the review
 * screen, so a photo taken from either side of the table still loads the right way round.
 */
import { CHECKERS, Position } from '../engine/board';

export type Colour = 'light' | 'dark';
/** Where your home board (pips 1 to 6) sits in the photo: bottom or top, right or left. */
export type Corner = 'br' | 'bl' | 'tr' | 'tl';

export interface BoardRead {
  /** Top row, left to right as in the photo: + light checkers, - dark. */
  top: number[];
  /** Bottom row, left to right as in the photo. */
  bottom: number[];
  bar: { light: number; dark: number };
  confidence: 'high' | 'medium' | 'low';
  note?: string;
}

const clamp = (n: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(n)) || 0));

/** A read from the server, made safe: right shape, whole numbers, never more than a side owns. Null when it is not a board. */
export function parseRead(x: unknown): BoardRead | null {
  const r = x as Partial<BoardRead> | null;
  if (!r || !Array.isArray(r.top) || !Array.isArray(r.bottom) || r.top.length !== 12 || r.bottom.length !== 12) return null;
  const bar = r.bar as Partial<BoardRead['bar']> | undefined;
  const conf = r.confidence === 'high' || r.confidence === 'medium' ? r.confidence : 'low';
  return {
    top: r.top.map((v) => clamp(v, -CHECKERS, CHECKERS)),
    bottom: r.bottom.map((v) => clamp(v, -CHECKERS, CHECKERS)),
    bar: { light: clamp(bar?.light, 0, CHECKERS), dark: clamp(bar?.dark, 0, CHECKERS) },
    confidence: conf,
    note: typeof r.note === 'string' ? r.note.slice(0, 240) : undefined,
  };
}

/** The standard starting position, with your home board bottom right, light checkers yours: where "set up by hand" starts. */
export function startingRead(): BoardRead {
  return {
    top: [5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2],
    bottom: [-5, 0, 0, 0, 3, 0, 5, 0, 0, 0, 0, -2],
    bar: { light: 0, dark: 0 },
    confidence: 'high',
  };
}

/** Which of your pips (1 to 24) a slot of the photo is. Row 'top' or 'bottom', column 0 to 11 from the left. */
export function slotPip(corner: Corner, row: 'top' | 'bottom', col: number): number {
  const homeRow = corner[0] === 'b' ? 'bottom' : 'top';
  const homeRight = corner[1] === 'r';
  // Along your home row you count from the corner outwards; along the other row on from where that left off.
  const along = homeRight ? 11 - col : col;
  return row === homeRow ? along + 1 : 24 - along;
}

export const sign = (mine: Colour) => (mine === 'light' ? 1 : -1);

/** The photo as a game position: you are player 0 (positive), checkers not on the board or the bar are borne off. */
export function toPosition(r: BoardRead, mine: Colour, corner: Corner): Position {
  const s = sign(mine);
  const points = new Array(24).fill(0);
  for (const row of ['top', 'bottom'] as const) for (let c = 0; c < 12; c++) points[slotPip(corner, row, c) - 1] = (row === 'top' ? r.top : r.bottom)[c] * s;
  const bar: [number, number] = mine === 'light' ? [r.bar.light, r.bar.dark] : [r.bar.dark, r.bar.light];
  const onBoard = (own: boolean) => points.reduce((n, v) => n + (own ? Math.max(0, v) : Math.max(0, -v)), 0);
  return { points, bar, off: [Math.max(0, CHECKERS - onBoard(true) - bar[0]), Math.max(0, CHECKERS - onBoard(false) - bar[1])] };
}

/** How many checkers each colour has on the board and the bar. */
export function counts(r: BoardRead): Record<Colour, number> {
  const all = [...r.top, ...r.bottom];
  return {
    light: all.reduce((n, v) => n + Math.max(0, v), 0) + r.bar.light,
    dark: all.reduce((n, v) => n - Math.min(0, v), 0) + r.bar.dark,
  };
}

/** What stops this being a real position, in plain words; empty when it can be played. */
export function problems(r: BoardRead): string[] {
  const c = counts(r);
  const out: string[] = [];
  for (const k of ['light', 'dark'] as const) if (c[k] > CHECKERS) out.push(`${k === 'light' ? 'Light' : 'Dark'} has ${c[k]} checkers, at most ${CHECKERS}: take ${c[k] - CHECKERS} off.`);
  if (c.light + c.dark === 0) out.push('The board is empty.');
  return out;
}

/** Borne-off checkers each colour is worth, so the review can say "3 borne off" instead of hiding them. */
export const borneOff = (r: BoardRead): Record<Colour, number> => {
  const c = counts(r);
  return { light: Math.max(0, CHECKERS - c.light), dark: Math.max(0, CHECKERS - c.dark) };
};

/** A tap on a point: add or remove one checker of a colour. Adding the other colour replaces what was there. */
export function nudge(v: number, colour: Colour, delta: 1 | -1): number {
  if (colour === 'light') return delta > 0 ? (v < 0 ? 1 : Math.min(CHECKERS, v + 1)) : v > 0 ? v - 1 : v;
  return delta > 0 ? (v > 0 ? -1 : Math.max(-CHECKERS, v - 1)) : v < 0 ? v + 1 : v;
}
