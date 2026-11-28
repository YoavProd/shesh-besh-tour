import { allHome, Position, positionKey } from './engine/board';
import { LastReview, ReviewEntry, Tone, toneOf } from './review';

/**
 * The blunder log (TL-1): every mistake from every analysed game, kept on the device.
 *
 * Policies: only the player's own decisions; doubtful (loss >= 0.04) and worse are stored, doubtful is hidden by
 * default; one entry per position + decision ("seen N times", worst loss shown); re-analysing a game replaces its
 * entries; no cap; worst first, then newest.
 */
export type Phase = 'opening' | 'midgame' | 'race' | 'bearoff';
export const PHASES: Phase[] = ['opening', 'midgame', 'race', 'bearoff'];
export const PHASE_LABEL: Record<Phase, string> = { opening: 'Opening', midgame: 'Midgame', race: 'Race', bearoff: 'Bear-off' };

export type Kind = 'checker' | 'cube';

/** Smallest equity loss that is logged (GNU Backgammon's "doubtful"). */
export const MIN_LOSS = 0.04;
/** The player's first turns of a game count as the opening. */
export const OPENING_TURNS = 6;

export interface LogEntry {
  /** Representative entry: `${game}:${index}`. */
  id: string;
  /** Game it comes from (its end time), the representative's. */
  game: number;
  /** Every game this exact decision occurred in; `seenIn.length` is "seen N times". */
  seenIn: number[];
  botId: string;
  /** Opponent level 1–4. */
  level: number;
  phase: Phase;
  /** The rated decision without the ranked alternatives (they're only needed on the review screen). */
  entry: ReviewEntry;
}

export interface Filters {
  /** Empty = every size from doubtful up. */
  sizes: Tone[];
  /** Empty = both. */
  types: Kind[];
  /** Empty = every phase. */
  phases: Phase[];
  /** Opponent levels; empty = every bot. */
  levels: number[];
}

/** Doubtful is stored but hidden until asked for. */
export const DEFAULT_FILTERS: Filters = { sizes: ['error', 'blunder'], types: [], phases: [], levels: [] };
export const SIZES: Tone[] = ['blunder', 'error', 'doubtful'];

export const kindOf = (e: ReviewEntry): Kind => (e.kind === 'cube' ? 'cube' : 'checker');

/** Whether the two sides can still hit each other (absolute indices: player 0 runs 23 → 0, player 1 runs 0 → 23). */
export function hasContact(s: Position): boolean {
  let hi = s.bar[0] > 0 ? 24 : -1;
  let lo = s.bar[1] > 0 ? -1 : 24;
  for (let i = 0; i < 24; i++) {
    if (s.points[i] > 0) hi = Math.max(hi, i);
    if (s.points[i] < 0) lo = Math.min(lo, i);
  }
  return hi > lo;
}

/** `turn` is how many of the player's checker plays came before this one in the game. */
export function phaseOf(s: Position, turn: number): Phase {
  if (allHome(s, 0) || allHome(s, 1)) return 'bearoff';
  if (!hasContact(s)) return 'race';
  return turn < OPENING_TURNS ? 'opening' : 'midgame';
}

/** One decision, identified by what was on the board and what was asked. */
export function decisionKey(e: ReviewEntry): string {
  const p = positionKey(e.start);
  if (e.kind === 'cube') return `${p}|cube|${e.cube.value}|${e.cube.owner ?? '-'}|${e.action}`;
  return `${p}|${[...e.dice].sort().join('')}`;
}

const strip = (e: ReviewEntry): ReviewEntry => (e.kind === 'cube' ? e : { ...e, alts: undefined });

const byWorst = (a: LogEntry, b: LogEntry) => b.entry.loss - a.entry.loss || Math.max(...b.seenIn) - Math.max(...a.seenIn);

/** Drop one game from the log (a deleted game, or the first step of re-logging it). */
export function removeGame(log: LogEntry[], game: number): LogEntry[] {
  const out: LogEntry[] = [];
  for (const l of log) {
    const seenIn = l.seenIn.filter((g) => g !== game);
    if (seenIn.length) out.push(seenIn.length === l.seenIn.length ? l : { ...l, seenIn });
  }
  return out;
}

/**
 * Log a finished game's mistakes. Safe to run again on the same game: its old entries are replaced first, and a
 * mistake that deeper analysis no longer rates as one simply isn't re-added.
 */
export function logGame(log: LogEntry[], lr: LastReview, level: number): LogEntry[] {
  const game = lr.at;
  const next = removeGame(log, game);
  const index = new Map(next.map((l, i) => [decisionKey(l.entry), i]));
  let turn = 0;
  lr.entries.forEach((e, k) => {
    const t = turn;
    if (e.kind !== 'cube') turn++;
    if (e.loss < MIN_LOSS) return;
    const at = index.get(decisionKey(e));
    if (at !== undefined) {
      const old = next[at];
      const worse = e.loss > old.entry.loss;
      next[at] = { ...old, seenIn: [...old.seenIn, game], ...(worse ? { id: `${game}:${k}`, game, botId: lr.botId, level, phase: phaseOf(e.start, t), entry: strip(e) } : {}) };
      return;
    }
    index.set(decisionKey(e), next.length);
    next.push({ id: `${game}:${k}`, game, seenIn: [game], botId: lr.botId, level, phase: phaseOf(e.start, t), entry: strip(e) });
  });
  return next;
}

/** What the log shows for these filters: worst equity loss first, then newest. */
export function applyFilters(log: LogEntry[], f: Filters): LogEntry[] {
  return log
    .filter((l) => {
      const tone = toneOf(l.entry.loss);
      return (f.sizes.length ? f.sizes.includes(tone) : tone !== 'best' && tone !== 'good') && (!f.types.length || f.types.includes(kindOf(l.entry))) && (!f.phases.length || f.phases.includes(l.phase)) && (!f.levels.length || f.levels.includes(l.level));
    })
    .sort(byWorst);
}

export const isDefaultFilters = (f: Filters) => f.sizes.join() === DEFAULT_FILTERS.sizes.join() && !f.types.length && !f.phases.length && !f.levels.length;
/** How many filter groups differ from "show everything the log shows by default". */
export const activeFilters = (f: Filters) => (f.sizes.join() === DEFAULT_FILTERS.sizes.join() ? 0 : 1) + (f.types.length ? 1 : 0) + (f.phases.length ? 1 : 0) + (f.levels.length ? 1 : 0);
