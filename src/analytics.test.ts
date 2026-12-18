import { describe, expect, it } from 'vitest';
import { createAnalytics } from './analytics';

function setup(status = 201) {
  const store = new Map<string, string>();
  const calls: { body: any[]; headers?: Record<string, string> }[] = [];
  let t = Date.UTC(2026, 10, 28, 12);
  let fail = false;
  const a = createAnalytics({
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    fetch: (async (_u: string, init: RequestInit) => {
      if (fail) throw new Error('offline');
      calls.push({ body: JSON.parse(init.body as string), headers: init.headers as Record<string, string> });
      return { ok: status < 300, status } as Response;
    }) as any,
    now: () => t,
    uuid: () => 'device-1',
    version: '9.9.9',
  });
  return { a, store, calls, advance: (ms: number) => (t += ms), setFail: (f: boolean) => (fail = f) };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('analytics', () => {
  it('sends nothing until the player opts in', async () => {
    const { a, calls, store } = setup();
    a.track('game_start', { mode: 'train' });
    await tick();
    expect(calls).toEqual([]);
    expect(store.size).toBe(0);
  });

  it('opting in sends a snapshot and later events with the anonymous id and version', async () => {
    const { a, calls } = setup();
    a.setConsent(true, { games: 3 });
    await tick();
    a.track('game_end', { mode: 'table', won: true });
    await tick();
    expect(calls[0].body[0]).toMatchObject({ device_id: 'device-1', name: 'consent_on', props: { games: 3 }, app_version: '9.9.9' });
    expect(calls[1].body[0]).toMatchObject({ name: 'game_end', props: { mode: 'table', won: true } });
  });

  it('keeps events while offline and sends them later with their original time', async () => {
    const { a, calls, setFail, advance } = setup();
    a.setConsent(true);
    await tick();
    setFail(true);
    a.track('game_start', { mode: 'train' });
    await tick();
    advance(3600_000);
    setFail(false);
    await a.flush();
    expect(calls.at(-1)!.body).toHaveLength(1);
    expect(calls.at(-1)!.body[0].client_ts).toBe('2026-11-28T12:00:00.000Z');
  });

  it('opting out deletes the id and anything unsent', async () => {
    const { a, store, setFail } = setup();
    a.setConsent(true);
    await tick();
    setFail(true);
    a.track('app_open');
    await tick();
    a.setConsent(false);
    expect([...store.keys()]).toEqual(['sbt.analytics']);
    expect(a.getConsent()).toBe('off');
  });

  it('drops a batch the server rejects for good instead of retrying forever', async () => {
    const { a, store } = setup(400);
    a.setConsent(true);
    await tick();
    a.track('app_open');
    await tick();
    expect(store.get('sbt.queue')).toBe('[]');
  });

  it('links events to the account only while signed in, with the player token', async () => {
    const { a, calls } = setup();
    a.setConsent(true);
    await a.flush();
    expect(calls.at(-1)!.body[0].user_id).toBeUndefined();
    a.setIdentity(() => ({ userId: 'user-1', token: 'tok' }));
    a.track('game_start', { mode: 'train' });
    await a.flush();
    expect(calls.at(-1)!.body[0].user_id).toBe('user-1');
    expect(calls.at(-1)!.headers!.Authorization).toBe('Bearer tok');
  });
});

describe('table events gate', () => {
  it('holds the Table events back until the database accepts them', async () => {
    const { sendable } = await import('./analytics');
    expect(sendable('game_start')).toBe(true);
    expect(sendable('daily_done')).toBe(false);
    expect(sendable('table_shared', true)).toBe(true);
  });
});
