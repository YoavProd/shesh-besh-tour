/**
 * Authoring helper for lesson positions.
 *   npx vite-node scripts/xg.ts build --me "24:2,13:5,8:3,6:5" --opp "24:2,13:5,8:3,6:5" --dice 43
 *   npx vite-node scripts/xg.ts rank "XGID=..."
 * Points are numbered from each side's own view (24 = back checker, 1 = ace point, "bar" = on the bar).
 * --me is the player on roll (upper case in the XGID); --opp is the opponent, in the OPPONENT's own numbering.
 */
import { readFileSync } from 'node:fs';
import { loadNets, rankPlays } from '../src/engine/gnubg';
import { parseIds } from '../src/engine/ids';
import { notate } from '../src/lessons/notation';

const [cmd, ...rest] = process.argv.slice(2);
const arg = (n: string) => { const i = rest.indexOf(`--${n}`); return i < 0 ? '' : rest[i + 1]; };

const parseSide = (s: string) => {
  const pts = new Array(26).fill(0); // index 1..24, 25 = bar
  let total = 0;
  for (const part of s.split(',').filter(Boolean)) {
    const [p, c] = part.split(':');
    const n = Number(c);
    pts[p === 'bar' ? 25 : Number(p)] += n;
    total += n;
  }
  return { pts, total };
};
const L = (n: number, up: boolean) => (n ? String.fromCharCode((up ? 64 : 96) + n) : '-');

if (cmd === 'build') {
  const me = parseSide(arg('me'));
  const opp = parseSide(arg('opp'));
  let board = L(opp.pts[25], false);
  for (let i = 1; i <= 24; i++) board += me.pts[i] ? L(me.pts[i], true) : L(opp.pts[25 - i], false);
  board += L(me.pts[25], true);
  console.log(`XGID=${board}:0:0:1:${arg('dice') || '00'}:0:0:0:0:10`);
  console.log(`checkers: me ${me.total} (need 15 incl. borne off), opp ${opp.total}`);
  for (let i = 1; i <= 24; i++) if (me.pts[i] && opp.pts[25 - i]) console.log(`CONFLICT on point ${i}: both sides occupy it`);
} else if (cmd === 'rank') {
  const b = readFileSync('src/engine/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  const s = parseIds(rest[0]);
  if (!s || !s.dice) throw new Error('unreadable XGID or no dice');
  for (const plies of [0, 2] as const) {
    console.log(`--- ${plies}-ply`);
    rankPlays(s.pos, s.onRoll, s.dice, s.cube.owner, plies).slice(0, 6).forEach((r) => console.log(`${r.equity.toFixed(3).padStart(7)}  win ${(r.win * 100).toFixed(1)}%  gammon ${(r.winGammon * 100).toFixed(1)}%  lose-gammon ${(r.loseGammon * 100).toFixed(1)}%  ${notate(r.play.moves)}`));
  }
} else console.log('usage: build | rank');
