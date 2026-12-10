import type { LastReview } from './review';

/** Finished, reviewable games kept on this device (device-local: never sent to the cloud copy). */
export const HISTORY_MAX = 10;
/** Serialized size above which the oldest games are dropped, so localStorage (about 5 MB) keeps room for the rest. */
export const HISTORY_MAX_BYTES = 2_000_000;

const size = (lr: LastReview) => JSON.stringify(lr).length;

/** Newest first, de-duplicated by `at`, at most `max` games and `maxBytes` of JSON (the newest game is always kept). */
export function pushHistory(history: LastReview[] | undefined, lr: LastReview, max = HISTORY_MAX, maxBytes = HISTORY_MAX_BYTES): LastReview[] {
  const out = [lr, ...(history ?? []).filter((h) => h.at !== lr.at)].sort((a, b) => b.at - a.at).slice(0, max);
  let bytes = size(out[0]);
  let keep = 1;
  while (keep < out.length && bytes + size(out[keep]) <= maxBytes) bytes += size(out[keep++]);
  return out.slice(0, keep);
}

/** Saves from before the history existed: start it from the last review. Anything malformed is dropped. */
export function migrateHistory(history: unknown, lastReview: LastReview | null | undefined): LastReview[] {
  const list = Array.isArray(history) ? history.filter((h): h is LastReview => !!h && Array.isArray(h.entries) && typeof h.at === 'number') : null;
  if (list) return lastReview && !list.length ? [lastReview] : list.slice(0, HISTORY_MAX);
  return lastReview ? [lastReview] : [];
}

/** The same profile without the device-local history, for the cloud copy and backup codes. */
export const withoutHistory = <T extends { history?: LastReview[] }>(p: T): T => ({ ...p, history: [] });
