// Copyright the GNU Backgammon authors (gnubg.weights) and the Shesh Besh Tour contributors.
// This script and its output are free software under the GNU GPL version 3 or
// later, with NO WARRANTY; see COPYING.
// Converts GNU Backgammon's text weights file (gnubg.weights, GPL-3.0) into the
// compact binary the app loads: src/engine/gnubg-nets.bin.
// Usage: node scripts/convert-gnubg-weights.mjs path/to/gnubg.weights
// Keeps the six nets in file order: contact, race, crashed, then the pruning nets
// (contact, crashed, race) used to pick replies quickly in 2-ply search.
import { readFileSync, writeFileSync } from 'node:fs';

const lines = readFileSync(process.argv[2], 'utf8').split('\n');
if (!lines[0].startsWith('GNU Backgammon 1.01')) throw new Error('not a gnubg 1.01 weights file');

let at = 1;
const parts = [];
for (let net = 0; net < 6; net++) {
  const [nIn, nHid, nOut, , betaH, betaO] = lines[at++].trim().split(/\s+/);
  const count = +nIn * +nHid + +nHid * +nOut + +nHid + +nOut;
  const header = new Int32Array([+nIn, +nHid, +nOut]);
  const floats = new Float32Array(2 + count);
  floats[0] = +betaH;
  floats[1] = +betaO;
  for (let k = 0; k < count; k++) floats[2 + k] = parseFloat(lines[at++]);
  parts.push(Buffer.from(header.buffer), Buffer.from(floats.buffer));
}
writeFileSync(new URL('../src/engine/gnubg-nets.bin', import.meta.url), Buffer.concat(parts));
console.log('wrote src/engine/gnubg-nets.bin');
