/** The reveal: rank the day's games, find where each pair split, and pick the blunder of the day. */
import { BOTS } from '../economy';
import { applyStep, canStep, type Move, type Position, positionKey } from '../engine/board';
import { type CubeEntry, type MoveEntry, notate, type ReviewEntry, toneOf } from '../review';
import type { BlunderOfDay, DailyResult, RankRow, Reveal, RevealStatus, Split, SplitSide, TableIdentity, TableSeat } from './types';

/** Equity differences under this count as the same quality of choice. */
/** Losses closer than this are a draw: small equity gaps (often gammon value) read as nonsense next to near-equal win chances. */
const EVEN = 0.02;

/** The position after the human (player 0) plays `moves` from `start`; null when the moves don't apply there. */
export function applyMoves(start: Position, moves: Move[]): Position | null {
  let pos = start;
  for (const m of moves) {
    if (!canStep(pos, 0, m.from, m.die)) return null;
    pos = applyStep(pos, 0, m.from, m.die).pos;
  }
  return pos;
}

/** A key for a play's outcome: the resulting position, or (if the moves can't be replayed) the sorted notation. */
function playKey(start: Position, moves: Move[]): string {
  const r = applyMoves(start, moves);
  return r ? positionKey(r) : 'moves:' + moves.map((m) => `${m.from}/${m.to}`).sort().join(' ');
}

const isCube = (e: ReviewEntry): e is CubeEntry => e.kind === 'cube';
const sortedDice = (d: [number, number]) => [...d].sort((x, y) => x - y).join(',');

/** The human's (player 0) winning chance in a cube position. */
const cubeWin = (e: CubeEntry): number | null => (typeof e.d?.win === 'number' ? (e.doubler === 0 ? e.d.win : 1 - e.d.win) : null);

/** The correct cube action, as the player would have said it. */
export function correctCube(e: CubeEntry): CubeEntry['action'] {
  if (e.action === 'take' || e.action === 'pass') return e.d.dt > 1 ? 'pass' : 'take';
  return e.d.proper === 'double, take' || e.d.proper === 'double, pass' ? 'double' : 'no double';
}

function moveWin(e: MoveEntry): number | null {
  const key = playKey(e.start, e.played);
  const alt = e.alts?.find((a) => playKey(e.start, a.moves) === key);
  if (alt) return alt.probs[0];
  if (e.loss < 0.0005 || key === playKey(e.start, e.best)) return typeof e.bestWin === 'number' ? e.bestWin : null;
  return null;
}

function side(id: TableIdentity, e: ReviewEntry): SplitSide {
  const base = { playerId: id.playerId, name: id.name, loss: e.loss, tone: toneOf(e.loss) };
  return isCube(e)
    ? { ...base, played: [], playedText: e.action, action: e.action, win: cubeWin(e) }
    : { ...base, played: e.played, playedText: notate(e.played), win: moveWin(e) }; // the entry's own text is a sentence for the review; the reveal shows notation
}

/** The first decision where a and b faced the same position (and dice) and chose differently; null when they never did. */
export function firstSplit(a: { id: TableIdentity; result: DailyResult }, b: { id: TableIdentity; result: DailyResult }): Split | null {
  const ea = a.result.entries;
  const eb = b.result.entries;
  for (let i = 0; i < Math.min(ea.length, eb.length); i++) {
    const x = ea[i];
    const y = eb[i];
    if (isCube(x) !== isCube(y)) return null;
    if (positionKey(x.start) !== positionKey(y.start)) return null;
    let differ: boolean;
    if (isCube(x) && isCube(y)) {
      if (x.doubler !== y.doubler || x.cube.value !== y.cube.value || x.cube.owner !== y.cube.owner) return null;
      differ = x.action !== y.action;
    } else {
      const mx = x as MoveEntry;
      const my = y as MoveEntry;
      if (sortedDice(mx.dice) !== sortedDice(my.dice)) return null;
      differ = playKey(mx.start, mx.played) !== playKey(my.start, my.played);
    }
    if (!differ) continue;
    const sa = side(a.id, x);
    const sb = side(b.id, y);
    const winner = Math.abs(sa.loss - sb.loss) < EVEN ? 'even' : sa.loss < sb.loss ? 'a' : 'b';
    if (isCube(x)) {
      const best = correctCube(x);
      return { kind: 'cube', turn: i + 1, start: x.start, a: sa, b: sb, bestText: best, winner, why: x.why };
    }
    const m = x as MoveEntry;
    return { kind: 'move', turn: i + 1, start: m.start, dice: m.dice, a: sa, b: sb, bestText: notate(m.best), winner, why: m.why };
  }
  return null;
}

/** A short stamp for the worst decision of the day. */
export function blunderCaption(e: ReviewEntry): string {
  if (isCube(e)) {
    switch (e.action) {
      case 'pass':
        return 'Passed a double that was a take';
      case 'take':
        return 'Took a double that was a pass';
      case 'double':
        return e.d.proper === 'too good' ? 'Doubled when too good to double' : 'Doubled too early';
      default:
        return 'Missed a double';
    }
  }
  const t = toneOf(e.loss);
  const what = t === 'blunder' ? 'a blunder' : t === 'error' ? 'an error' : t === 'doubtful' ? 'a doubtful play' : 'a small slip';
  return `Played ${notate(e.played)} — ${what}`;
}

/** Build the day's reveal for `me` from the table's seats (seats may include me; those without a result are waiting). */
export function buildReveal(me: TableIdentity, mine: DailyResult, seats: TableSeat[]): Reveal {
  const byId = new Map<string, TableSeat>();
  for (const s of seats) if (!byId.has(s.playerId)) byId.set(s.playerId, s);
  byId.set(me.playerId, { playerId: me.playerId, name: me.name, playedAt: mine.at, result: mine });
  const all = [...byId.values()];
  const played = all.filter((s) => s.result && s.result.day === mine.day) as (TableSeat & { result: DailyResult })[];

  const order = (s: TableSeat & { result: DailyResult }) => s.result.accuracy ?? -1;
  const ranked = played
    .map((s, i) => ({ s, i }))
    .sort((p, q) => Number(!!p.s.result.resigned) - Number(!!q.s.result.resigned) || order(q.s) - order(p.s) || q.s.result.points - p.s.result.points || p.i - q.i)
    .map((p) => p.s);
  const ranking: RankRow[] = ranked.map((s) => ({
    playerId: s.playerId,
    name: s.name,
    accuracy: s.result.accuracy,
    won: s.result.won,
    points: s.result.points,
    ...(s.result.resigned ? { resigned: true } : {}),
    decisions: s.result.entries.length,
    you: s.playerId === me.playerId,
  }));

  const meSide = { id: me, result: mine };
  const splits = ranked
    .filter((s) => s.playerId !== me.playerId)
    .map((s) => ({ with: s.playerId, name: s.name, split: firstSplit(meSide, { id: { playerId: s.playerId, name: s.name }, result: s.result }) }));

  // Lead with the split against the player just above you, else just below, else the nearest one that split at all.
  const at = ranked.findIndex((s) => s.playerId === me.playerId);
  const nearest = [...splits].sort((p, q) => {
    const dp = ranked.findIndex((s) => s.playerId === p.with) - at;
    const dq = ranked.findIndex((s) => s.playerId === q.with) - at;
    return Math.abs(dp) - Math.abs(dq) || dp - dq;
  });
  const headline = nearest.find((s) => s.split)?.split ?? null;

  let blunder: BlunderOfDay | null = null;
  for (const s of ranked)
    for (const [i, e] of s.result.entries.entries())
      if (e.loss >= 0.0005 && (!blunder || e.loss > blunder.loss))
        blunder = { playerId: s.playerId, name: s.name, entry: e, loss: e.loss, caption: blunderCaption(e), turn: i + 1 };
  // The same play as in the headline split, on another turn: say so, or it reads as contradicting the split.
  if (blunder && headline && !isCube(blunder.entry) && blunder.turn !== headline.turn) {
    const same = [headline.a, headline.b].find((x) => x.playerId === blunder!.playerId);
    if (same && !same.action && same.playedText === notate(blunder.entry.played))
      blunder.caption += blunder.turn! > headline.turn ? ' (a later turn)' : ' (an earlier turn)';
  }

  const others = all.filter((s) => s.playerId !== me.playerId && !played.includes(s as TableSeat & { result: DailyResult }));
  const waiting = others.filter((s) => s.playedAt === null).map((s) => s.name);
  const sealed = others.filter((s) => s.playedAt !== null).map((s) => s.name);
  return { day: mine.day, houseId: mine.houseId, ranking, splits, headline, blunder, waiting, sealed };
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Thu 18 Dec' for '2026-12-18'. */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return Number.isNaN(t.getTime()) ? day : `${DAYS[t.getUTCDay()]} ${d} ${MONTHS[m - 1]}`;
}

const pct = (x: number | null) => (x === null ? '' : ` (${Math.round(x * 100)}%)`);
const cubeVerb: Record<NonNullable<SplitSide['action']>, string> = { double: 'doubled', 'no double': 'held the cube', take: 'took', pass: 'passed' };
const sideText = (s: SplitSide) => `${s.name} ${s.action ? cubeVerb[s.action] : `played ${s.playedText}`}${s.action ? '' : pct(s.win)}`;

/** While someone can still play, a share must not give away scores or moves. */
export const spoils = (r: Reveal, status: RevealStatus) => status === 'offline' || status === 'unposted' || (status === 'ok' && r.waiting.length > 0);

/** The names in a teaser, alphabetical so the order says nothing about who did better. */
export const playedNames = (r: Reveal) => [...r.ranking.map((x) => x.name), ...r.sealed].sort((a, b) => a.localeCompare(b));

/** "Abba and Yoav split at move 1." with no moves or verdict; '' without a split. */
export function splitTeaser(r: Reveal): string {
  const h = r.headline;
  if (!h) return '';
  const [a, b] = [h.a.name, h.b.name].sort((x, y) => x.localeCompare(y));
  return `${a} and ${b} split at move ${h.turn}.`;
}

/** The WhatsApp message: a few lines of results plus the invite link. */
export function shareText(r: Reveal, tableName: string, link: string, status: RevealStatus = 'ok', past = false): string {
  const lines = [['The Table', tableName.trim(), dayLabel(r.day)].filter(Boolean).join(' · ')];
  const house = BOTS.find((b) => b.id === r.houseId)?.name ?? 'the House';
  if (spoils(r, status)) {
    const done = playedNames(r);
    const total = done.length + r.waiting.length;
    lines.push(status === 'ok' ? `${done.length} of ${total} played: ${done.join(', ')}.` : `Played: ${done.join(', ')}.`);
    const teaser = splitTeaser(r);
    if (teaser) lines.push(teaser);
    if (r.waiting.length) lines.push(`${r.waiting.join(', ')}: your turn.`);
    lines.push(`Same dice for you: ${link}`);
    return lines.join('\n');
  }
  if (r.ranking.length <= 1) {
    const me = r.ranking[0];
    const acc = me?.accuracy;
    const outcome = me ? (me.resigned ? ', resigned' : me.won ? ', won' : ', lost') : '';
    lines.push(`I played today's dice against ${house}: ${acc === null || acc === undefined ? 'no rated moves' : `${acc}% accuracy`}${outcome}.`);
    lines.push(`Play the same dice and see who reads them better: ${link}`);
    return lines.join('\n');
  }
  r.ranking.forEach((row, i) => lines.push(`${i + 1}. ${row.name} ${row.accuracy ?? '–'}${row.resigned ? ` (resigned after ${row.decisions})` : ''}`));
  const h = r.headline;
  if (h) {
    const verdict = h.winner === 'even' ? 'Both fine.' : `${(h.winner === 'a' ? h.a : h.b).name} was right.`;
    lines.push(`Split at move ${h.turn}: ${sideText(h.a)}, ${sideText(h.b)}. ${verdict}`);
  }
  if (r.waiting.length && !past) lines.push(`Still to play: ${r.waiting.join(', ')}.`);
  lines.push(`${past ? "Today's dice" : 'Same dice for you'}: ${link}`);
  return lines.join('\n');
}
