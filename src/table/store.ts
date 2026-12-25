/** Tables on this device: your identity, the tables you sit at, your daily games, and links. */
import { Capacitor } from '@capacitor/core';
import { WEB_URL } from '../cloud/share';
import { dayNumber } from './daily';
import type { DailyResult, DayKey, TableIdentity, TableRef, TableState } from './types';

export const TABLE_KEY = 'sbt.table.v1';

/** The code alphabet: no 0/O, 1/I/l. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
export const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]{8}$/;
export const NAME_MAX = 20;
const TABLE_NAME_MAX = 40;
/** Days of played games and pending posts kept on the device. */
export const KEEP_DAYS = 30;
const P_TABLE = 'table';
const P_NAME = 'tn';
const P_BY = 'by';
/** An invite you were sent but haven't taken yet ("Not now", or the app closed on the join card). */
export const INVITE_KEY = 'sbt.table.invite.v1';
export const DEFAULT_TABLE_NAME = 'The Table';

const empty = (): TableState => ({ identity: null, tables: [], current: null, played: {}, pending: {} });
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function loadTableState(): TableState {
  try {
    const raw = localStorage.getItem(TABLE_KEY);
    if (!raw) return empty();
    const s = JSON.parse(raw) as unknown;
    if (!isObj(s)) return empty();
    const id = s.identity;
    const identity = isObj(id) && typeof id.playerId === 'string' && typeof id.name === 'string' ? { playerId: id.playerId, name: id.name } : null;
    const tables = Array.isArray(s.tables)
      ? (s.tables as unknown[]).filter((t): t is TableRef => isObj(t) && typeof t.code === 'string' && typeof t.name === 'string' && typeof t.joinedAt === 'number')
      : [];
    const current = typeof s.current === 'string' && tables.some((t) => t.code === s.current) ? s.current : null;
    const played: Record<DayKey, DailyResult> = {};
    if (isObj(s.played)) for (const [k, v] of Object.entries(s.played)) if (isObj(v) && v.day === k && Array.isArray(v.entries)) played[k] = v as unknown as DailyResult;
    const pending: Record<DayKey, string[]> = {};
    if (isObj(s.pending))
      for (const [k, v] of Object.entries(s.pending)) {
        const codes = Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string') : [];
        if (codes.length) pending[k] = codes;
      }
    const seen: Record<string, string[]> = {};
    if (isObj(s.seen)) for (const [k, v] of Object.entries(s.seen)) if (Array.isArray(v)) seen[k] = v.filter((c): c is string => typeof c === 'string');
    return { identity, tables, current, played, pending, ...(Object.keys(seen).length ? { seen } : {}) };
  } catch {
    return empty();
  }
}

export function saveTableState(s: TableState): void {
  try {
    localStorage.setItem(TABLE_KEY, JSON.stringify(s));
  } catch {
    /* storage full or unavailable: tables live on for this session */
  }
}

function uuid(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A display name as tables store it: trimmed, at most 20 characters. */
export const cleanName = (name: string): string => name.trim().slice(0, NAME_MAX).trim();

/** A new random identity with this name (trimmed, at most 20 characters). */
export function newIdentity(name: string): TableIdentity {
  return { playerId: uuid(), name: cleanName(name) };
}

/** A new table code: 8 characters from an unambiguous alphabet. */
export function newTableCode(): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  // 256 isn't a multiple of 57: draw again for the top values so every letter is equally likely.
  const out: string[] = [];
  const limit = 256 - (256 % CODE_ALPHABET.length);
  while (out.length < 8) {
    for (const x of b) if (out.length < 8 && x < limit) out.push(CODE_ALPHABET[x % CODE_ALPHABET.length]);
    crypto.getRandomValues(b);
  }
  return out.join('');
}

/** Add (or keep) a table and make it current. */
export function joinTable(s: TableState, t: TableRef): TableState {
  const name = t.name.trim();
  const i = s.tables.findIndex((x) => x.code === t.code);
  const tables =
    i < 0
      ? [...s.tables, { ...t, name: name || DEFAULT_TABLE_NAME }]
      : s.tables.map((x, j) => (j === i ? { ...x, name: name || x.name } : x));
  return { ...s, tables, current: t.code };
}

/** Keep only the last KEEP_DAYS days (counted back from `latest`). */
function trim<T>(m: Record<DayKey, T>, latest: DayKey): Record<DayKey, T> {
  const cut = dayNumber(latest) - KEEP_DAYS + 1;
  const out: Record<DayKey, T> = {};
  for (const [k, v] of Object.entries(m)) if (dayNumber(k) >= cut) out[k] = v;
  return out;
}

/** Record your finished daily game, and queue it for every table you sit at. */
export function recordPlayed(s: TableState, r: DailyResult): TableState {
  const played = trim({ ...s.played, [r.day]: r }, r.day);
  const codes = s.tables.map((t) => t.code);
  const pending = trim({ ...s.pending, ...(codes.length ? { [r.day]: codes } : {}) }, r.day);
  if (!codes.length) delete pending[r.day];
  return { ...s, played, pending };
}

/** Queue the day's game (if you played it) for a table you just sat at: a game played before joining still reaches it. */
export function queuePlayed(s: TableState, day: DayKey, code: string): TableState {
  if (!s.played[day] || (s.pending[day] ?? []).includes(code)) return s;
  return { ...s, pending: { ...s.pending, [day]: [...(s.pending[day] ?? []), code] } };
}

/** Drop a code from the day's pending posts once it went through. */
export function markPosted(s: TableState, day: DayKey, code: string): TableState {
  const left = (s.pending[day] ?? []).filter((c) => c !== code);
  const pending = { ...s.pending };
  if (left.length) pending[day] = left;
  else delete pending[day];
  return { ...s, pending };
}

/** Remember whose games a reveal showed you; only this day and the one before are worth keeping. */
export function markSeen(s: TableState, day: DayKey, code: string, ids: string[]): TableState {
  const seen: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(s.seen ?? {})) if (dayNumber(k.split('|')[0]) >= dayNumber(day) - 1) seen[k] = v;
  seen[`${day}|${code}`] = ids;
  return { ...s, seen };
}

/** The web app's address (on the phone apps, the public web app). */
export function appLink(): string {
  return Capacitor.isNativePlatform() || typeof location === 'undefined' ? WEB_URL : location.origin + location.pathname;
}

/** A table invite: the code, the table's label, and who sent it (optional). */
export interface TableInvite {
  code: string;
  name: string;
  by?: string;
}

/** The invite link: the web app with ?table=CODE&tn=<name>&by=<inviter>. */
export function tableLink(code: string, name: string, by = ''): string {
  const base = appLink();
  const q = new URLSearchParams({ [P_TABLE]: code });
  const n = name.trim().slice(0, TABLE_NAME_MAX);
  if (n) q.set(P_NAME, n);
  const b = cleanName(by);
  if (b) q.set(P_BY, b);
  return `${base}?${q.toString()}`;
}

/** Check and tidy an invite (from a link or from storage); null when the code is bad. */
function toInvite(code: unknown, name: unknown, by: unknown): TableInvite | null {
  if (typeof code !== 'string' || !CODE_RE.test(code)) return null;
  const n = (typeof name === 'string' ? name : '').trim().slice(0, TABLE_NAME_MAX);
  const b = typeof by === 'string' ? cleanName(by) : '';
  return { code, name: n || DEFAULT_TABLE_NAME, ...(b ? { by: b } : {}) };
}

/** A table from this page's address (?table=CODE&tn=...&by=...), if it was opened from an invite. */
export function tableFromUrl(search: string = typeof location === 'undefined' ? '' : location.search): TableInvite | null {
  const q = new URLSearchParams(search);
  return toInvite(q.get(P_TABLE), q.get(P_NAME), q.get(P_BY));
}

/** The invite waiting on this device, if any. */
export function loadSavedInvite(): TableInvite | null {
  try {
    const raw = localStorage.getItem(INVITE_KEY);
    if (!raw) return null;
    const x = JSON.parse(raw) as unknown;
    return isObj(x) ? toInvite(x.code, x.name, x.by) : null;
  } catch {
    return null;
  }
}

/** Keep an invite for later (null forgets it). */
export function saveInvite(inv: TableInvite | null): void {
  try {
    if (inv) localStorage.setItem(INVITE_KEY, JSON.stringify(inv));
    else localStorage.removeItem(INVITE_KEY);
  } catch {
    /* storage unavailable: the invite lives on for this session */
  }
}

/** Remove ?table=, ?tn= and ?by= from the address bar. */
export function clearTableFromUrl(): void {
  try {
    const u = new URL(location.href);
    u.searchParams.delete(P_TABLE);
    u.searchParams.delete(P_NAME);
    u.searchParams.delete(P_BY);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch {
    /* nothing to clear */
  }
}
