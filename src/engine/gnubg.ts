/**
 * GNU Backgammon 1.08 neural-net evaluator, ported to TypeScript.
 *
 * Ported from gnubg's eval.c, lib/neuralnet.c, lib/inputs.c and lib/sigmoid.h
 * (Copyright Gary Wong, Joseph Heled, Øystein Johansen and the gnubg AUTHORS,
 * GPL-3.0-or-later). This port is therefore also free software under the GNU GPL
 * version 3 or later, with NO WARRANTY; see COPYING. The trained networks come from gnubg.weights, converted by
 * scripts/convert-gnubg-weights.mjs into src/engine/gnubg-nets.bin.
 *
 * Scope: GNU Backgammon's 0-ply ("expert") evaluation as its `hint` command
 * computes it for money play: contact/crashed/race nets, sanity checks and
 * Janowski cubeful equity, without bearoff databases (same as `gnubg -b`).
 *
 * Board convention (gnubg's TanBoard): b[0] = side NOT on roll, b[1] = side on
 * roll; each is 25 counts indexed by that side's own pip - 1, index 24 = bar.
 */
import { CHECKERS, other, own, Player, Position, positionKey } from './board';
import { BOARD, generate, results } from './fastMoves';
import { legalPlays, Play, uniquePlays } from './moves';
import { input, Net, Outputs, runNet, setupKernel } from './net';

type Side = ArrayLike<number>;
type GBoard = [Side, Side];

let nets: { contact: Net; race: Net; crashed: Net; pContact: Net; pCrashed: Net; pRace: Net } | null = null;

/** Load the converted gnubg weights (contact, race, crashed + the three pruning nets). */
export function loadNets(buf: ArrayBuffer, simd = true) {
  let off = 0;
  const read = (): Net => {
    const [nIn, nHid, nOut] = new Int32Array(buf.slice(off, off + 12));
    off += 12;
    const count = nIn * nHid + nHid * nOut + nHid + nOut;
    const f = new Float32Array(buf.slice(off, off + 4 * (2 + count)));
    off += 4 * (2 + count);
    let p = 2;
    const take = (n: number) => f.subarray(p, (p += n));
    return { nIn, nHid, betaH: f[0], betaO: f[1], hw: take(nIn * nHid), ow: take(nHid * nOut), ht: take(nHid), ot: take(nOut) };
  };
  nets = { contact: read(), race: read(), crashed: read(), pContact: read(), pCrashed: read(), pRace: read() };
  setupKernel(Object.values(nets), simd);
  scored.clear();
  ready.clear();
}

// ---- input encoding (eval.c, lib/inputs.c) ----------------------------------

const I = {
  OFF1: 0, OFF2: 1, OFF3: 2, BREAK_CONTACT: 3, BACK_CHEQUER: 4, BACK_ANCHOR: 5, FORWARD_ANCHOR: 6,
  PIPLOSS: 7, P1: 8, P2: 9, BACKESCAPES: 10, ACONTAIN: 11, ACONTAIN2: 12, CONTAIN: 13, CONTAIN2: 14,
  MOBILITY: 15, MOMENT2: 16, ENTER: 17, ENTER2: 18, TIMING: 19, BACKBONE: 20, BACKG: 21, BACKG1: 22,
  FREEPIP: 23, BACKRESCAPES: 24,
};
const HALF_RACE_INPUTS = 92 + 14 + 1;
const RI_OFF = 92;
const RI_NCROSS = 106;

const escapes0 = new Int32Array(0x1000);
const escapes1 = new Int32Array(0x1000);
for (let i = 0; i < 0x1000; i++) {
  let c = 0;
  for (let n0 = 0; n0 <= 5; n0++)
    for (let n1 = 0; n1 <= n0; n1++)
      if (!(i & (1 << (n0 + n1 + 1))) && !(i & (1 << n0) && i & (1 << n1))) c += n0 === n1 ? 1 : 2;
  escapes0[i] = c;
  if (i === 0) continue;
  let low = 0;
  while (!(i & (1 << low))) ++low;
  c = 0;
  for (let n0 = 0; n0 <= 5; n0++)
    for (let n1 = 0; n1 <= n0; n1++)
      if (n0 + n1 + 1 > low && !(i & (1 << (n0 + n1 + 1))) && !(i & (1 << n0) && i & (1 << n1))) c += n0 === n1 ? 1 : 2;
  escapes1[i] = c;
}

/** Bit k set when the side holds point k (two or more checkers there). */
function madePoints(b: Side) {
  let m = 0;
  for (let k = 0; k < 24; k++) if (b[k] >= 2) m |= 1 << k;
  return m;
}
// The made points among the (up to 12) a checker `n` pips from home has in front of it.
const escapesMask = (made: number, n: number) => (made >>> (24 - n)) & ((1 << (n < 12 ? n : 12)) - 1);
const Escapes = (made: number, n: number) => (n > 0 ? escapes0[escapesMask(made, n)] : escapes0[0]);
const Escapes1 = (made: number, n: number) => (n > 0 ? escapes1[escapesMask(made, n)] : escapes1[0]);
const msb32 = (n: number) => 31 - Math.clz32(n);

// How many ways to hit from a distance of n pips (index n-1); entries index INTER.
const COMBINATION: number[][] = [
  [0], [1, 2], [3, 4, 5], [6, 7, 8, 9], [10, 11, 12], [13, 14, 15, 16, 17], [18, 19, 20], [21, 22, 23, 24],
  [25, 26, 27], [28, 29], [30], [31, 32, 33], [], [], [34], [35], [], [36], [], [37], [], [], [], [38],
];
// [fAll, intermediate points, nFaces, nPips]
const INTER: [number, number[], number, number][] = [
  [1, [0, 0, 0], 1, 1], [1, [0, 0, 0], 1, 2], [1, [1, 0, 0], 2, 2], [1, [0, 0, 0], 1, 3], [0, [1, 2, 0], 2, 3],
  [1, [1, 2, 0], 3, 3], [1, [0, 0, 0], 1, 4], [0, [1, 3, 0], 2, 4], [1, [2, 0, 0], 2, 4], [1, [1, 2, 3], 4, 4],
  [1, [0, 0, 0], 1, 5], [0, [1, 4, 0], 2, 5], [0, [2, 3, 0], 2, 5], [1, [0, 0, 0], 1, 6], [0, [1, 5, 0], 2, 6],
  [0, [2, 4, 0], 2, 6], [1, [3, 0, 0], 2, 6], [1, [2, 4, 0], 3, 6], [0, [1, 6, 0], 2, 7], [0, [2, 5, 0], 2, 7],
  [0, [3, 4, 0], 2, 7], [0, [2, 6, 0], 2, 8], [0, [3, 5, 0], 2, 8], [1, [4, 0, 0], 2, 8], [1, [2, 4, 6], 4, 8],
  [0, [3, 6, 0], 2, 9], [0, [4, 5, 0], 2, 9], [1, [3, 6, 0], 3, 9], [0, [4, 6, 0], 2, 10], [1, [5, 0, 0], 2, 10],
  [0, [5, 6, 0], 2, 11], [1, [6, 0, 0], 2, 12], [1, [4, 8, 0], 3, 12], [1, [3, 6, 9], 4, 12], [1, [5, 10, 0], 3, 15],
  [1, [4, 8, 12], 4, 16], [1, [6, 12, 0], 3, 18], [1, [5, 10, 15], 4, 20], [1, [6, 12, 18], 4, 24],
];
// All ways each of the 21 rolls (11, 22 … 66, 21, 31 … 65) hits; entries index INTER.
const ROLLS: number[][] = [
  [0, 2, 5, 9], [1, 8, 17, 24], [3, 16, 27, 33], [6, 23, 32, 35], [10, 29, 34, 37], [13, 31, 36, 38],
  [0, 1, 4, -1], [0, 3, 7, -1], [1, 3, 12, -1], [0, 6, 11, -1], [1, 6, 15, -1], [3, 6, 20, -1],
  [0, 10, 14, -1], [1, 10, 19, -1], [3, 10, 22, -1], [6, 10, 26, -1], [0, 13, 18, -1], [1, 13, 21, -1],
  [3, 13, 25, -1], [6, 13, 28, -1], [10, 13, 30, -1],
];
const F_ALL = Uint8Array.from(INTER, (x) => x[0]);
const VIA = Uint8Array.from(INTER.flatMap((x) => x[1]));
const FACES = Uint8Array.from(INTER, (x) => x[2]);
const PIPS = Uint8Array.from(INTER, (x) => x[3]);
const aHit = new Int32Array(39);
const rollChequers = new Int32Array(21);
const rollPips = new Int32Array(21);
const BACKBONE_AC = [11, 11, 11, 11, 11, 11, 11, 6, 5, 4, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

/** CalculateHalfInputs: contact features for `b` against `opp`, written at `a[o..]`. */
function halfInputs(b: Side, opp: Side, a: Float32Array, o: number) {
  let i: number, j: number, k: number, n: number;

  let nOppBack: number;
  for (nOppBack = 24; nOppBack >= 0; --nOppBack) if (opp[nOppBack]) break;
  nOppBack = 23 - nOppBack;
  {
    let np = 0;
    for (i = nOppBack + 1; i < 25; i++) if (b[i]) np += (i + 1 - nOppBack) * b[i];
    a[o + I.BREAK_CONTACT] = np / (15 + 152.0);
  }
  {
    let p = 0;
    for (i = 0; i < nOppBack; i++) if (b[i]) p += (i + 1) * b[i];
    a[o + I.FREEPIP] = p / 100;
  }
  {
    let t = 0;
    let no = 0;
    const m = nOppBack >= 11 ? nOppBack : 11;
    t += 24 * b[24];
    no += b[24];
    for (i = 23; i > m; --i) {
      if (b[i] && b[i] !== 2) {
        const ns = b[i] > 2 ? b[i] - 2 : 1;
        no += ns;
        t += i * ns;
      }
    }
    for (; i >= 6; --i) {
      if (b[i]) {
        no += b[i];
        t += i * b[i];
      }
    }
    for (i = 5; i >= 0; --i) {
      if (b[i] > 2) {
        t += i * (b[i] - 2);
        no += b[i] - 2;
      } else if (b[i] < 2) {
        const nm = 2 - b[i];
        if (no >= nm) {
          t -= i * nm;
          no -= nm;
        }
      }
    }
    a[o + I.TIMING] = t / 100;
  }
  {
    let nBack: number;
    for (nBack = 24; nBack >= 0; --nBack) if (b[nBack]) break;
    a[o + I.BACK_CHEQUER] = nBack / 24;
    for (i = nBack === 24 ? 23 : nBack; i >= 0; --i) if (b[i] >= 2) break;
    a[o + I.BACK_ANCHOR] = i / 24;
    n = 0;
    for (j = 18; j <= i; ++j)
      if (b[j] >= 2) {
        n = 24 - j;
        break;
      }
    if (n === 0)
      for (j = 17; j >= 12; --j)
        if (b[j] >= 2) {
          n = 24 - j;
          break;
        }
    a[o + I.FORWARD_ANCHOR] = n === 0 ? 2 : n / 6;
  }

  // Pip loss and hitting chances.
  let nBoard = 0;
  for (i = 0; i < 6; i++) if (b[i] >= 2) nBoard++;
  aHit.fill(0);
  for (i = nBoard > 2 ? 23 : 21; i >= 0; i--) {
    if (opp[i] !== 1) continue;
    for (j = 24 - i; j < 25; j++) {
      if (!b[j] || (j < 6 && b[j] === 2)) continue;
      for (const c of COMBINATION[j - 24 + i]) {
        const v = c * 3;
        let blocked = false;
        if (F_ALL[c]) {
          if (FACES[c] > 1) for (k = 0; k < 3 && VIA[v + k] > 0; k++) if (opp[i - VIA[v + k]] > 1) blocked = true;
        } else if (opp[i - VIA[v]] > 1 && opp[i - VIA[v + 1]] > 1) blocked = true;
        if (!blocked) aHit[c] |= 1 << j;
      }
    }
  }

  rollChequers.fill(0);
  rollPips.fill(0);
  if (!b[24]) {
    for (i = 0; i < 21; i++) {
      n = -1;
      for (j = 0; j < 4; j++) {
        const r = ROLLS[i][j];
        if (r < 0) break;
        if (!aHit[r]) continue;
        const nPips = PIPS[r];
        if (FACES[r] === 1) {
          k = msb32(aHit[r]);
          if (n !== k || b[k] > 1) rollChequers[i]++;
          n = k;
          if (k - nPips + 1 > rollPips[i]) rollPips[i] = k - nPips + 1;
          if (ROLLS[i][3] >= 0 && aHit[r] & ~(1 << k)) rollChequers[i]++;
        } else {
          if (!rollChequers[i]) rollChequers[i] = 1;
          k = msb32(aHit[r]);
          if (k - nPips + 1 > rollPips[i]) rollPips[i] = k - nPips + 1;
          for (let l = 0; l < 3 && VIA[r * 3 + l] > 0; l++)
            if (opp[23 - k + VIA[r * 3 + l]] === 1) {
              rollChequers[i]++;
              break;
            }
        }
      }
    }
  } else if (b[24] === 1) {
    for (i = 0; i < 21; i++) {
      n = 0;
      for (j = 0; j < 4; j++) {
        const r = ROLLS[i][j];
        if (r < 0) break;
        if (!aHit[r]) continue;
        const nPips = PIPS[r];
        if (FACES[r] === 1) {
          for (k = msb32(aHit[r]); k > 0; k--) {
            if (aHit[r] & (1 << k)) {
              if (n && k !== 24) break;
              if (k !== 24) {
                const npip = PIPS[ROLLS[i][1 - j]];
                if (opp[npip - 1] > 1) break;
                n = 1;
              }
              rollChequers[i]++;
              if (k - nPips + 1 > rollPips[i]) rollPips[i] = k - nPips + 1;
            }
          }
        } else {
          if (!(aHit[r] & (1 << 24))) continue;
          if (!rollChequers[i]) rollChequers[i] = 1;
          if (25 - nPips > rollPips[i]) rollPips[i] = 25 - nPips;
          for (k = 0; k < 3 && VIA[r * 3 + k] > 0; k++)
            if (opp[VIA[r * 3 + k] + 1] === 1) {
              rollChequers[i]++;
              break;
            }
        }
      }
    }
  } else {
    for (i = 0; i < 21; i++) {
      for (j = 0; j < 2; j++) {
        const r = ROLLS[i][j];
        if (!(aHit[r] & (1 << 24))) continue;
        const nPips = PIPS[r];
        if (FACES[r] !== 1) continue;
        rollChequers[i]++;
        if (25 - nPips > rollPips[i]) rollPips[i] = 25 - nPips;
      }
    }
  }
  {
    let np = 0;
    let n1 = 0;
    let n2 = 0;
    for (i = 0; i < 21; i++) {
      const w = i < 6 ? 1 : 2;
      np += rollPips[i] * w;
      if (rollChequers[i] > 0) {
        n1 += w;
        if (rollChequers[i] > 1) n2 += w;
      }
    }
    a[o + I.PIPLOSS] = np / (12 * 36);
    a[o + I.P1] = n1 / 36;
    a[o + I.P2] = n2 / 36;
  }

  const made = madePoints(b);
  a[o + I.BACKESCAPES] = Escapes(made, 23 - nOppBack) / 36;
  a[o + I.BACKRESCAPES] = Escapes1(made, 23 - nOppBack) / 36;

  for (n = 36, i = 15; i < 24 - nOppBack; i++) if ((j = Escapes(made, i)) < n) n = j;
  a[o + I.ACONTAIN] = (36 - n) / 36;
  a[o + I.ACONTAIN2] = a[o + I.ACONTAIN] * a[o + I.ACONTAIN];
  if (nOppBack < 0) {
    i = 15;
    n = 36;
  }
  for (; i < 24; i++) if ((j = Escapes(made, i)) < n) n = j;
  a[o + I.CONTAIN] = (36 - n) / 36;
  a[o + I.CONTAIN2] = a[o + I.CONTAIN] * a[o + I.CONTAIN];

  const oppMade = madePoints(opp);
  for (n = 0, i = 6; i < 25; i++) if (b[i]) n += (i - 5) * b[i] * Escapes(oppMade, i);
  a[o + I.MOBILITY] = n / 3600;

  j = 0;
  n = 0;
  for (i = 0; i < 25; i++)
    if (b[i]) {
      j += b[i];
      n += i * b[i];
    }
  n = Math.trunc((n + j - 1) / j);
  j = 0;
  for (k = 0, i = n + 1; i < 25; i++)
    if (b[i]) {
      j += b[i];
      k += b[i] * (i - n) * (i - n);
    }
  if (j) k = Math.trunc((k + j - 1) / j);
  a[o + I.MOMENT2] = k / 400;

  if (b[24] > 0) {
    let loss = 0;
    const two = b[24] > 1;
    for (i = 0; i < 6; ++i) {
      if (opp[i] > 1) {
        loss += 4 * (i + 1);
        for (j = i + 1; j < 6; ++j) {
          if (opp[j] > 1) loss += 2 * (i + j + 2);
          else if (two) loss += 2 * (i + 1);
        }
      } else if (two) {
        for (j = i + 1; j < 6; ++j) if (opp[j] > 1) loss += 2 * (j + 1);
      }
    }
    a[o + I.ENTER] = loss / (36 * (49 / 6));
  } else a[o + I.ENTER] = 0;

  n = 0;
  for (i = 0; i < 6; i++) n += opp[i] > 1 ? 1 : 0;
  a[o + I.ENTER2] = (36 - (n - 6) * (n - 6)) / 36;

  {
    let pa = -1;
    let w = 0;
    let tot = 0;
    for (let np = 23; np > 0; --np) {
      if (b[np] >= 2) {
        if (pa === -1) {
          pa = np;
          continue;
        }
        w += BACKBONE_AC[pa - np] * b[pa];
        tot += b[pa];
      }
    }
    a[o + I.BACKBONE] = tot ? 1 - w / (tot * 11) : 0;
  }
  {
    let nAc = 0;
    for (i = 18; i < 24; ++i) if (b[i] > 1) ++nAc;
    a[o + I.BACKG] = 0;
    a[o + I.BACKG1] = 0;
    if (nAc >= 1) {
      let tot = 0;
      for (i = 18; i < 25; ++i) tot += b[i];
      if (nAc > 1) a[o + I.BACKG] = (tot - 3) / 4;
      else a[o + I.BACKG1] = tot / 8;
    }
  }
}

function baseInputs(g: GBoard, a: Float32Array) {
  for (let s = 0; s < 2; s++) {
    const b = g[s];
    const o = s * 100;
    for (let i = 0; i < 24; i++) {
      const nc = b[i];
      a[o + i * 4] = nc === 1 ? 1 : 0;
      a[o + i * 4 + 1] = nc === 2 ? 1 : 0;
      a[o + i * 4 + 2] = nc >= 3 ? 1 : 0;
      a[o + i * 4 + 3] = nc > 3 ? (nc - 3) / 2 : 0;
    }
    const nb = g[s][24];
    a[o + 96] = nb >= 1 ? 1 : 0;
    a[o + 97] = nb >= 2 ? 1 : 0;
    a[o + 98] = nb >= 3 ? 1 : 0;
    a[o + 99] = nb > 3 ? (nb - 3) / 2 : 0;
  }
}

function total(b: Side) {
  let n = 0;
  for (let i = 0; i < 25; i++) n += b[i];
  return n;
}
const menOff = (b: Side) => 15 - total(b);

function setOff(a: Float32Array, o: number, x: number, y: number, z: number) {
  a[o] = x;
  a[o + 1] = y;
  a[o + 2] = z;
}

function menOffAll(b: Side, a: Float32Array, o: number) {
  const m = menOff(b);
  if (m <= 5) setOff(a, o, m ? m / 5 : 0, 0, 0);
  else if (m <= 10) setOff(a, o, 1, (m - 5) / 5, 0);
  else setOff(a, o, 1, 1, (m - 10) / 5);
}

function menOffNonCrashed(b: Side, a: Float32Array, o: number) {
  const m = menOff(b);
  if (m <= 2) setOff(a, o, m ? m / 3 : 0, 0, 0);
  else if (m <= 5) setOff(a, o, 1, (m - 3) / 3, 0);
  else setOff(a, o, 1, 1, (m - 6) / 3);
}

// Every encoder writes all of its net's inputs into the kernel's buffer, ready for runNet.
function contactInputs(g: GBoard, crashed: boolean) {
  const a = input;
  baseInputs(g, a);
  // gnubg: "I accidentally switched sides (0 and 1) when I trained the net"
  if (crashed) menOffAll(g[1], a, 200);
  else menOffNonCrashed(g[0], a, 200);
  halfInputs(g[1], g[0], a, 200);
  if (crashed) menOffAll(g[0], a, 225);
  else menOffNonCrashed(g[1], a, 225);
  halfInputs(g[0], g[1], a, 225);
}

function raceInputs(g: GBoard) {
  const a = input;
  for (let s = 0; s < 2; s++) {
    const b = g[s];
    const o = s * HALF_RACE_INPUTS;
    let off = 15;
    for (let i = 0; i < 23; i++) {
      const nc = b[i];
      off -= nc;
      a[o + i * 4] = nc === 1 ? 1 : 0;
      a[o + i * 4 + 1] = nc === 2 ? 1 : 0;
      a[o + i * 4 + 2] = nc >= 3 ? 1 : 0;
      a[o + i * 4 + 3] = nc > 3 ? (nc - 3) / 2 : 0;
    }
    for (let k = 0; k < 14; k++) a[o + RI_OFF + k] = off === k + 1 ? 1 : 0;
    let cross = 0;
    for (let k = 1; k < 4; k++) for (let i = 6 * k; i < 6 * k + 6; i++) if (b[i]) cross += b[i] * k;
    a[o + RI_NCROSS] = cross / 10;
  }
}

// ---- classification, terminal positions and sanity checks -------------------

type PosClass = 'over' | 'race' | 'crashed' | 'contact';

function classify(g: GBoard): PosClass {
  let nOppBack: number;
  let nBack: number;
  for (nOppBack = 24; nOppBack >= 0; --nOppBack) if (g[0][nOppBack]) break;
  for (nBack = 24; nBack >= 0; --nBack) if (g[1][nBack]) break;
  if (nBack < 0 || nOppBack < 0) return 'over';
  if (nBack + nOppBack <= 22) return 'race';
  const N = 6;
  for (const b of g) {
    const tot = total(b);
    if (tot <= N) return 'crashed';
    if (b[0] > 1) {
      if (tot <= N + b[0]) return 'crashed';
      if (1 + tot - (b[0] + b[1]) <= N && b[1] > 1) return 'crashed';
    } else if (tot <= N + (b[1] - 1)) return 'crashed';
  }
  return 'contact';
}

function evalOver(g: GBoard): Outputs {
  const out = [0, 0, 0, 0, 0] as Outputs;
  const sum = total;
  if (sum(g[0]) === 0) {
    if (sum(g[1]) === CHECKERS) {
      out[3] = 1;
      out[4] = Array.prototype.some.call(g[1], (x: number, i: number) => i >= 18 && x > 0) ? 1 : 0;
    }
    return out;
  }
  if (sum(g[1]) === 0) {
    out[0] = 1;
    if (sum(g[0]) === CHECKERS) {
      out[1] = 1;
      out[2] = Array.prototype.some.call(g[0], (x: number, i: number) => i >= 18 && x > 0) ? 1 : 0;
    }
  }
  return out;
}

function sanityCheck(g: GBoard, out: Outputs) {
  const ac = [0, 0];
  const back = [0, 0];
  const cross = [0, 0];
  const gammonCross = [1, 1];
  for (let s = 0; s < 2; s++) {
    const b = g[s];
    for (let q = 0; q < 4; q++) {
      let nciq = 0;
      for (let i = q * 6; i < q * 6 + 6; i++)
        if (b[i]) {
          back[s] = i;
          nciq += b[i];
        }
      ac[s] += nciq;
      cross[s] += (q + 1) * nciq;
      gammonCross[s] += q * nciq;
    }
    if (b[24]) {
      back[s] = 24;
      ac[s] += b[24];
      cross[s] += 5 * b[24];
      gammonCross[s] += 4 * b[24];
    }
  }
  const contact = back[0] + back[1] >= 24;
  const maxTurns = [cross[0] * 2, cross[1] * 2]; // no bearoff database (as gnubg -b)
  if (!contact && !maxTurns[1]) maxTurns[1] = 1;

  if (!contact && cross[0] > 4 * (maxTurns[1] - 1)) out[0] = 1;
  if (ac[0] < 15) out[1] = out[2] = 0;
  else if (!contact) {
    if (cross[1] > 8 * gammonCross[0]) out[1] = 0;
    else if (gammonCross[0] > 4 * (maxTurns[1] - 1)) out[1] = 1;
    if (back[0] < 18) out[2] = 0;
  }
  if (!contact && cross[1] > 4 * maxTurns[0]) out[0] = 0;
  if (ac[1] < 15) out[3] = out[4] = 0;
  else if (!contact) {
    if (cross[0] > 8 * gammonCross[1] - 4) out[3] = 0;
    else if (gammonCross[1] > 4 * maxTurns[0]) out[3] = 1;
    if (back[1] < 18) out[4] = 0;
  }
  if (out[1] > out[0]) out[1] = out[0];
  if (out[3] > 1 - out[0]) out[3] = 1 - out[0];
  if (out[2] > out[1]) out[2] = out[1];
  if (out[4] > out[3]) out[4] = out[3];
  if (contact) for (let i = 1; i < 5; i++) if (out[i] < 1e-4) out[i] = 0;
}

/**
 * Cubeless 0-ply evaluation for the side on roll (gnubg `eval` "static" line).
 * shortcut: no race-backgammon correction (EvalRaceBG needs bearoff databases); it only
 * matters in rare races where one side still has checkers in the other's home board.
 */
export function evaluate(g: GBoard): Outputs {
  if (!nets) throw new Error('gnubg nets not loaded');
  const pc = classify(g);
  if (pc === 'over') return evalOver(g);
  if (pc === 'race') raceInputs(g);
  else contactInputs(g, pc === 'crashed');
  const out = runNet(pc === 'race' ? nets.race : pc === 'crashed' ? nets.crashed : nets.contact);
  sanityCheck(g, out);
  return out;
}

// ---- cubeful money equity (Janowski), as in gnubg's 0-ply hint ---------------

/** Cube relative to the side on roll. */
type CubeSide = 'centre' | 'mine' | 'theirs';

const utility = (o: Outputs) => o[0] * 2 - 1 + (o[1] - o[3]) + (o[2] - o[4]);

function moneyLive(w: number, l: number, p: number, cube: CubeSide): number {
  if (cube === 'centre') {
    const tp = (l - 0.5) / (w + l + 0.5);
    const cp = (l + 1) / (w + l + 0.5);
    if (p < tp) return -l + ((-1 + l) * p) / tp;
    if (p < cp) return -1 + (2 * (p - tp)) / (cp - tp);
    return 1 + ((w - 1) * (p - cp)) / (1 - cp);
  }
  if (cube === 'mine') {
    const cp = (l + 1) / (w + l + 0.5);
    if (p < cp) return -l + ((1 + l) * p) / cp;
    return 1 + ((w - 1) * (p - cp)) / (1 - cp);
  }
  const tp = (l - 0.5) / (w + l + 0.5);
  if (p < tp) return -l + ((-1 + l) * p) / tp;
  return -1 + ((w + 1) * (p - tp)) / (1 - tp);
}

function cl2cf(o: Outputs, cube: CubeSide, x: number): number {
  if (o[0] <= 1e-7 || o[0] >= 0.9999999) return utility(o);
  const w = 1 + (o[1] + o[2]) / o[0];
  const l = 1 + (o[3] + o[4]) / (1 - o[0]);
  return utility(o) * (1 - x) + moneyLive(w, l, o[0], cube) * x;
}

/** Cube efficiency for Janowski's formula; gnubg uses different constants at >= 2 plies. */
function efficiency(g: GBoard, pc: PosClass, ctxPlies: number): number {
  const k = ctxPlies >= 2 ? 0 : 1;
  if (pc === 'over') return 0;
  if (pc !== 'race') return [0.68, 0.76][k];
  let pips = 0;
  for (let i = 0; i < 25; i++) pips += g[1][i] * (i + 1);
  return Math.min([0.7, 0.8][k], Math.max(0.6, pips * [0.00125, 0.0025][k] + [0.55, 0.6][k]));
}

// ---- n-ply cubeful search (EvaluatePositionCubeful4, FindBestMoveInEval, FindnSaveBestMoves)

/** gnubg's cubeinfo for money play. Sides are labels 0/1; nCube -1 = this cube position doesn't exist. */
interface CI {
  nCube: number;
  owner: -1 | 0 | 1;
  fMove: 0 | 1;
}
const NA: CI = { nCube: -1, owner: -1, fMove: 0 };
const flip = (f: 0 | 1) => (1 - f) as 0 | 1;
const cubeSide = (c: CI): CubeSide => (c.owner === -1 ? 'centre' : c.owner === c.fMove ? 'mine' : 'theirs');
const mayDouble = (c: CI) => c.owner === -1 || c.owner === c.fMove;

/** For each cube position: "no double" and, if the roller may double, "doubled" (MakeCubePos). */
function makeCubePos(cubes: CI[], invert: boolean): CI[] {
  const out: CI[] = [];
  for (const c of cubes) {
    const fMove = invert ? flip(c.fMove) : c.fMove;
    out.push(c.nCube > 0 ? { ...c, fMove } : NA);
    out.push(c.nCube > 0 && mayDouble(c) ? { nCube: c.nCube * 2, owner: flip(c.fMove), fMove } : NA);
  }
  return out;
}

/** Pick the better of no double / double-take / double-pass for each cube position (GetECF3). */
function getECF3(cf: number[], aci: CI[]): number[] {
  const res: number[] = [];
  for (let i = 0; i < aci.length; i += 2) {
    if (aci[i + 1].nCube > 0) {
      const nd = cf[i];
      const dt = 2 * cf[i + 1];
      res.push(dt >= nd && 1 >= nd ? (dt >= 1 ? 1 : dt) : nd);
    } else res.push(cf[i]);
  }
  return res;
}

interface Node {
  out: Outputs;
  cf: number[];
  /** Before the double/no-double choice: [no double, doubled (opponent owns the 2-cube)] for the first cube position. */
  raw: number[];
}

/** One side each, mover first. */
interface SearchBoard {
  me: Uint8Array;
  them: Uint8Array;
  g: GBoard; // [them, me], gnubg's order for `me` on roll
}
const searchBoard = (bytes: Uint8Array): SearchBoard => {
  const me = bytes.subarray(0, 25);
  const them = bytes.subarray(25, BOARD);
  return { me, them, g: [them, me] };
};
// The chosen reply at each search depth; the move generator's buffer is overwritten by the next roll.
const chosen = [0, 1, 2].map(() => searchBoard(new Uint8Array(BOARD)));

/** All 21 rolls, doubles counting once and the rest twice. */
const ROLL_LIST: [number, number][] = [];
for (let a = 1; a <= 6; a++) for (let b = 1; b <= a; b++) ROLL_LIST.push([a, b]);

/** Play the best reply to one roll, then evaluate the resulting position one ply shallower. */
function rollTerm(pos: SearchBoard, k: number, next: CI[], move: CI, ctx: number, plies: number): Term {
  const [a, b] = ROLL_LIST[k];
  const after = chosen[plies];
  bestReply(pos, a, b, move, ctx, after);
  return cubeful(after, next, { ...move, fMove: flip(move.fMove) }, ctx, plies - 1);
}

// ---- splitting a 2-ply node's 21 rolls across workers -------------------------

/** One top-level 2-ply search: everything another worker needs to compute any of its rolls. */
export interface SearchNode {
  key: string;
  board: Uint8Array;
  next: CI[];
  move: CI;
  ctx: number;
}
export type Term = Pick<Node, 'out' | 'cf'>;

const ready = new Map<string, Term[]>(); // rolls computed elsewhere
const READY_MAX = 100;
let wanted: Map<string, SearchNode> | null = null; // set while planning

export function computeRoll(node: SearchNode, k: number): Term {
  const { out, cf } = rollTerm(searchBoard(node.board), k, node.next, node.move, node.ctx, 2);
  return { out, cf };
}
export const ROLL_COUNT = ROLL_LIST.length;

export function supply(key: string, terms: Term[]) {
  if (ready.size >= READY_MAX) ready.delete(ready.keys().next().value!);
  ready.set(key, terms);
}

/**
 * Run `search` without doing its 2-ply work: it either finishes (everything needed was already
 * supplied) or returns the nodes still to compute. Their placeholder values are thrown away.
 */
export function plan<T>(search: () => T): { result: T } | { need: SearchNode[] } {
  wanted = new Map();
  try {
    const result = search();
    return wanted.size ? { need: [...wanted.values()] } : { result };
  } finally {
    wanted = null;
  }
}

/** Cubeless outputs and cubeful equities (one per cube position) with `pos.me` on roll. */
function cubeful(pos: SearchBoard, cubes: CI[], move: CI, ctx: number, plies: number): Node {
  const g = pos.g;
  const pc = classify(g);
  if (pc !== 'over' && plies > 0) {
    const next = makeCubePos(cubes, true);
    const sumO = [0, 0, 0, 0, 0];
    const sumC = new Array(next.length).fill(0);
    let terms: Term[] | undefined;
    if (plies === 2 && (wanted || ready.size)) {
      const key = `${String.fromCharCode(...pos.me, ...pos.them)}${ctx}${JSON.stringify([next, move])}`;
      terms = ready.get(key);
      if (!terms && wanted) {
        wanted.set(key, { key, board: Uint8Array.from([...pos.me, ...pos.them]), next, move, ctx });
        return { out: [0, 0, 0, 0, 0], cf: cubes.flatMap(() => [0, 0]), raw: cubes.flatMap(() => [0, 0]) };
      }
    }
    ROLL_LIST.forEach(([a, b], k) => {
      const w = a === b ? 1 : 2;
      const r = terms ? terms[k] : rollTerm(pos, k, next, move, ctx, plies);
      for (let i = 0; i < 5; i++) sumO[i] += w * r.out[i];
      for (let i = 0; i < next.length; i++) sumC[i] += w * r.cf[i];
    });
    const out: Outputs = [1 - sumO[0] / 36, sumO[3] / 36, sumO[4] / 36, sumO[1] / 36, sumO[2] / 36];
    const raw = sumC.map((x) => -x / 36);
    return { out, cf: getECF3(raw, makeCubePos(cubes, false)), raw };
  }
  const out = evaluate(g);
  const x = efficiency(g, pc, ctx);
  const here = makeCubePos(cubes, false);
  const raw = here.map((c) => (c.nCube > 0 ? cl2cf(out, cubeSide(c), x) : 0));
  return { out, cf: getECF3(raw, here), raw };
}

interface Scored {
  play: Play;
  score: number; // mover's cubeful equity
  score2: number; // mover's cubeless equity (tie-break)
  out: Outputs; // mover's cubeless outputs
}

/** ScoreMove: evaluate `after` (opponent on roll, as `after.me`), then invert. */
function scoreBoard(after: SearchBoard, ci: CI, ctx: number, plies: number): Omit<Scored, 'play'> {
  const ciOpp: CI = { ...ci, fMove: flip(ci.fMove) };
  const r = cubeful(after, [ciOpp], ciOpp, ctx, plies);
  const out: Outputs = [1 - r.out[0], r.out[3], r.out[4], r.out[1], r.out[2]];
  return { score: -r.cf[0], score2: utility(out), out };
}

const scored = new Map<string, Omit<Scored, 'play'>>();
const SCORED_MAX = 4000; // a few dozen turns

function scoreMove(play: Play, mover: Player, ci: CI, ctx: number, plies: number): Scored {
  const [them, me] = toGBoard(play.result, other(mover)); // the opponent is on roll after the play
  const bytes = new Uint8Array(BOARD);
  bytes.set(me);
  bytes.set(them, 25);
  // One turn asks about the same moves several times (hint, your rating, the ranked list), so keep their scores.
  const key = `${String.fromCharCode(...bytes)}${ci.nCube},${ci.owner},${ci.fMove},${ctx},${plies}`;
  let s = scored.get(key);
  if (!s) {
    s = scoreBoard(searchBoard(bytes), ci, ctx, plies);
    if (wanted?.size) return { play, ...s }; // may hold placeholders: don't remember it
    if (scored.size >= SCORED_MAX) scored.delete(scored.keys().next().value!);
    scored.set(key, s);
  }
  return { play, ...s };
}

const better = (a: Omit<Scored, 'play'>, b: Omit<Scored, 'play'>) => a.score > b.score || (a.score === b.score && a.score2 > b.score2);

// The roller's candidate positions for the current roll, seen from the opponent (who is then on roll).
let candidates: SearchBoard[] = [];
let candidateBytes = new Uint8Array(0);
const scores: number[] = [];
const keep: number[] = [];

/** The roller's move inside the search: pruning nets shortlist, then 0-ply picks (FindBestMoveInEval). */
function bestReply(pos: SearchBoard, a: number, b: number, ci: CI, ctx: number, into: SearchBoard) {
  const n = generate(pos.me, pos.them, a, b);
  if (n * BOARD > candidateBytes.length) {
    candidateBytes = new Uint8Array(2 * n * BOARD);
    candidates = Array.from({ length: 2 * n }, (_, i) => searchBoard(candidateBytes.subarray(i * BOARD, (i + 1) * BOARD)));
  }
  // Swap sides while copying: the opponent is on roll in every candidate.
  for (let i = 0, o = 0; i < n; i++, o += BOARD)
    for (let k = 0; k < 25; k++) {
      candidateBytes[o + k] = results[o + 25 + k];
      candidateBytes[o + 25 + k] = results[o + k];
    }
  const take = (i: number) => {
    into.me.set(candidates[i].me);
    into.them.set(candidates[i].them);
  };
  if (n === 1) return take(0); // includes "no legal move": the unchanged board
  const prune = 5 + Math.floor(Math.log2(n));
  const full = (list: number[] | null) => {
    let bestI = -1;
    let bestS: Omit<Scored, 'play'> | null = null;
    for (let k = 0; k < (list ? list.length : n); k++) {
      const i = list ? list[k] : k;
      const s = scoreBoard(candidates[i], ci, ctx, 0);
      if (!bestS || better(s, bestS)) [bestI, bestS] = [i, s];
    }
    take(bestI);
  };
  if (n <= prune) return full(null);

  keep.length = 0;
  let cls: PosClass | null = null;
  for (let i = 0; i < n; i++) {
    const g = candidates[i].g;
    const pc = classify(g);
    if (i === 0 ? pc === 'over' : pc !== cls) return full(null);
    cls = pc;
    const net = pc === 'race' ? nets!.pRace : pc === 'crashed' ? nets!.pCrashed : nets!.pContact;
    baseInputs(g, input);
    const out = runNet(net);
    sanityCheck(g, out);
    scores[i] = utility(out); // opponent's equity: lower is better for the roller
    // Keep the `prune` lowest scores; keep[0] holds the worst of those (gnubg's bmovesi).
    if (i < prune) {
      keep[i] = i;
      if (scores[i] > scores[keep[0]]) [keep[i], keep[0]] = [keep[0], i];
    } else if (scores[i] < scores[keep[0]]) {
      let m = 0;
      keep[0] = i;
      for (let k = 1; k < prune; k++) if (scores[keep[k]] > scores[keep[m]]) m = k;
      keep[0] = keep[m];
      keep[m] = i;
    }
  }
  full(keep);
}

// ---- bridge to the app's board model ----------------------------------------

export function toGBoard(pos: Position, onRoll: Player): [number[], number[]] {
  const side = (p: Player) => {
    const out = new Array<number>(25);
    for (let i = 0; i < 24; i++) out[i] = own(pos, p, i + 1);
    out[24] = pos.bar[p];
    return out;
  };
  return [side(other(onRoll)), side(onRoll)];
}

export interface RankedPlay {
  play: Play;
  /** Cubeful money equity for the mover, per unit cube (gnubg's "Eq."). */
  equity: number;
  win: number;
  winGammon: number;
  loseGammon: number;
  winBackgammon: number;
  loseBackgammon: number;
}

/**
 * Rank legal plays for `player` the way gnubg's `hint` does (FindnSaveBestMoves):
 * 0-ply: every play at 0-ply. 2-ply ("world class"): screen all plays at 0-ply, keep up to 8
 * within 0.16 of the best, then search those 2 plies deep. `cubeOwner`: null = centred.
 */
export function rankPlays(pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null, plies: 0 | 2 = 0): RankedPlay[] {
  const ci: CI = { nCube: 1, owner: cubeOwner === null ? -1 : cubeOwner === player ? 0 : 1, fMove: 0 };
  const sort = (xs: Scored[]) => xs.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
  let scored = sort(uniquePlays(legalPlays(pos, player, dice)).map((pl) => scoreMove(pl, player, ci, plies, 0)));
  if (plies === 2) {
    let n = 0;
    while (n < Math.min(scored.length, 8) && scored[n].score >= scored[0].score - 0.16) n++;
    if (n > 1) scored = sort(scored.slice(0, n).map((s) => scoreMove(s.play, player, ci, plies, plies)));
    else scored = scored.slice(0, 1);
  }
  return scored.map((s) => ({ play: s.play, equity: s.score, win: s.out[0], winGammon: s.out[1], loseGammon: s.out[3], winBackgammon: s.out[2], loseBackgammon: s.out[4] }));
}

/** Equity (same scale as rankPlays) of the play that leads to `result`, searched `plies` deep. */
export function playRanked(pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null, result: Position, plies: 0 | 2 = 2): RankedPlay {
  const ci: CI = { nCube: 1, owner: cubeOwner === null ? -1 : cubeOwner === player ? 0 : 1, fMove: 0 };
  const key = positionKey(result);
  const play = uniquePlays(legalPlays(pos, player, dice)).find((pl) => positionKey(pl.result) === key);
  if (!play) throw new Error('not a legal play');
  const s = scoreMove(play, player, ci, plies, plies);
  return { play, equity: s.score, win: s.out[0], winGammon: s.out[1], loseGammon: s.out[3], winBackgammon: s.out[2], loseBackgammon: s.out[4] };
}

export type CubeAction = 'no double' | 'double, take' | 'double, pass' | 'too good';

export interface CubeDecision {
  /** Normalised cubeful money equities for `player` (per unit of the current cube), as gnubg shows them. */
  nd: number;
  dt: number;
  dp: 1;
  proper: CubeAction;
  /** Cubeless win chance and the highest win chance at which the opponent can still take (Janowski live-cube take point). */
  win: number;
  takeLimit: number;
  plies: 0 | 2;
  /** Cubeless [win, win gammon, win backgammon, lose gammon, lose backgammon] for `player`; old saves lack it. */
  probs?: [number, number, number, number, number];
}

/**
 * gnubg's cube decision for `player` about to roll at `pos` (FindCubeDecision), money play, no Jacoby.
 * shortcut: money equity even in matches, add match equities when the MET lands.
 */
export function cubeDecision(pos: Position, player: Player, cubeOwner: Player | null, plies: 0 | 2 = 2): CubeDecision {
  const ci: CI = { nCube: 1, owner: cubeOwner === null ? -1 : cubeOwner === player ? 0 : 1, fMove: 0 };
  const bytes = new Uint8Array(BOARD);
  const [them, me] = toGBoard(pos, player);
  bytes.set(me);
  bytes.set(them, 25);
  const r = cubeful(searchBoard(bytes), [ci], ci, plies, plies);
  const nd = r.raw[0];
  const dt = 2 * r.raw[1];
  const proper: CubeAction = nd > 1 && dt > 1 ? 'too good' : dt >= nd && 1 >= nd ? (dt >= 1 ? 'double, pass' : 'double, take') : 'no double';
  const o = evaluate(toGBoard(pos, player));
  const w = 1 + (o[3] + o[4]) / (1 - o[0] || 1); // the taker's average win, per game won
  const l = 1 + (o[1] + o[2]) / (o[0] || 1);
  return { nd, dt, dp: 1, proper, win: o[0], takeLimit: 1 - (l - 0.5) / (w + l + 0.5), plies, probs: [o[0], o[1], o[2], o[3], o[4]] };
}

export const playEquity = (pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null, result: Position, plies: 0 | 2 = 2) =>
  playRanked(pos, player, dice, cubeOwner, result, plies).equity;
