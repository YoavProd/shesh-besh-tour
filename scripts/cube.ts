/**
 * Authoring helper: cube decisions for lesson positions, 0-ply and 2-ply.
 *   npx vite-node scripts/cube.ts "XGID=..." ["XGID=..." ...]
 */
import { readFileSync } from 'node:fs';
import { cubeDecision, loadNets } from '../src/engine/gnubg';
import { parseIds } from '../src/engine/ids';
import { bestCubeAnswer } from '../src/lessons/grade';

const b = readFileSync('src/engine/gnubg-nets.bin');
loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);

for (const x of process.argv.slice(2)) {
  const s = parseIds(x);
  if (!s) throw new Error(`unreadable XGID: ${x}`);
  console.log(`\n${x}  onRoll=${s.onRoll} owner=${s.cube.owner} doubled=${s.doubled}`);
  for (const plies of [0, 2] as const) {
    const d = cubeDecision(s.pos, s.onRoll, s.cube.owner, plies);
    console.log(`${plies}-ply  nd=${d.nd.toFixed(3)} dt=${d.dt.toFixed(3)} win=${d.win.toFixed(3)} takeLimit=${d.takeLimit.toFixed(3)} proper=${d.proper} best=${bestCubeAnswer(d, s.doubled)}`);
  }
}
