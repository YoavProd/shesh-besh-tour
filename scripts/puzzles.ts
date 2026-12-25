/**
 * Authoring helper: builds the puzzle-of-the-day pool (src/puzzles/pool.ts) from positions already in the repo.
 *   npx vite-node scripts/puzzles.ts
 *
 * Sources: lesson quiz items (authored "why"), GNU Backgammon fixture positions, opening rolls and second-roll
 * replies. Every checker position is graded at 2-ply and kept only with a clear best play (gap >= GAP to the
 * runner-up); cube items are kept when the right call wins by GAP or more. Generated items get their "why" from
 * explain.ts, the same plain-language reasons the game review uses.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { initialPosition, Player, Position, positionKey } from '../src/engine/board';
import { cubeDecision, loadNets, playRanked, rankPlays, type RankedPlay } from '../src/engine/gnubg';
import { parseIds, xgid, type IdState } from '../src/engine/ids';
import { legalPlays, uniquePlays } from '../src/engine/moves';
import { explain, features, themeOf } from '../src/explain';
import { LESSONS } from '../src/lessons';
import { bestCubeAnswer, cubeVerdict } from '../src/lessons/grade';
import { notate } from '../src/lessons/notation';
import { POOL } from '../src/puzzles/pool';
import type { QuizItem } from '../src/lessons/types';
import type { Puzzle, PuzzleTheme, Difficulty } from '../src/puzzles/types';

const b = readFileSync('src/engine/gnubg-nets.bin');
loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);

const GAP = 0.04;
/** Opening positions are plentiful: cap them so the pool keeps a spread of themes (lessons add more). */
const OPENING_CAP = 22;

const mirror = (p: Position): Position => ({ points: p.points.map((_, i) => -p.points[23 - i]), bar: [p.bar[1], p.bar[0]], off: [p.off[1], p.off[0]] });
const state = (pos: Position, dice: [number, number]): IdState => ({
  pos,
  onRoll: 0,
  cube: { value: 1, owner: null },
  dice,
  doubled: false,
  match: { length: 0, score: [0, 0], crawford: false, crawfordDone: false },
});

const difficulty = (gap: number): Difficulty => (gap >= 0.15 ? 'easy' : gap >= 0.07 ? 'medium' : 'hard');

const THEME: Record<string, PuzzleTheme> = {
  Opening: 'Opening',
  'Attack (blitz)': 'Blitz',
  'Bear-off with contact': 'Bear-off',
  'Holding game': 'Holding',
  'Priming game': 'Priming',
  'Middle game': 'Middle game',
  Race: 'Race',
};
const LESSON_THEME: Record<string, PuzzleTheme> = { priming: 'Priming', blitz: 'Blitz', 'bear-off-safe': 'Bear-off', 'adv-bear-in': 'Bear-off', 'opening-replies': 'Opening', 'opening-replies-2': 'Opening', 'race-pip-count': 'Race' };

/** The 2-ply best play and runner-up, with the gap between them (the runner-up rescored at 2-ply when the screen dropped it). */
function topTwo(pos: Position, dice: [number, number]): { best: RankedPlay; second: RankedPlay; gap: number } | null {
  if (uniquePlays(legalPlays(pos, 0, dice)).length < 3) return null; // forced or near-forced: not a puzzle
  const ranked = rankPlays(pos, 0, dice, null, 2);
  const best = ranked[0];
  let second = ranked[1];
  if (!second) {
    const zero = rankPlays(pos, 0, dice, null, 0).find((r) => positionKey(r.play.result) !== positionKey(best.play.result));
    if (!zero) return null;
    second = playRanked(pos, 0, dice, null, zero.play.result, 2);
  }
  return { best, second, gap: best.equity - second.equity };
}

/** How much better the best play does, as games out of 100 (or gammons, when both win as often). */
function inGames(best: RankedPlay, second: RankedPlay): string {
  const n = (x: number) => Math.round(x * 100);
  const other = notate(second.play.moves);
  const [w, w2, g, g2, l, l2] = [best.win, second.win, best.winGammon, second.winGammon, best.loseGammon, second.loseGammon].map(n);
  const wins = w === w2 ? `You win about ${w} games in 100, the same as with ${other}` : `You win about ${w} games in 100, against ${w2} for ${other}`;
  if (w > w2) return `${wins}.`;
  if (g > g2) return `${wins}, but more of your wins are gammons: ${g} instead of ${g2}.`;
  if (l < l2) return `${wins}, but you lose fewer gammons: ${l} instead of ${l2}.`;
  return `${wins}. It is very close.`;
}
const probs = (r: RankedPlay) => [r.win, r.winGammon, r.winBackgammon, r.loseGammon, r.loseBackgammon] as [number, number, number, number, number];

function themeFor(pos: Position, best: RankedPlay): PuzzleTheme {
  const t = THEME[themeOf(pos, features(best.play.result, 0), 0)] ?? 'Middle game';
  // A race with everything home is a bear-off.
  if (t === 'Race' && pos.points.slice(6).every((n) => n <= 0) && !pos.bar[0]) return 'Bear-off';
  return t;
}

const out: Puzzle[] = [];
const seen = new Set<string>();
const add = (p: Puzzle) => {
  if (seen.has(p.xgid)) return false;
  seen.add(p.xgid);
  out.push(p);
  return true;
};

/** A generated checker puzzle: why = explain.ts headline plus how often each play wins. */
function generated(id: string, pos: Position, dice: [number, number], theme?: PuzzleTheme): Puzzle | null {
  const t = topTwo(pos, dice);
  if (!t || t.gap < GAP) return null;
  const ex = explain(pos, { moves: t.best.play.moves, equity: t.best.equity, probs: probs(t.best), result: t.best.play.result }, { moves: t.second.play.moves, equity: t.second.equity, probs: probs(t.second), result: t.second.play.result }, 'your opponent', 'the next best move');
  const best = notate(t.best.play.moves);
  const why = `${ex.headline.replace(/ \(\d\.\d+\)/, '')} ${inGames(t.best, t.second)}`;
  return { id, kind: 'checker', xgid: xgid(state(pos, dice)), best, why, theme: theme ?? themeFor(pos, t.best), difficulty: difficulty(t.gap), gap: Math.round(t.gap * 1000) / 1000 };
}

// ---- 1. lesson quiz items ----
let lessonN = 0;
/** Race cube decisions that were lesson questions until the race lesson moved ahead of the cube; they stay as puzzles. */
const RACE_CUBE: QuizItem[] = [
  { kind: 'cube', xgid: 'XGID=-ABAABABAABA-aaaaababaaba-:0:0:1:00:0:0:0:0:10', best: 'no double', why: 'You lead by only 2 steps and win about 63 games in 100. That is not enough yet: in a race, wait until you lead by about 8 steps for every 100 you need.' },
  { kind: 'cube', xgid: 'XGID=-ABAABABAABAaa-baabaaabaa-:0:0:1:00:0:0:0:0:10', best: 'double', why: 'You lead by 10 steps and win about 78 games in 100. They can still just take, but after one good roll of yours they would pass, so double now.' },
  { kind: 'cube', xgid: 'XGID=-AC-CAAAA-ABAab-abaaac-c--:0:0:-1:D:0:0:0:0:10', best: 'take', why: 'You are 6 steps behind, 95 to 89, and still win about 30 games in 100. You need about 25 to take, so take.' },
];
const items = LESSONS.flatMap((l) => (l.id === 'race-pip-count' ? RACE_CUBE.map((q, i) => ({ l, q, id: `race:${i}` })) : l.quiz.map((q, i) => ({ l, q, id: `lesson:${l.id}:${i}` }))));
items.forEach(({ l, q, id }) => {
  const s = parseIds(q.xgid)!;
  if (q.kind === 'cube') {
    const d = cubeDecision(s.pos, s.onRoll, s.cube.owner, 2);
    const right = bestCubeAnswer(d, s.doubled);
    const wrong = s.doubled ? (right === 'take' ? 'pass' : 'take') : right === 'double' ? 'no double' : 'double';
    const gap = cubeVerdict(d, s.doubled, wrong).loss;
    if (gap < GAP) return;
    if (add({ id, kind: 'cube', xgid: q.xgid, best: right, why: q.why, theme: 'Cube', difficulty: difficulty(gap), gap: Math.round(gap * 1000) / 1000 })) lessonN++;
    return;
  }
  if (s.onRoll !== 0) throw new Error(`${id}: expected the human on roll`);
  const t = topTwo(s.pos, s.dice!);
  if (!t || t.gap < GAP) return;
  if (add({ id, kind: 'checker', xgid: q.xgid, best: notate(t.best.play.moves), why: q.why, theme: LESSON_THEME[l.id] ?? themeFor(s.pos, t.best), difficulty: difficulty(t.gap), gap: Math.round(t.gap * 1000) / 1000 })) lessonN++;
});
console.log(`lessons: ${lessonN}`);

// ---- 2. engine fixtures ----
type Case = { pos: Position; p: Player; dice: [number, number] };
const fx = JSON.parse(readFileSync('src/engine/gnubg.fixture.json', 'utf8')) as { cases: Case[]; twoPly: { cases: Case[] } };
let fxN = 0;
[...fx.cases, ...fx.twoPly.cases].forEach((c, i) => {
  const pos = c.p === 0 ? c.pos : mirror(c.pos);
  if (pos.bar[0] >= 2) return; // two on the bar: mostly forced entering
  const p = generated(`fixture:${i}`, pos, c.dice);
  if (p && add(p)) fxN++;
});
console.log(`fixtures: ${fxN}`);

// ---- 3. opening rolls and second-roll replies ----
const ROLLS: [number, number][] = [];
for (let a = 1; a <= 6; a++) for (let d = 1; d <= a; d++) ROLLS.push([a, d]);
let openN = 0;
for (const r of ROLLS.filter(([a, d]) => a !== d)) {
  const p = generated(`opening:${r[0]}${r[1]}`, initialPosition(), r, 'Opening');
  if (p && openN < OPENING_CAP && add(p)) openN++;
}
// Replies: the opponent opens with gnubg's best play, then you roll. One per opening, from the middle of the clear ones.
for (const o of ROLLS.filter(([a, d]) => a !== d)) {
  const opened = rankPlays(initialPosition(), 1, o, null, 2)[0].play.result;
  const cands = ROLLS.map((r) => generated(`reply:${o[0]}${o[1]}-${r[0]}${r[1]}`, opened, r, 'Opening')).filter((p): p is Puzzle => !!p);
  cands.sort((a, b) => b.gap - a.gap);
  const pick = cands.length ? [cands[Math.floor(cands.length / 2)]] : [];
  for (const p of pick) if (openN < OPENING_CAP && add(p)) openN++;
}
console.log(`opening: ${openN}`);

const counts = (k: keyof Puzzle) => out.reduce<Record<string, number>>((m, p) => ((m[String(p[k])] = (m[String(p[k])] ?? 0) + 1), m), {});
console.log(`total: ${out.length}`, counts('theme'), counts('difficulty'), counts('kind'));

// Puzzles already in the pool keep their place, so a rebuild with the same positions never changes a day's puzzle.
const place = new Map(POOL.map((p, i) => [p.xgid, i]));
out.sort((x, y) => (place.get(x.xgid) ?? Infinity) - (place.get(y.xgid) ?? Infinity) || 0);

const body = out.map((p) => `  ${JSON.stringify(p)},`).join('\n');
writeFileSync(
  'src/puzzles/pool.ts',
  `// Generated by scripts/puzzles.ts: do not edit by hand. Re-run the script to rebuild.\n// Changing this list changes which puzzle each day shows (daily.ts walks a fixed shuffle of it).\nimport type { Puzzle } from './types';\n\nexport const POOL: Puzzle[] = [\n${body}\n];\n`,
);
