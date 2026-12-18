/** The table's server side (supabase/migrations/*_bg_tables.sql): join, post a daily game, read the day's seats. */
import { SUPABASE_KEY, SUPABASE_URL } from '../cloud/config';
import type { DailyResult, DayKey, TableIdentity, TableSeat } from './types';

type Fetch = typeof fetch;

async function rpc<T>(fn: string, body: unknown, f: Fetch): Promise<T> {
  const res = await f(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${fn} failed: ${res.status}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** Sit at a table (idempotent; renames you there if your name changed). Throws when offline. */
export async function joinRemote(code: string, me: TableIdentity, f: Fetch = fetch): Promise<void> {
  await rpc<unknown>('bg_table_join', { p_code: code, p_player: me.playerId, p_name: me.name }, f);
}

/** Post today's game to a table. 'already' when this player had already posted that day. Throws when offline. */
export async function postResult(code: string, me: TableIdentity, r: DailyResult, f: Fetch = fetch): Promise<'ok' | 'already'> {
  const inserted = await rpc<unknown>('bg_table_post', { p_code: code, p_day: r.day, p_player: me.playerId, p_name: me.name, p_data: r }, f);
  return inserted === false ? 'already' : 'ok';
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const isArr = Array.isArray;
const isMoves = (m: unknown) => isArr(m) && m.every((x) => isObj(x) && typeof x.from === 'number' && typeof x.die === 'number');
const isPos = (p: unknown) => isObj(p) && isArr(p.points) && p.points.length === 24 && isArr(p.bar) && isArr(p.off);
const ACTIONS = ['double', 'no double', 'take', 'pass'];

/** One review entry with every field the reveal reads. */
function isEntry(e: unknown): boolean {
  if (!isObj(e) || typeof e.loss !== 'number' || !Number.isFinite(e.loss) || !isPos(e.start) || typeof e.why !== 'string') return false;
  if (e.kind === 'cube')
    return typeof e.action === 'string' && ACTIONS.includes(e.action) && isObj(e.d) && typeof e.d.dt === 'number' && isObj(e.cube) && (e.doubler === 0 || e.doubler === 1);
  return (
    isArr(e.dice) && e.dice.length === 2 && e.dice.every((d) => typeof d === 'number') &&
    isMoves(e.played) && isMoves(e.best) && typeof e.playedText === 'string' && typeof e.bestText === 'string' &&
    (e.alts === undefined || (isArr(e.alts) && e.alts.every((a) => isObj(a) && isMoves(a.moves) && isArr(a.probs))))
  );
}

/** A posted game as the server returns it; null when it isn't one (or isn't that day's). */
export function asResult(x: unknown, day: DayKey): DailyResult | null {
  if (!isObj(x)) return null;
  const ok =
    x.v === 1 &&
    x.day === day &&
    typeof x.seed === 'string' &&
    typeof x.houseId === 'string' &&
    typeof x.won === 'boolean' &&
    typeof x.points === 'number' &&
    (x.accuracy === null || typeof x.accuracy === 'number') &&
    Array.isArray(x.entries) &&
    x.entries.every(isEntry) &&
    typeof x.at === 'number';
  return ok ? (x as unknown as DailyResult) : null;
}

/**
 * The day's members and results. Others' results come back only once `playerId` has posted that day. Throws when offline.
 * Only your own seat carries your real playerId; others carry a public id ('p_…', stable per table), never their credential.
 */
export async function getSeats(code: string, day: DayKey, playerId: string, f: Fetch = fetch): Promise<TableSeat[]> {
  const rows = await rpc<unknown>('bg_table_day', { p_code: code, p_day: day, p_player: playerId }, f);
  if (!Array.isArray(rows)) return [];
  const out: TableSeat[] = [];
  for (const r of rows) {
    if (!isObj(r) || typeof r.player_id !== 'string' || typeof r.name !== 'string') continue;
    const t = typeof r.played_at === 'string' ? Date.parse(r.played_at) : NaN;
    out.push({ playerId: r.player_id, name: r.name, playedAt: Number.isFinite(t) ? t : null, result: asResult(r.data, day) });
  }
  return out;
}
