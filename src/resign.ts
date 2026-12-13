import type { Level } from './bots';
import { DEFAULT_MET, matchEquity, MetId } from './engine/met';
import type { Cube, MatchState, Rng, WinKind } from './engine/game';

/** Cubeless chances for the side on roll: win, win gammon, win backgammon, lose gammon, lose backgammon (gnubg's order). */
export type Probs = [number, number, number, number, number];

export interface ResignCtx {
  cube: Cube;
  match: MatchState;
  met?: MetId;
}

export interface ResignOffer {
  kind: WinKind;
  /** Points the bot would win, already capped by what it still needs in a match. */
  points: number;
}

const MULT: Record<WinKind, number> = { single: 1, gammon: 2, backgammon: 3 };
const KINDS: WinKind[] = ['single', 'gammon', 'backgammon'];

/** Points a game ending as `kind` is worth at the current cube; in a match, never more than the winner still needs. */
export function gamePoints(kind: WinKind, ctx: ResignCtx, winner: 0 | 1): number {
  const pts = MULT[kind] * ctx.cube.value;
  return ctx.match.length > 0 ? Math.min(pts, ctx.match.length - ctx.match.score[winner]) : pts;
}

/** The levels you can resign at. Levels that cost the same collapse into the cheapest one (e.g. a gammon when the bot needs 1 point). */
export function resignOffers(ctx: ResignCtx): ResignOffer[] {
  const out: ResignOffer[] = [];
  for (const kind of KINDS) {
    const points = gamePoints(kind, ctx, 1);
    if (!out.some((o) => o.points === points)) out.push({ kind, points });
  }
  return out;
}

/** Flip the on-roll chances to the other side's point of view. */
export const flip = (p: Probs): Probs => [1 - p[0], p[3], p[4], p[1], p[2]];

/**
 * What playing on is worth to the bot (the side not resigning), given the human is on roll with chances `human`.
 * Money play: cubeless equity in points. Match play: the bot's match-winning chance (0-1).
 * shortcut: cubeless, so cube ownership and recube vig are ignored.
 */
export function botValueOfPlayingOn(human: Probs, ctx: ResignCtx): number {
  const b = flip(human);
  const single = (x: number, y: number) => x - y;
  const parts: [number, WinKind, 0 | 1][] = [
    [single(b[0], b[1]), 'single', 1],
    [single(b[1], b[2]), 'gammon', 1],
    [b[2], 'backgammon', 1],
    [single(1 - b[0], b[3]), 'single', 0],
    [single(b[3], b[4]), 'gammon', 0],
    [b[4], 'backgammon', 0],
  ];
  if (ctx.match.length === 0) return parts.reduce((s, [p, k, w]) => s + (w === 1 ? p : -p) * MULT[k] * ctx.cube.value, 0);
  return parts.reduce((s, [p, k, w]) => s + p * botMatchEquity(ctx, w, gamePoints(k, ctx, w)), 0);
}

/** The bot's chance of winning the match after `winner` takes `points` more. Player 0 is the human. */
export function botMatchEquity(ctx: ResignCtx, winner: 0 | 1, points: number): number {
  const s = [...ctx.match.score];
  s[winner] += points;
  const post = ctx.match.crawford || ctx.match.crawfordDone;
  return 1 - matchEquity(ctx.match.length - s[0], ctx.match.length - s[1], post, ctx.met ?? DEFAULT_MET);
}

/** How far each level can misjudge a resignation, in points (the weakest accepts or refuses almost at random). */
export const RESIGN_NOISE: Record<Level, number> = { 1: 0.8, 2: 0.4, 3: 0.15, 4: 0 };
/** One point of money equity is worth about this much match equity at typical scores. */
const POINT_AS_MATCH_EQUITY = 0.1;

/** Whether a bot of `level` accepts a resignation worth `offer.points` to it, with the human on roll at chances `human`. */
export function botAcceptsResign(level: Level, human: Probs, offer: ResignOffer, ctx: ResignCtx, rng: Rng = Math.random): boolean {
  const noise = (rng() * 2 - 1) * RESIGN_NOISE[level];
  const playOn = botValueOfPlayingOn(human, ctx);
  if (ctx.match.length === 0) return offer.points >= playOn - noise;
  return botMatchEquity(ctx, 1, offer.points) >= playOn - noise * POINT_AS_MATCH_EQUITY;
}

/** Below this chance of winning, a bot on roll considers resigning (it never resigns a game it can still win). */
export const BOT_RESIGN_MAX_WIN = 0.005;
/** A worse result counts as "still possible" above this chance, so the bot resigns at the level that covers it. */
const STILL_POSSIBLE = 0.05;

/**
 * Whether the bot, on roll with chances `bot` (its own point of view), resigns, and at which level.
 * It resigns only a lost game, at the cheapest level that covers what it will likely lose, and never repeats a level you refused.
 * The points are what you would win, capped by what you still need in a match.
 */
export function botResignOffer(bot: Probs | null, ctx: ResignCtx, refused: WinKind[] = []): ResignOffer | null {
  if (!bot || bot[0] >= BOT_RESIGN_MAX_WIN) return null;
  const need: WinKind = bot[4] > STILL_POSSIBLE ? 'backgammon' : bot[3] > STILL_POSSIBLE ? 'gammon' : 'single';
  const from = KINDS.indexOf(need);
  for (const kind of KINDS.slice(from)) {
    const points = gamePoints(kind, ctx, 0);
    if (refused.some((k) => gamePoints(k, ctx, 0) >= points)) continue;
    return { kind, points };
  }
  return null;
}
