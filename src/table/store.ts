/** Tables on this device: your identity, the tables you sit at, your daily games, and links. */
import type { DailyResult, DayKey, TableIdentity, TableRef, TableState } from './types';

export const TABLE_KEY = 'sbt.table.v1';

export function loadTableState(): TableState {
  throw new Error('not implemented');
}
export function saveTableState(s: TableState): void {
  void s;
  throw new Error('not implemented');
}
/** A new random identity with this name (trimmed, at most 20 characters). */
export function newIdentity(name: string): TableIdentity {
  void name;
  throw new Error('not implemented');
}
/** A new table code: 8 characters from an unambiguous alphabet. */
export function newTableCode(): string {
  throw new Error('not implemented');
}
/** Add (or keep) a table and make it current. */
export function joinTable(s: TableState, t: TableRef): TableState {
  void s, t;
  throw new Error('not implemented');
}
/** Record your finished daily game, and queue it for every table you sit at. */
export function recordPlayed(s: TableState, r: DailyResult): TableState {
  void s, r;
  throw new Error('not implemented');
}
/** Drop a code from the day's pending posts once it went through. */
export function markPosted(s: TableState, day: DayKey, code: string): TableState {
  void s, day, code;
  throw new Error('not implemented');
}
/** The invite link: the web app with ?table=CODE&tn=<name>. */
export function tableLink(code: string, name: string): string {
  void code, name;
  throw new Error('not implemented');
}
/** A table from this page's address (?table=CODE&tn=...), if it was opened from an invite. */
export function tableFromUrl(search?: string): { code: string; name: string } | null {
  void search;
  throw new Error('not implemented');
}
/** Remove ?table= and ?tn= from the address bar. */
export function clearTableFromUrl(): void {
  throw new Error('not implemented');
}
