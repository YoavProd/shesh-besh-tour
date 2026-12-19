import type { RollEntry } from './dice-stats';
import { BAR, Move, Player, Position, positionKey } from './engine/board';
import type { CubeDecision, RankedPlay } from './engine/gnubg';
import { explain } from './explain';
import { explainCube } from './explainCube';

export type Tone = 'best' | 'good' | 'doubtful' | 'error' | 'blunder';
export const TONES: Tone[] = ['best', 'good', 'doubtful', 'error', 'blunder'];
export const TONE_LABEL: Record<Tone, string> = { best: 'Best', good: 'Good', doubtful: 'Doubtful', error: 'Error', blunder: 'Blunder' };

/** GNU Backgammon's skill thresholds on equity lost against the best play. */
export const toneOf = (loss: number): Tone => (loss < 0.0005 ? 'best' : loss < 0.04 ? 'good' : loss < 0.08 ? 'doubtful' : loss < 0.16 ? 'error' : 'blunder');

/** One rated human checker play of a training game (`kind` is absent in older saves). */
export interface MoveEntry {
  kind?: 'move';
  start: Position;
  dice: [number, number];
  played: Move[];
  best: Move[];
  loss: number;
  playedText: string;
  bestText: string;
  why: string;
  /** The numbers behind `why`: hit chances, points made, win and gammon chances (absent in older saves). */
  more?: string[];
  /** Kind of position: Opening, Race, Attack (blitz), Holding game ... */
  theme?: string;
  bestWin: number;
  /** Ranked alternatives (absent in reviews saved before this existed). */
  alts?: Alt[];
}

/** One ranked play: equity and [win, win gammon, win backgammon, lose gammon, lose backgammon] for the mover. */
export interface Alt {
  moves: Move[];
  equity: number;
  probs: [number, number, number, number, number];
}

export type CubeLabel = 'Missed double' | 'Wrong double' | 'Wrong take' | 'Wrong pass';

/** One rated cube decision: the human doubling (or not), or taking/passing the bot's double. */
export interface CubeEntry {
  kind: 'cube';
  start: Position;
  /** The cube before the decision. */
  cube: { value: number; owner: Player | null };
  /** Who was deciding whether to double (the human, or the bot when the human answers a double). */
  doubler: Player;
  action: 'double' | 'no double' | 'take' | 'pass';
  /** gnubg's normalised cubeful equities for the doubler. */
  d: CubeDecision;
  loss: number;
  label: CubeLabel | null;
  why: string;
  /** The numbers behind `why`, one per line; absent in older saves. */
  more?: string[];
  theme?: string;
}

export type ReviewEntry = MoveEntry | CubeEntry;

export interface LastReview {
  botId: string;
  won: boolean;
  entries: ReviewEntry[];
  at: number;
  /** The finished game's dice (older saves lack them). */
  seed?: string;
  rollLog?: RollEntry[];
  /** Points you won (+) or lost (−) this game, cube and gammons included. */
  points?: number;
}

/** 0–100 score: each move is worth 100·e^(−4·loss), averaged. */
export const accuracy = (entries: ReviewEntry[]): number | null =>
  entries.length ? Math.round(entries.reduce((t, e) => t + 100 * Math.exp(-4 * e.loss), 0) / entries.length) : null;

export const countTones = (entries: ReviewEntry[]) => {
  const c: Record<Tone, number> = { best: 0, good: 0, doubtful: 0, error: 0, blunder: 0 };
  for (const e of entries) c[toneOf(e.loss)]++;
  return c;
};

/** XG-style error rate: 500 × equity lost per rated decision. Forced checker plays (a single ranked alt) don't count; old saves without `alts` do. */
export const rated = (e: ReviewEntry) => e.kind === 'cube' || !e.alts || e.alts.length > 1;
const rate = (es: ReviewEntry[]) => (es.length ? (500 * es.reduce((t, e) => t + e.loss, 0)) / es.length : null);

/** Overall PR plus checker and cube error rates (null when there were no such decisions). */
export const errorRates = (entries: ReviewEntry[]) => {
  const r = entries.filter(rated);
  return { pr: rate(r), checker: rate(r.filter((e) => e.kind !== 'cube')), cube: rate(r.filter((e) => e.kind === 'cube')) };
};
// shortcut: bot decisions aren't rated (a 2-ply search per bot turn), add them to the worker queue after the bot's turn to show bot PR.

export const PR_BANDS: [number, string][] = [[4, 'World class'], [8, 'Expert'], [14, 'Intermediate'], [Infinity, 'Beginner']];
export const prBand = (pr: number) => PR_BANDS.find(([max]) => pr < max)![1];
export const PR_LEGEND =
  'PR (performance rating) is the average equity you gave away per decision, scaled so it is easy to read. Lower is better: under 4 is world class, under 8 expert, under 14 intermediate, above that beginner. Checker plays are your moves; cube decisions are when you doubled, took or passed.';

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

/** One-line reason the best play is better (see explain.ts for the full comparison). `playedResult` is your play, when it differs. */
export function why(start: Position, bestMoves: Move[], bestResult: Position, playedResult: Position | null, bot: string): string {
  return explain(start, { moves: bestMoves, result: bestResult }, playedResult ? { moves: [], result: playedResult } : null, bot).headline;
}

/** Board points (1–24) a play touches, for highlighting. */
export const pointsOf = (moves: Move[]): number[] => [...new Set(moves.flatMap((m) => [m.from, m.to]).filter((p) => p >= 1 && p <= 24))];

const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * Rate one cube decision from gnubg's analysis `d` (equities are the doubler's). null when it isn't worth reviewing:
 * a "no double" that wasn't close. Loss = equity given up against the proper action.
 */
export function cubeEntry(start: Position, cube: CubeEntry['cube'], doubler: Player, action: CubeEntry['action'], d: CubeDecision, opp: string): CubeEntry | null {
  const doubled = Math.min(d.dt, 1); // the opponent picks the take or pass that is worse for the doubler
  const closeCall = d.nd - doubled < 0.08;
  if (action === 'no double' && !closeCall) return null;
  const loss = Math.max(0, action === 'no double' ? doubled - d.nd : action === 'double' ? d.nd - doubled : action === 'take' ? d.dt - 1 : 1 - d.dt);
  const label: CubeLabel | null = loss < 0.0005 ? null : action === 'no double' ? 'Missed double' : action === 'double' ? 'Wrong double' : action === 'take' ? 'Wrong take' : 'Wrong pass';
  const takerWin = pct(1 - d.win);
  const takePt = pct(1 - d.takeLimit);
  const why =
    action === 'take' || action === 'pass'
      ? d.dt > 1
        ? `You should pass: you're only about ${takerWin} to win, below the roughly ${takePt} you need to take.`
        : `You should take: you're about ${takerWin} to win, above the roughly ${takePt} you need, so it's worth playing on at the higher stakes.`
      : d.proper === 'too good'
        ? `You're so far ahead that it's better not to double: play on and try to win a gammon.${action === 'double' ? ` ${opp} would have passed and you'd only win 1 point.` : ''}`
        : d.proper === 'no double'
          ? action === 'double'
            ? `It was too early to double: you're about ${pct(d.win)} to win, not enough of a lead, and the cube would give ${opp} the chance to double you back.`
            : `Right to wait: you're about ${pct(d.win)} to win, not quite enough of a lead to double yet.`
          : d.proper === 'double, take'
            ? action === 'double'
              ? `Good double: you're a clear favourite (about ${pct(d.win)} to win) and ${opp} can still take.`
              : `You should have doubled: you're a clear favourite (about ${pct(d.win)} to win) and ${opp} should still take.`
            : action === 'double'
              ? `Good double: you're so far ahead that ${opp} should give up the game.`
              : `You should have doubled: you're so far ahead that ${opp} should give up the game, and you'd win right away.`;
  // With win and gammon chances on hand, give the reasons behind the verdict instead of the bare percentages.
  const ex = explainCube(start, d, doubler, doubler === 0 ? opp : 'you');
  if (!ex) return { kind: 'cube', start, cube, doubler, action, d, loss, label, why };
  const doubles = d.proper === 'double, take' || d.proper === 'double, pass';
  const right = action === 'double' ? doubles : action === 'no double' ? !doubles : action === 'take' ? d.dt <= 1 : d.dt > 1;
  const opener = right
    ? ''
    : action === 'double'
      ? d.proper === 'too good' ? 'Too good to double. ' : 'Too early to double. '
      : action === 'no double' ? 'You should have doubled. ' : action === 'take' ? 'You should have passed. ' : 'You should have taken. ';
  return { kind: 'cube', start, cube, doubler, action, d, loss, label, why: opener + ex.headline, more: ex.details, theme: ex.theme };
}

const toAlt = (r: RankedPlay): Alt => ({
  moves: r.play.moves,
  equity: r.equity,
  probs: [r.win, r.winGammon, r.winBackgammon, r.loseGammon, r.loseBackgammon],
});

/**
 * Top `n` plays, all at 2-ply, best first, always including the played one. `top2` are the plays
 * the 2-ply screen kept; the list is filled from the 0-ply order, re-searching each fill play with `deepen`.
 */
export function assembleAlts(top2: RankedPlay[], top0: RankedPlay[], played: RankedPlay, deepen: (r: RankedPlay) => RankedPlay, n = 5): Alt[] {
  const out = [...top2];
  const seen = new Set(top2.map((r) => positionKey(r.play.result)));
  for (const r of top0) if (out.length < n && !seen.has(positionKey(r.play.result))) (seen.add(positionKey(r.play.result)), out.push(deepen(r)));
  if (!seen.has(positionKey(played.play.result))) out.push(played);
  return out.sort((a, b) => b.equity - a.equity).map(toAlt);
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

/** Short human form for feedback cards: "13 → 7 (hit), 8 → 7"; doubles merge as "8 → 5 ×2". */
export function brief(moves: Move[]): string {
  const out: string[] = [];
  for (let i = 0; i < moves.length; ) {
    const m = moves[i];
    let n = 1;
    while (moves[i + n] && moves[i + n].from === m.from && moves[i + n].to === m.to) n++;
    out.push(`${m.from === BAR ? 'bar' : m.from} → ${m.to === 0 ? 'off' : m.to}${m.hit ? ' (hit)' : ''}${n > 1 ? ` ×${n}` : ''}`);
    i += n;
  }
  return out.join(', ') || 'pass';
}

/**
 * An equity loss as the winning chances it gives up, e.g. "−6%" (one point of equity is about 50 points of winning chances,
 * gammons folded in). Tiny losses read "<1%", none reads "–".
 */
/**
 * Where a play's cost comes from, in whole winning-chance points: `wins` is the plain drop in win chance against the
 * better play, `rest` is what gammons and the cube add on top (negative when the play wins back gammons). total = wins + rest.
 */
export function costParts(loss: number, bestWin: number, playWin: number): { total: number; wins: number; rest: number } {
  const total = Math.max(0, Math.round(loss * 50));
  const wins = Math.round((bestWin - playWin) * 100);
  return { total, wins, rest: total - wins };
}

/** "3% fewer wins + 1% gammons & cube": the cost split into its two parts, empty when there is no cost. */
export function costSplit(loss: number, bestWin: number, playWin: number): string {
  const { total, wins, rest } = costParts(loss, bestWin, playWin);
  if (total < 1) return '';
  const w = wins > 0 ? `${wins}% fewer wins` : wins < 0 ? `${-wins}% more wins` : 'same wins';
  if (rest === 0) return w;
  return rest > 0 ? `${w} + ${rest}% gammons & cube` : `${w}, ${-rest}% back in gammons & cube`;
}

export function chancesCost(loss: number): string {
  if (loss <= 0) return '–';
  const n = Math.round(loss * 50);
  return n < 1 ? '<1%' : `−${n}%`;
}
