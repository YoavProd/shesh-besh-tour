/** The table's server side (supabase/migrations/*_bg_tables.sql): join, post a daily game, read the day's seats. */
import type { DailyResult, DayKey, TableIdentity, TableSeat } from './types';

type Fetch = typeof fetch;

/** Sit at a table (idempotent; renames you there if your name changed). Throws when offline. */
export async function joinRemote(code: string, me: TableIdentity, f: Fetch = fetch): Promise<void> {
  void code, me, f;
  throw new Error('not implemented');
}
/** Post today's game to a table. 'already' when this player had already posted that day. Throws when offline. */
export async function postResult(code: string, me: TableIdentity, r: DailyResult, f: Fetch = fetch): Promise<'ok' | 'already'> {
  void code, me, r, f;
  throw new Error('not implemented');
}
/** The day's members and results. Others' results come back only once `playerId` has posted that day. Throws when offline. */
export async function getSeats(code: string, day: DayKey, playerId: string, f: Fetch = fetch): Promise<TableSeat[]> {
  void code, day, playerId, f;
  throw new Error('not implemented');
}
