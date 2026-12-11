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

/** Saves from before the history existed (no `history` at all): start it from the last review. An empty list stays empty (the player cleared it). */
export function migrateHistory(history: unknown, lastReview: LastReview | null | undefined): LastReview[] {
  if (!Array.isArray(history)) return lastReview ? [lastReview] : [];
  return history.filter((h): h is LastReview => !!h && Array.isArray(h.entries) && typeof h.at === 'number').slice(0, HISTORY_MAX);
}

/**
 * The past games to keep when a backup or cloud copy replaces this device's profile (neither carries any):
 * this device's list, plus the incoming last game when it is one this device has not seen.
 */
export function carryHistory(local: { history: LastReview[]; lastReview: LastReview | null }, incoming: { lastReview: LastReview | null }): LastReview[] {
  const lr = incoming.lastReview;
  return lr && lr.at !== local.lastReview?.at ? pushHistory(local.history, lr) : local.history;
}

/** The same profile without the device-local history, for the cloud copy and backup codes. */
export const withoutHistory = <T extends { history?: LastReview[] }>(p: T): T => ({ ...p, history: [] });
