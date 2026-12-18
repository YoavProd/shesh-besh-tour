import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CODE_RE,
  INVITE_KEY,
  joinTable,
  loadSavedInvite,
  loadTableState,
  markPosted,
  newIdentity,
  newTableCode,
  queuePlayed,
  recordPlayed,
  saveInvite,
  saveTableState,
  TABLE_KEY,
  tableFromUrl,
  tableLink,
} from './store';
import type { DailyResult, TableState } from './types';

const g = globalThis as { localStorage?: unknown };
let mem: Record<string, string>;
beforeEach(() => {
  mem = {};
  g.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] };
});
afterEach(() => {
  delete g.localStorage;
});

const empty: TableState = { identity: null, tables: [], current: null, played: {}, pending: {} };
const res = (day: string): DailyResult => ({ v: 1, day, seed: 'abcdef012345', houseId: 'viktor', won: true, points: 1, accuracy: 90, entries: [], at: 1 });

describe('table store', () => {
  it('round-trips through storage', () => {
    let s = joinTable({ ...empty, identity: newIdentity('Yoav') }, { code: 'ABCDefgh', name: 'Benazar family', joinedAt: 5 });
    s = recordPlayed(s, res('2026-12-18'));
    saveTableState(s);
    expect(loadTableState()).toEqual(s);
  });

  it('returns an empty state for missing or corrupt data, and swallows write errors', () => {
    expect(loadTableState()).toEqual(empty);
    mem[TABLE_KEY] = '{not json';
    expect(loadTableState()).toEqual(empty);
    mem[TABLE_KEY] = JSON.stringify([1, 2]);
    expect(loadTableState()).toEqual(empty);
    mem[TABLE_KEY] = JSON.stringify({ identity: 3, tables: [{ code: 1 }], current: 'nope', played: { x: 1 }, pending: { d: [1, 'A'] } });
    expect(loadTableState()).toEqual({ ...empty, pending: { d: ['A'] } });
    g.localStorage = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(() => saveTableState(empty)).not.toThrow();
    delete g.localStorage;
    expect(loadTableState()).toEqual(empty);
  });

  it('makes identities and codes', () => {
    const a = newIdentity('   Abba   ');
    expect(a.name).toBe('Abba');
    expect(a.playerId).toMatch(/^[0-9a-f-]{36}$/);
    expect(newIdentity('Abba').playerId).not.toBe(a.playerId);
    expect(newIdentity('x'.repeat(30)).name).toHaveLength(20);
    const codes = new Set(Array.from({ length: 50 }, newTableCode));
    expect(codes.size).toBe(50);
    for (const c of codes) expect(c).toMatch(CODE_RE);
  });

  it('joins without duplicates, keeping joinedAt and taking a new name', () => {
    let s = joinTable(empty, { code: 'ABCDefgh', name: 'Family', joinedAt: 1 });
    s = joinTable(s, { code: 'ZZZZzzzz', name: 'Work', joinedAt: 2 });
    expect(s.current).toBe('ZZZZzzzz');
    s = joinTable(s, { code: 'ABCDefgh', name: 'Benazar family', joinedAt: 9 });
    expect(s.tables).toHaveLength(2);
    expect(s.tables[0]).toEqual({ code: 'ABCDefgh', name: 'Benazar family', joinedAt: 1 });
    expect(s.current).toBe('ABCDefgh');
    s = joinTable(s, { code: 'ABCDefgh', name: '  ', joinedAt: 9 });
    expect(s.tables[0].name).toBe('Benazar family');
  });

  it('queues a played game for every table and clears it as posts go through', () => {
    let s = joinTable(joinTable(empty, { code: 'AAAAaaaa', name: 'A', joinedAt: 1 }), { code: 'BBBBbbbb', name: 'B', joinedAt: 1 });
    s = recordPlayed(s, res('2026-12-18'));
    expect(s.played['2026-12-18'].day).toBe('2026-12-18');
    expect(s.pending['2026-12-18']).toEqual(['AAAAaaaa', 'BBBBbbbb']);
    s = markPosted(s, '2026-12-18', 'AAAAaaaa');
    expect(s.pending['2026-12-18']).toEqual(['BBBBbbbb']);
    s = markPosted(s, '2026-12-18', 'BBBBbbbb');
    expect(s.pending).toEqual({});
    expect(markPosted(s, '2026-12-17', 'X')).toEqual(s);
  });

  it('queues a game played before sitting down for the new table, once', () => {
    const played = recordPlayed(empty, res('2026-12-18'));
    expect(played.pending['2026-12-18']).toBeUndefined();
    const s = queuePlayed(joinTable(played, { code: 'ABCDefgh', name: 'Benazar', joinedAt: 1 }), '2026-12-18', 'ABCDefgh');
    expect(s.pending['2026-12-18']).toEqual(['ABCDefgh']);
    expect(queuePlayed(s, '2026-12-18', 'ABCDefgh')).toBe(s);
    expect(queuePlayed(empty, '2026-12-18', 'ABCDefgh')).toBe(empty);
  });

  it('keeps only the last 30 days', () => {
    let s = joinTable(empty, { code: 'AAAAaaaa', name: 'A', joinedAt: 1 });
    for (let d = 1; d <= 31; d++) s = recordPlayed(s, res(`2026-12-${String(d).padStart(2, '0')}`));
    s = recordPlayed(s, res('2027-01-05'));
    const days = Object.keys(s.played).sort();
    expect(days).toHaveLength(26);
    expect(days[0]).toBe('2026-12-07');
    expect(days.at(-1)).toBe('2027-01-05');
    expect(Object.keys(s.pending).sort()).toEqual(days);
  });

  it('builds an invite link and reads it back', () => {
    const link = tableLink('ABCDefgh', 'משפחת בן אזר & co');
    expect(link).toMatch(/^https:\/\/yoavprod\.github\.io\/shesh-besh-tour\/\?table=ABCDefgh&tn=/);
    const search = link.slice(link.indexOf('?'));
    expect(tableFromUrl(search)).toEqual({ code: 'ABCDefgh', name: 'משפחת בן אזר & co' });
    expect(new URL(tableLink('ABCDefgh', 'x'.repeat(60))).searchParams.get('tn')).toHaveLength(40);
  });

  it('rejects bad codes and defaults the name', () => {
    expect(tableFromUrl('?table=ABCDefgh')).toEqual({ code: 'ABCDefgh', name: 'The Table' });
    expect(tableFromUrl('?table=ABCDefg')).toBeNull(); // too short
    expect(tableFromUrl('?table=ABCDefghi')).toBeNull(); // too long
    expect(tableFromUrl('?table=ABCDefg0')).toBeNull(); // 0 isn't in the alphabet
    expect(tableFromUrl('?table=ABCD%27fgh')).toBeNull();
    expect(tableFromUrl('?game=Ab3dEf7hJk')).toBeNull();
    expect(tableFromUrl('')).toBeNull();
  });

  it('carries who sent the invite, optional and at most 20 characters', () => {
    const link = tableLink('ABCDefgh', 'Benazar', '  Abba  ');
    expect(new URL(link).searchParams.get('by')).toBe('Abba');
    expect(tableFromUrl(link.slice(link.indexOf('?')))).toEqual({ code: 'ABCDefgh', name: 'Benazar', by: 'Abba' });
    expect(new URL(tableLink('ABCDefgh', 'Benazar', 'y'.repeat(30))).searchParams.get('by')).toHaveLength(20);
    expect(new URL(tableLink('ABCDefgh', 'Benazar', '   ')).searchParams.has('by')).toBe(false);
    expect(new URL(tableLink('ABCDefgh', 'Benazar')).searchParams.has('by')).toBe(false);
    expect(tableFromUrl('?table=ABCDefgh&tn=X&by=' + 'z'.repeat(30))?.by).toHaveLength(20);
    expect(tableFromUrl('?table=ABCDefgh&tn=X&by=%20%20')).toEqual({ code: 'ABCDefgh', name: 'X' });
    expect(tableFromUrl('?table=ABCDefgh&tn=X&by=%20%20')).not.toHaveProperty('by');
  });

  it('keeps a waiting invite across reloads until it is cleared', () => {
    expect(loadSavedInvite()).toBeNull();
    saveInvite({ code: 'ABCDefgh', name: 'Benazar', by: 'Abba' });
    expect(loadSavedInvite()).toEqual({ code: 'ABCDefgh', name: 'Benazar', by: 'Abba' });
    saveInvite({ code: 'ABCDefgh', name: '  ' });
    expect(loadSavedInvite()).toEqual({ code: 'ABCDefgh', name: 'The Table' });
    saveInvite(null);
    expect(loadSavedInvite()).toBeNull();
    expect(mem[INVITE_KEY]).toBeUndefined();
    mem[INVITE_KEY] = '{oops';
    expect(loadSavedInvite()).toBeNull();
    mem[INVITE_KEY] = JSON.stringify({ code: 'bad', name: 'X' });
    expect(loadSavedInvite()).toBeNull();
    mem[INVITE_KEY] = JSON.stringify({ code: 'ABCDefgh', name: 'X', by: 'w'.repeat(40) });
    expect(loadSavedInvite()?.by).toHaveLength(20);
    g.localStorage = { getItem: () => null, setItem: () => { throw new Error('full'); }, removeItem: () => { throw new Error('nope'); } };
    expect(() => saveInvite({ code: 'ABCDefgh', name: 'X' })).not.toThrow();
    expect(() => saveInvite(null)).not.toThrow();
  });
});
