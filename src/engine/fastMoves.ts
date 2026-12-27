/**
 * Allocation-free move generator for the engine's search. Same plays, same order, as
 * `uniquePlays(legalPlays(...))` in moves.ts (the search's tie-breaks depend on the order),
 * but it mutates one board in place and collects only the resulting boards.
 *
 * A side is 25 counts by its own pip - 1 (index 24 = bar), as in gnubg's TanBoard.
 */
export type Side = Uint8Array;
/** One result: the mover's side (bytes 0..24) then the opponent's (25..49). */
export const BOARD = 50;

let cap = 1024;
export let results = new Uint8Array(cap * BOARD);
let count = 0;

// Open-addressing set of the results; `stamp` marks which slots belong to the current generation.
let table = new Int32Array(4096);
let stamp = new Int32Array(4096);
let gen = 0;
let hashes = new Int32Array(cap);

// Zobrist keys for (side, pip, count).
const Z = new Int32Array(2 * 25 * 16);
for (let i = 0, x = 0x2545f491; i < Z.length; i++) {
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  Z[i] = i % 16 === 0 ? 0 : x;
}

const me = new Uint8Array(25);
const opp = new Uint8Array(25);
const dice = new Uint8Array(4);
let nDice = 0;
let hash = 0;
let best = 0; // most dice used so far
let high = 0; // the larger of two different dice, 0 for doubles
let highOnly = false;

function set(side: Side, s: number, i: number, v: number) {
  hash ^= Z[(s * 25 + i) * 16 + side[i]] ^ Z[(s * 25 + i) * 16 + v];
  side[i] = v;
}

function clear() {
  count = 0;
  gen++;
}

function grow() {
  cap *= 2;
  const r = new Uint8Array(cap * BOARD);
  r.set(results);
  results = r;
  const h = new Int32Array(cap);
  h.set(hashes);
  hashes = h;
  table = new Int32Array(cap * 4);
  stamp = new Int32Array(cap * 4);
  gen = 1;
  for (let n = 0; n < count; n++) insert(hashes[n], n);
}

function insert(h: number, n: number) {
  const mask = table.length - 1;
  let k = h & mask;
  while (stamp[k] === gen) k = (k + 1) & mask;
  stamp[k] = gen;
  table[k] = n;
}

function same(n: number) {
  const o = n * BOARD;
  for (let i = 0; i < 25; i++) if (results[o + i] !== me[i] || results[o + 25 + i] !== opp[i]) return false;
  return true;
}

function leaf(used: number, die: number) {
  if (used < best) return;
  if (used > best) {
    best = used;
    highOnly = false;
    clear();
  }
  // Only one of two different dice can be played: it must be the larger one if that is possible.
  if (used === 1 && high) {
    if (die === high) {
      if (!highOnly) {
        highOnly = true;
        clear();
      }
    } else if (highOnly) return;
  }
  const mask = table.length - 1;
  for (let k = hash & mask; stamp[k] === gen; k = (k + 1) & mask) {
    const n = table[k];
    if (hashes[n] === hash && same(n)) return;
  }
  if (count === cap) grow();
  results.set(me, count * BOARD);
  results.set(opp, count * BOARD + 25);
  hashes[count] = hash;
  insert(hash, count);
  count++;
}

function walk(used: number, lastFrom: number, lastDie: number) {
  let moved = false;
  let back = 24; // the mover's rearmost checker: bear-off and overshoot rules
  while (back >= 0 && !me[back]) back--;
  const bar = me[24] > 0;
  let tried = 0;
  for (let k = 0; k < nDice; k++) {
    const d = dice[k];
    if (!d || tried & (1 << d)) continue;
    tried |= 1 << d;
    for (let from = bar ? 24 : back; from >= 0; from--) {
      if (!me[from]) continue;
      const to = from - d;
      if (to >= 0) {
        if (opp[23 - to] > 1) {
          if (bar) break;
          continue;
        }
      } else if (back > 5 || (to < -1 && from !== back)) {
        continue;
      }
      // With doubles, only non-increasing "from" order: same end positions, far fewer permutations.
      if (!(high === 0 && used > 0 && from > lastFrom)) {
        moved = true;
        const saved = hash;
        const mine = me[from];
        set(me, 0, from, mine - 1);
        let hit = false;
        let landed = 0;
        if (to >= 0) {
          if (opp[23 - to] === 1) {
            hit = true;
            set(opp, 1, 23 - to, 0);
            set(opp, 1, 24, opp[24] + 1);
          }
          landed = me[to];
          set(me, 0, to, landed + 1);
        }
        dice[k] = 0;
        walk(used + 1, from, d);
        dice[k] = d;
        if (to >= 0) {
          me[to] = landed;
          if (hit) {
            opp[23 - to] = 1;
            opp[24]--;
          }
        }
        me[from] = mine;
        hash = saved;
      }
      if (bar) break;
    }
  }
  if (!moved) leaf(used, lastDie);
}

/** Every distinct position after playing `a`-`b`; returns how many are in `results`. */
export function generate(mover: ArrayLike<number>, other: ArrayLike<number>, a: number, b: number): number {
  me.set(mover);
  opp.set(other);
  dice[0] = a;
  dice[1] = b;
  if (a === b) {
    dice[2] = dice[3] = a;
    nDice = 4;
    high = 0;
  } else {
    nDice = 2;
    high = a > b ? a : b;
  }
  best = 0;
  highOnly = false;
  hash = 0;
  for (let i = 0; i < 25; i++) hash ^= Z[i * 16 + me[i]] ^ Z[(25 + i) * 16 + opp[i]];
  clear();
  walk(0, 24, 0);
  return count;
}
