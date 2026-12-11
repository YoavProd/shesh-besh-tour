import { errorRates, LastReview } from './review';

/** Fewer rated decisions than this and a PR says little. */
export const SMALL_SAMPLE = 20;

export type PastSort = 'date' | 'pr';
export interface PastFilter {
  /** null = every bot. */
  botId: string | null;
  /** null = every length; 0 = money game. Games saved before lengths were kept have none and only show under "all". */
  length: number | null;
  sort: PastSort;
}
export const ALL_PAST: PastFilter = { botId: null, length: null, sort: 'date' };

export const lengthLabel = (n: number) => (n === 0 ? 'Money' : `${n}-pt`);

/** Distinct bots and lengths in the history, for the filter chips (bots in first-seen order, lengths ascending). */
export function pastOptions(history: LastReview[]): { bots: string[]; lengths: number[] } {
  const bots: string[] = [];
  const lengths = new Set<number>();
  for (const lr of history) {
    if (!bots.includes(lr.botId)) bots.push(lr.botId);
    if (typeof lr.length === 'number') lengths.add(lr.length);
  }
  return { bots, lengths: [...lengths].sort((a, b) => a - b) };
}

/** Filter, then sort: newest first, or best (lowest) PR first with unrated games last. */
export function filterPast(history: LastReview[], f: PastFilter): LastReview[] {
  const out = history.filter((lr) => (f.botId === null || lr.botId === f.botId) && (f.length === null || lr.length === f.length));
  if (f.sort === 'date') return out.sort((a, b) => b.at - a.at);
  const pr = new Map(out.map((lr) => [lr, errorRates(lr.entries).pr]));
  return out.sort((a, b) => {
    const x = pr.get(a) ?? null, y = pr.get(b) ?? null;
    if (x === null || y === null) return x === y ? b.at - a.at : x === null ? 1 : -1;
    return x - y || b.at - a.at;
  });
}
