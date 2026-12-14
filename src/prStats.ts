import { rated, type LastReview, type ReviewEntry } from './review';

/**
 * SH-8: one small record per finished game, so error-rate stats can cover months of play.
 * (The past games list keeps only the last 10 full reviews, and only on this device.)
 * Sums and counts, not a finished PR, so pooled rates and decision counts stay exact.
 */
export interface GameSum {
  at: number;
  botId: string;
  won: boolean;
  /** 'train', 'table' or 'champ'; missing for games picked up from the past games list. */
  mode?: string;
  /** 0 = money game, otherwise match length; missing when unknown. */
  length?: number;
  /** Checker plays: [equity lost, rated decisions]. */
  c: [number, number];
  /** Cube decisions: [equity lost, rated decisions]. */
  k: [number, number];
}

/** Records kept (about 100 bytes each). */
export const PR_LOG_MAX = 2000;
/** Below this many rated decisions the numbers swing a lot (one match's PR is about ±2.5). */
export const SMALL_SAMPLE = 200;

const sum = (es: ReviewEntry[]): [number, number] => [es.reduce((t, e) => t + e.loss, 0), es.length];

export function gameSum(lr: LastReview, extra: { mode?: string; length?: number } = {}): GameSum {
  const r = lr.entries.filter(rated);
  return { at: lr.at, botId: lr.botId, won: lr.won, ...extra, c: sum(r.filter((e) => e.kind !== 'cube')), k: sum(r.filter((e) => e.kind === 'cube')) };
}

/** Newest first, de-duplicated by `at`, capped. */
export function pushSum(log: GameSum[] | undefined, s: GameSum, max = PR_LOG_MAX): GameSum[] {
  return [s, ...(log ?? []).filter((x) => x.at !== s.at)].sort((a, b) => b.at - a.at).slice(0, max);
}

/** Saves from before the log: start it from the past games kept on this device. */
export function seedPrLog(log: unknown, history: LastReview[]): GameSum[] {
  let out: GameSum[] = Array.isArray(log) ? log.filter((s): s is GameSum => !!s && typeof s.at === 'number' && Array.isArray(s.c) && Array.isArray(s.k)) : [];
  for (const lr of history) if (!out.some((s) => s.at === lr.at)) out = pushSum(out, gameSum(lr));
  return out;
}

export type Window = '7d' | '30d' | '90d' | 'max';
export const WINDOWS: [Window, string][] = [['7d', '7D'], ['30d', '30D'], ['90d', '90D'], ['max', 'Max']];
const DAYS: Record<Window, number> = { '7d': 7, '30d': 30, '90d': 90, max: Infinity };

export const inWindow = (log: GameSum[], w: Window, now = Date.now()) => log.filter((s) => now - s.at <= DAYS[w] * 86_400_000);

const pr = ([loss, n]: [number, number]) => (n ? (500 * loss) / n : null);
const add = (a: [number, number], b: [number, number]): [number, number] => [a[0] + b[0], a[1] + b[1]];

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface PrSummary {
  games: number;
  wins: number;
  /** Rated decisions (checker plays and cube decisions). */
  decisions: number;
  /** Pooled over every decision (the XG/Galaxy way): 500 × total equity lost ÷ decisions. */
  mean: number | null;
  /** Middle of the per-game PRs (games with at least one rated decision). */
  median: number | null;
  checker: number | null;
  cube: number | null;
  small: boolean;
}

export function summarizePr(log: GameSum[]): PrSummary {
  let c: [number, number] = [0, 0];
  let k: [number, number] = [0, 0];
  const per: number[] = [];
  for (const s of log) {
    c = add(c, s.c);
    k = add(k, s.k);
    const g = pr(add(s.c, s.k));
    if (g !== null) per.push(g);
  }
  const decisions = c[1] + k[1];
  return { games: log.length, wins: log.filter((s) => s.won).length, decisions, mean: pr(add(c, k)), median: median(per), checker: pr(c), cube: pr(k), small: decisions < SMALL_SAMPLE };
}

/** Per opponent, most games first. */
export function byBot(log: GameSum[]): { botId: string; s: PrSummary }[] {
  const ids = [...new Set(log.map((s) => s.botId))];
  return ids.map((botId) => ({ botId, s: summarizePr(log.filter((x) => x.botId === botId)) })).sort((a, b) => b.s.games - a.s.games);
}
