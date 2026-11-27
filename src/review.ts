import { BAR, Move, own, Position, positionKey } from './engine/board';
import type { RankedPlay } from './engine/gnubg';

export type Tone = 'best' | 'good' | 'doubtful' | 'error' | 'blunder';
export const TONES: Tone[] = ['best', 'good', 'doubtful', 'error', 'blunder'];
export const TONE_LABEL: Record<Tone, string> = { best: 'Best', good: 'Good', doubtful: 'Doubtful', error: 'Error', blunder: 'Blunder' };

/** GNU Backgammon's skill thresholds on equity lost against the best play. */
export const toneOf = (loss: number): Tone => (loss < 0.0005 ? 'best' : loss < 0.04 ? 'good' : loss < 0.08 ? 'doubtful' : loss < 0.16 ? 'error' : 'blunder');

/** One rated human turn of a training game. */
export interface ReviewEntry {
  start: Position;
  dice: [number, number];
  played: Move[];
  best: Move[];
  loss: number;
  playedText: string;
  bestText: string;
  why: string;
  bestWin: number;
  /** Ranked alternatives (absent in reviews saved before this existed). */
  alts?: Alt[];
}

/** One ranked play: equity and [win, win gammon, win backgammon, lose gammon, lose backgammon] for the mover. */
export interface Alt {
  moves: Move[];
  equity: number;
  probs: [number, number, number, number, number];
  plies: 0 | 2;
}

export interface LastReview {
  botId: string;
  won: boolean;
  entries: ReviewEntry[];
  at: number;
}

/** 0–100 score: each move is worth 100·e^(−4·loss), averaged. */
export const accuracy = (entries: ReviewEntry[]): number | null =>
  entries.length ? Math.round(entries.reduce((t, e) => t + 100 * Math.exp(-4 * e.loss), 0) / entries.length) : null;

export const countTones = (entries: ReviewEntry[]) => {
  const c: Record<Tone, number> = { best: 0, good: 0, doubtful: 0, error: 0, blunder: 0 };
  for (const e of entries) c[toneOf(e.loss)]++;
  return c;
};

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const NUM = ['', 'a', 'two', 'three', 'four'];

function sentence(m: Move, n: number) {
  const c = n > 1 ? `${NUM[n]} checkers` : 'a checker';
  if (m.from === BAR) return `bring ${c} in from the bar onto point ${m.to}`;
  if (m.to === 0) return `bear ${c} off from point ${m.from}`;
  return `move ${c} from point ${m.from} to point ${m.to}${m.hit ? ', hitting the opponent' : ''}`;
}

/** Plain-English description of a play; identical consecutive moves (doubles) are merged. */
export function describe(moves: Move[]): string {
  const out: string[] = [];
  for (let i = 0; i < moves.length; ) {
    let n = 1;
    while (moves[i + n] && moves[i + n].from === moves[i].from && moves[i + n].to === moves[i].to) n++;
    out.push(sentence(moves[i], n));
    i += n;
  }
  return out.length ? `${cap(out.join(', then '))}.` : 'Pass.';
}

const blots = (q: Position) => Array.from({ length: 24 }, (_, i) => own(q, 0, i + 1)).filter((n) => n === 1).length;

/** Why the best play is strong, in words. */
export function why(start: Position, bestMoves: Move[], bestResult: Position, playedResult: Position | null, bot: string): string {
  const w: string[] = [];
  const hits = bestMoves.filter((m) => m.hit).length;
  if (hits) w.push(`it hits ${bot}'s ${hits > 1 ? 'checkers and sends them' : 'checker and sends it'} back to the start`);
  const made: number[] = [];
  for (let p = 1; p <= 24; p++) if (own(bestResult, 0, p) >= 2 && own(start, 0, p) < 2) made.push(p);
  if (made.length) w.push(`it builds ${made.length > 1 ? 'safe points' : 'a safe point'} on ${made.join(' and ')} that ${bot} can't land on`);
  if (playedResult && blots(bestResult) < blots(playedResult)) w.push('it leaves fewer of your checkers alone where they could be hit');
  if (bestMoves.some((m) => m.to === 0)) w.push('it gets checkers off the board');
  return w.length ? `Why: ${w.join('; ')}.` : 'Overall it gives you the strongest position.';
}

/** Board points (1–24) a play touches, for highlighting. */
export const pointsOf = (moves: Move[]): number[] => [...new Set(moves.flatMap((m) => [m.from, m.to]).filter((p) => p >= 1 && p <= 24))];

const toAlt = (r: RankedPlay, plies: 0 | 2): Alt => ({
  moves: r.play.moves,
  equity: r.equity,
  probs: [r.win, r.winGammon, r.winBackgammon, r.loseGammon, r.loseBackgammon],
  plies,
});

/** Top `n` plays (2-ply ones first, then 0-ply fill), always including the played one. */
export function assembleAlts(top2: RankedPlay[], top0: RankedPlay[], played: RankedPlay, n = 5): Alt[] {
  const out = top2.map((r) => toAlt(r, 2));
  const seen = new Set(top2.map((r) => positionKey(r.play.result)));
  for (const r of top0) if (out.length < n && !seen.has(positionKey(r.play.result))) (seen.add(positionKey(r.play.result)), out.push(toAlt(r, 0)));
  if (!seen.has(positionKey(played.play.result))) out.push(toAlt(played, 2));
  return out;
}

/** Standard notation, e.g. "13/7 8/7*", "bar/22", "6/off"; doubles merge as "8/5(2)". */
export function notate(moves: Move[]): string {
  const out: string[] = [];
  for (let i = 0; i < moves.length; ) {
    const m = moves[i];
    let n = 1;
    while (moves[i + n] && moves[i + n].from === m.from && moves[i + n].to === m.to) n++;
    out.push(`${m.from === BAR ? 'bar' : m.from}/${m.to === 0 ? 'off' : m.to}${m.hit ? '*' : ''}${n > 1 ? `(${n})` : ''}`);
    i += n;
  }
  return out.join(' ') || 'pass';
}
