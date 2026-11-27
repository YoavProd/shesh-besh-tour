/**
 * Position strings shared with GNU Backgammon and XG: gnubg Position ID, gnubg Match ID and XGID.
 *
 * Player mapping: app player 0 (the human) is XG's X and gnubg's player 1; app player 1 is O / gnubg's player 0.
 * Position ID and XGID are both from the roller's side (gnubg's TanBoard[1], XGID capitals).
 */
import { Cube, MatchState } from './game';
import { other, own, Player, Position, toIndex } from './board';
import { toGBoard } from './gnubg';

export interface IdState {
  pos: Position;
  onRoll: Player;
  cube: Cube;
  dice: [number, number] | null;
  /** A double has been offered: `onRoll` is the doubler. */
  doubled: boolean;
  match: MatchState;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const MAX_SCORE = 25; // shortcut: gnubg's MAXSCORE is larger, but nobody plays longer matches here

function toBase64(bytes: number[], chars: number): string {
  let out = '';
  for (let i = 0; i < chars; i++) {
    const bit = i * 6;
    const k = bit >> 3;
    const w = ((bytes[k] ?? 0) << 8) | (bytes[k + 1] ?? 0);
    out += B64[(w >> (10 - (bit & 7))) & 63];
  }
  return out;
}

function fromBase64(s: string, bytes: number): number[] | null {
  const out = new Array(bytes).fill(0);
  for (let i = 0; i < s.length; i++) {
    const v = B64.indexOf(s[i]);
    if (v < 0) return null;
    for (let b = 0; b < 6; b++) {
      const bit = i * 6 + b;
      if (bit >= bytes * 8) break;
      if (v & (32 >> b)) out[bit >> 3] |= 128 >> (bit & 7);
    }
  }
  return out;
}

const gi = (p: Player): number => 1 - p; // app player -> gnubg player

// ---- Position ID --------------------------------------------------------------

export function positionId(pos: Position, onRoll: Player): string {
  const bits: number[] = [];
  for (const side of toGBoard(pos, onRoll))
    for (const n of side) {
      for (let k = 0; k < n; k++) bits.push(1);
      bits.push(0);
    }
  const bytes = new Array(10).fill(0);
  bits.forEach((b, i) => (bytes[i >> 3] |= b << (i & 7)));
  return toBase64(bytes, 14);
}

/** Build a Position from per-side counts (index 0..23 = that side's pip 1..24, 24 = bar); null if impossible. */
function fromSides(mine: number[], theirs: number[], onRoll: Player): Position | null {
  const pos: Position = { points: new Array(24).fill(0), bar: [0, 0], off: [0, 0] };
  const sides: [Player, number[]][] = [[onRoll, mine], [other(onRoll), theirs]];
  for (const [p, side] of sides) {
    let total = 0;
    for (let pip = 1; pip <= 24; pip++) {
      const n = side[pip - 1];
      if (!n) continue;
      const i = toIndex(p, pip);
      if (pos.points[i]) return null; // both sides on one point
      pos.points[i] = p === 0 ? n : -n;
      total += n;
    }
    pos.bar[p] = side[24];
    total += side[24];
    if (total > 15) return null;
    pos.off[p] = 15 - total;
  }
  return pos;
}

export function decodePositionId(id: string, onRoll: Player): Position | null {
  if (id.length !== 14) return null;
  const bytes = fromBase64(id, 10);
  if (!bytes) return null;
  const sides: number[][] = [new Array(25).fill(0)];
  let j = 0;
  for (let bit = 0; bit < 80; bit++) {
    if (bytes[bit >> 3] & (1 << (bit & 7))) {
      if (sides.length > 2) return null;
      sides[sides.length - 1][j]++;
    } else if (++j === 25) {
      j = 0;
      sides.push(new Array(25).fill(0));
    }
  }
  if (sides.length < 2) return null;
  return fromSides(sides[1], sides[0], onRoll);
}

// ---- Match ID -----------------------------------------------------------------

const GAME_PLAYING = 1;
const logCube = (v: number) => Math.round(Math.log2(v));

export function matchId(s: IdState): string {
  const bytes = new Array(9).fill(0);
  let at = 0;
  const put = (n: number, v: number) => {
    for (let i = 0; i < n; i++, at++) if (v & (1 << i)) bytes[at >> 3] |= 1 << (at & 7);
  };
  const [a, b] = s.dice ?? [0, 0];
  put(4, logCube(s.cube.value));
  put(2, s.cube.owner === null ? 3 : gi(s.cube.owner));
  put(1, gi(s.onRoll));
  put(1, s.match.crawford ? 1 : 0);
  put(3, GAME_PLAYING);
  put(1, gi(s.doubled ? other(s.onRoll) : s.onRoll)); // whose turn to act
  put(1, s.doubled ? 1 : 0);
  put(2, 0); // not resigned
  put(3, Math.max(a, b));
  put(3, Math.min(a, b));
  put(15, s.match.length);
  put(15, s.match.score[1]); // gnubg player 0 = app player 1
  put(15, s.match.score[0]);
  put(1, 1); // Jacoby off (shortcut: the app has no Jacoby rule)
  return toBase64(bytes, 12);
}

export type MatchPart = Omit<IdState, 'pos'>;

export function decodeMatchId(id: string): MatchPart | null {
  if (id.length !== 12) return null;
  const bytes = fromBase64(id, 9);
  if (!bytes) return null;
  let at = 0;
  const get = (n: number) => {
    let v = 0;
    for (let i = 0; i < n; i++, at++) if (bytes[at >> 3] & (1 << (at & 7))) v |= 1 << i;
    return v;
  };
  const log = get(4);
  const owner = get(2);
  const move = get(1);
  const crawford = get(1) === 1;
  const gs = get(3);
  const turn = get(1);
  const doubled = get(1) === 1;
  const resigned = get(2);
  const d1 = get(3);
  const d2 = get(3);
  const length = get(15);
  const s0 = get(15);
  const s1 = get(15);
  if (gs !== GAME_PLAYING || resigned || d1 > 6 || d2 > 6 || (owner !== 3 && owner > 1)) return null; // shortcut: only games in progress load
  if (length > MAX_SCORE || (length ? s0 >= length || s1 >= length : crawford)) return null;
  const onRoll = (1 - move) as Player;
  // A pending double means the other side is to act; dice are not rolled yet.
  if (doubled ? turn === move || d1 || d2 : turn !== move) return null;
  const score: [number, number] = [s1, s0];
  return {
    onRoll,
    cube: { value: 1 << log, owner: owner === 3 ? null : ((1 - owner) as Player) },
    dice: d1 && d2 ? [d1, d2] : null,
    doubled,
    match: { length, score, crawford, crawfordDone: crawford || (length > 0 && score.some((x) => x === length - 1)) },
  };
}

// ---- XGID ---------------------------------------------------------------------

const letter = (n: number, upper: boolean) => (n ? String.fromCharCode((upper ? 65 : 97) + n - 1) : '-');

export function xgid(s: IdState): string {
  const r = s.onRoll;
  const o = other(r);
  let board = letter(s.pos.bar[o], false);
  for (let i = 1; i <= 24; i++) {
    const mine = own(s.pos, r, i);
    board += mine ? letter(mine, true) : letter(own(s.pos, o, 25 - i), false);
  }
  board += letter(s.pos.bar[r], true);
  const turn = r === 0 ? 1 : -1;
  const cubePos = s.cube.owner === null ? 0 : s.cube.owner === 0 ? 1 : -1;
  const dice = s.doubled ? 'D' : s.dice ? `${s.dice[0]}${s.dice[1]}` : '00';
  const m = s.match;
  // Last field is the max cube (log2); 10 = 1024.
  return `XGID=${board}:${logCube(s.cube.value)}:${cubePos}:${turn}:${dice}:${m.score[0]}:${m.score[1]}:${m.length && m.crawford ? 1 : 0}:${m.length}:10`;
}

function decodeXgid(text: string): IdState | null {
  const f = text.slice(text.indexOf('=') + 1).trim().split(':');
  if (f.length !== 10 || f[0].length !== 26) return null;
  const n = f.slice(1).map((x, i) => (i === 3 ? x : /^-?\d+$/.test(x) ? Number(x) : NaN));
  const [log, cubePos, turn, dice, sc0, sc1, cj, length] = n as [number, number, number, string, number, number, number, number];
  if ([log, cubePos, sc0, sc1, cj, length].some(Number.isNaN) || (turn !== 1 && turn !== -1)) return null;
  const doubled = dice === 'D';
  if (!doubled && !/^[0-6]{2}$/.test(dice)) return null;
  const onRoll: Player = turn === 1 ? 0 : 1;
  const mine = new Array(25).fill(0);
  const theirs = new Array(25).fill(0);
  for (let i = 0; i < 26; i++) {
    const c = f[0][i];
    const up = c >= 'A' && c <= 'P';
    if (!up && !(c >= 'a' && c <= 'p') && c !== '-') return null;
    if (c === '-') continue;
    const cnt = c.toLowerCase().charCodeAt(0) - 96;
    if (up) mine[i === 25 ? 24 : i - 1] = cnt;
    else theirs[i === 0 ? 24 : 24 - i] = cnt;
  }
  const pos = fromSides(mine, theirs, onRoll);
  if (!pos || log < 0 || log > 8 || cubePos < -1 || cubePos > 1 || length < 0 || length > MAX_SCORE) return null;
  if (length ? sc0 >= length || sc1 >= length || cj > 1 : sc0 || sc1 || cj > 3) return null;
  const crawford = length > 0 && cj === 1;
  const score: [number, number] = [sc0, sc1];
  const d = doubled || dice === '00' ? null : ([Number(dice[0]), Number(dice[1])] as [number, number]);
  return {
    pos,
    onRoll,
    cube: { value: 1 << log, owner: cubePos === 0 ? null : cubePos === 1 ? 0 : 1 },
    dice: d,
    doubled,
    match: { length, score, crawford, crawfordDone: crawford || (length > 0 && score.some((x) => x === length - 1)) },
  };
}

/** Accepts an XGID, or a gnubg "PositionID:MatchID" pair. */
export function parseIds(text: string): IdState | null {
  const t = text.trim();
  if (t.includes('XGID=') || t.split(':').length > 5) return decodeXgid(t.slice(t.indexOf('XGID=') < 0 ? 0 : t.indexOf('XGID=')).split(/\s/)[0]);
  const parts = t.split(/[\s:]+/).filter(Boolean);
  const m = parts.length === 2 ? decodeMatchId(parts[1]) : null;
  if (!m) return null;
  const pos = decodePositionId(parts[0], m.onRoll);
  return pos && { pos, ...m };
}
