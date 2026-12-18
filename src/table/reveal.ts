/** The reveal: rank the day's games, find where each pair split, and pick the blunder of the day. */
import type { DailyResult, Reveal, Split, TableIdentity, TableSeat } from './types';

/** The first decision where a and b faced the same position (and dice) and chose differently; null when they never did. */
export function firstSplit(a: { id: TableIdentity; result: DailyResult }, b: { id: TableIdentity; result: DailyResult }): Split | null {
  void a, b;
  throw new Error('not implemented');
}

/** Build the day's reveal for `me` from the table's seats (seats may include me; those without a result are waiting). */
export function buildReveal(me: TableIdentity, mine: DailyResult, seats: TableSeat[]): Reveal {
  void me, mine, seats;
  throw new Error('not implemented');
}

/** The WhatsApp message: a few lines of results plus the invite link. */
export function shareText(r: Reveal, tableName: string, link: string): string {
  void r, tableName, link;
  throw new Error('not implemented');
}
