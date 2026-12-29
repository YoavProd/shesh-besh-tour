import { describe, expect, it, vi } from 'vitest';
import { initialPosition } from '../engine/board';
import { getSeats, joinRemote, postResult } from './api';
import { buildReveal } from './reveal';
import type { DailyResult } from './types';

const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const call = (f: typeof fetch) => {
  const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
  return { url: url as string, body: JSON.parse(init.body) };
};
const me = { playerId: '11111111-2222-4333-8444-555555555555', name: 'Yoav' };
const day = '2026-12-18';
const r: DailyResult = {
  v: 1, day, seed: 'abcdef012345', houseId: 'viktor', won: true, points: 2, accuracy: 88, at: 9,
  entries: [{ kind: 'move', start: initialPosition(), dice: [3, 1], played: [], best: [], loss: 0, playedText: '8/5 6/5', bestText: '8/5 6/5', why: '', bestWin: 0.5 }],
};

describe('table api', () => {
  it('joins with code, player and name', async () => {
    const f = reply(null);
    await joinRemote('ABCDefgh', me, f);
    const c = call(f);
    expect(c.url).toContain('/rest/v1/rpc/bg_table_join');
    expect(c.body).toEqual({ p_code: 'ABCDefgh', p_player: me.playerId, p_name: 'Yoav' });
  });

  it('joins fine when the server answers with an empty body', async () => {
    const f = vi.fn(async () => new Response(null, { status: 204 })) as unknown as typeof fetch;
    await expect(joinRemote('ABCDefgh', me, f)).resolves.toBeUndefined();
  });

  it('posts a result and reads ok / already', async () => {
    const f = reply(true);
    expect(await postResult('ABCDefgh', me, r, f)).toBe('ok');
    const c = call(f);
    expect(c.url).toContain('/rest/v1/rpc/bg_table_post');
    expect(c.body).toEqual({ p_code: 'ABCDefgh', p_day: day, p_player: me.playerId, p_name: 'Yoav', p_data: JSON.parse(JSON.stringify(r)) });
    expect(await postResult('ABCDefgh', me, r, reply(false))).toBe('already');
  });

  it('maps seats, dropping malformed rows and malformed results', async () => {
    const f = reply([
      { player_id: me.playerId, name: 'Yoav', played_at: '2026-12-18T08:00:00+00:00', data: r },
      { player_id: 'p_0123456789abcdef', name: 'Abba', played_at: null, data: null },
      { player_id: 'p3', name: 'Ima', played_at: '2026-12-18T09:00:00Z', data: null }, // sealed
      { player_id: 'p4', name: 'Dod', played_at: '2026-12-18T09:00:00Z', data: { v: 1, day } }, // broken data
      { player_id: 'p5', name: 'Old', played_at: '2026-12-18T09:00:00Z', data: { ...r, day: '2026-12-17' } }, // wrong day
      { player_id: 'p6', name: 'NoDice', played_at: '2026-12-18T09:00:00Z', data: { ...r, entries: [{ ...r.entries[0], dice: undefined }] } },
      { player_id: 'p7', name: 'BadCube', played_at: '2026-12-18T09:00:00Z', data: { ...r, entries: [{ kind: 'cube', start: initialPosition(), loss: 0, why: '', action: 'maybe' }] } },
      { name: 'no id' },
      null,
      'junk',
    ]);
    const seats = await getSeats('ABCDefgh', day, me.playerId, f);
    expect(call(f).body).toEqual({ p_code: 'ABCDefgh', p_day: day, p_player: me.playerId });
    expect(call(f).url).toContain('/rest/v1/rpc/bg_table_day');
    expect(seats.map((s) => s.playerId)).toEqual([me.playerId, 'p_0123456789abcdef', 'p3', 'p4', 'p5', 'p6', 'p7']);
    expect(seats[5].result).toBeNull();
    expect(seats[6].result).toBeNull();
    const rev = buildReveal(me, r, seats);
    expect(rev.ranking).toHaveLength(1);
    expect(rev.sealed).toContain('NoDice'); // posted, but the game couldn't be read
    expect(seats[0]).toEqual({ playerId: me.playerId, name: 'Yoav', playedAt: Date.parse('2026-12-18T08:00:00Z'), result: r });
    expect(seats[1]).toEqual({ playerId: 'p_0123456789abcdef', name: 'Abba', playedAt: null, result: null });
    expect(seats.filter((s) => s.playerId === me.playerId)).toHaveLength(1);
    expect(seats[2].playedAt).toBe(Date.parse('2026-12-18T09:00:00Z'));
    expect(seats[2].result).toBeNull();
    expect(seats[3].result).toBeNull();
    expect(seats[4].result).toBeNull();
    expect(await getSeats('ABCDefgh', day, me.playerId, reply({ not: 'a list' }))).toEqual([]);
  });

  it('throws on HTTP errors', async () => {
    await expect(joinRemote('ABCDefgh', me, reply({ message: 'bad' }, 400))).rejects.toThrow();
    await expect(postResult('ABCDefgh', me, r, reply({}, 500))).rejects.toThrow();
    await expect(getSeats('ABCDefgh', day, me.playerId, reply({}, 401))).rejects.toThrow();
  });
});
