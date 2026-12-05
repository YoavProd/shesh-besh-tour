import { describe, expect, it } from 'vitest';
import { newProfile, Profile } from '../economy';
import { CloudSave, createSync, decide, isFresh, PUSH_DELAY, Remote, SyncStatus } from './sync';

const played = (coins = 1234): Profile => ({ ...newProfile(), coins, tutorialDone: true, stats: { ...newProfile().stats, games: 3 } });
const cloudOf = (p: Profile, rev: number): CloudSave => ({ data: JSON.parse(JSON.stringify(p)), rev, updatedAt: '2026-12-04T10:00:00Z' });

/** An in-memory cloud with the server's compare-and-set rule. */
function fakeCloud(initial: Profile | null = null) {
  let row: { data: Profile; rev: number } | null = initial ? { data: initial, rev: 1 } : null;
  let online = true;
  const remote: Remote & { writes: number } = {
    writes: 0,
    async fetchSave() {
      if (!online) throw new Error('offline');
      return row ? cloudOf(row.data, row.rev) : null;
    },
    async putSave(data, base) {
      if (!online) throw new Error('offline');
      remote.writes++;
      const copy = JSON.parse(JSON.stringify(data));
      if (base === 0) {
        if (row) return null;
        row = { data: copy, rev: 1 };
      } else if (base === -1) row = { data: copy, rev: (row?.rev ?? 0) + 1 };
      else {
        if (!row || row.rev !== base) return null;
        row = { data: copy, rev: row.rev + 1 };
      }
      return row.rev;
    },
  };
  return {
    remote,
    get row() {
      return row;
    },
    /** Another device writes. */
    bump(p: Profile) {
      row = { data: p, rev: (row?.rev ?? 0) + 1 };
    },
    setOnline(v: boolean) {
      online = v;
    },
  };
}

function device(cloud: ReturnType<typeof fakeCloud>, start: Profile, opts: { storage?: Map<string, string>; canApply?: () => boolean } = {}) {
  const store = opts.storage ?? new Map<string, string>();
  let local = start;
  const timers: (() => void)[] = [];
  let status: SyncStatus = { state: 'off', at: null };
  const sync = createSync({
    remote: cloud.remote,
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    now: () => 1000,
    device: 'test',
    getLocal: () => local,
    apply: (p) => {
      if (opts.canApply && !opts.canApply()) return false;
      local = p;
      return true;
    },
    onStatus: (s) => (status = s),
    setTimer: (fn, ms) => {
      expect(ms).toBe(PUSH_DELAY);
      return timers.push(fn);
    },
    clearTimer: (id) => {
      if (id) timers[id - 1] = () => {};
    },
  });
  return {
    sync,
    store,
    get local() {
      return local;
    },
    change(p: Profile) {
      local = p;
      sync.noteChange();
    },
    get status() {
      return status;
    },
    fireTimers: async () => {
      for (const t of timers.splice(0)) t();
      await new Promise((r) => setTimeout(r, 0));
      await sync.flush();
    },
  };
}

describe('decide', () => {
  it('a fresh install is fresh, a played one is not', () => {
    expect(isFresh(newProfile())).toBe(true);
    expect(isFresh(played())).toBe(false);
    expect(isFresh({ ...newProfile(), lessons: { a: { done: true } as never } })).toBe(false);
  });

  it('uploads when the account has no cloud copy', () => {
    expect(decide(null, 'u', played(), null)).toEqual({ kind: 'upload', force: false });
  });

  it('first sign-in on a fresh device takes the cloud copy', () => {
    const d = decide(null, 'u', newProfile(), cloudOf(played(77), 4));
    expect(d.kind).toBe('adopt');
    expect(d.kind === 'adopt' && d.profile.coins).toBe(77);
  });

  it('first sign-in with progress on both sides asks', () => {
    expect(decide(null, 'u', played(1), cloudOf(played(2), 4)).kind).toBe('ask');
  });

  it('first sign-in against an empty cloud copy keeps the device', () => {
    expect(decide(null, 'u', played(), cloudOf(newProfile(), 2))).toEqual({ kind: 'upload', force: true });
  });

  it('a linked device: same rev pushes if dirty, newer cloud adopts if clean and asks if dirty', () => {
    const meta = { userId: 'u', rev: 3, dirty: false, syncedAt: 0 };
    expect(decide(meta, 'u', played(), cloudOf(played(), 3)).kind).toBe('same');
    expect(decide({ ...meta, dirty: true }, 'u', played(), cloudOf(played(), 3)).kind).toBe('push');
    expect(decide(meta, 'u', played(), cloudOf(played(9), 5)).kind).toBe('adopt');
    expect(decide({ ...meta, dirty: true }, 'u', played(), cloudOf(played(9), 5)).kind).toBe('ask');
  });

  it('a device linked to another account is treated as a first sign-in', () => {
    const meta = { userId: 'other', rev: 3, dirty: true, syncedAt: 0 };
    expect(decide(meta, 'u', newProfile(), cloudOf(played(5), 1)).kind).toBe('adopt');
  });

  it('replaces a cloud copy that is not a valid save', () => {
    expect(decide(null, 'u', played(), { data: { junk: true }, rev: 2, updatedAt: '' })).toEqual({ kind: 'upload', force: true });
  });
});

describe('sync', () => {
  it('guest progress becomes the account on first sign-in', async () => {
    const cloud = fakeCloud();
    const a = device(cloud, played(500));
    await a.sync.start('u');
    expect(cloud.row?.data.coins).toBe(500);
    expect(a.status.state).toBe('synced');
  });

  it('a new device picks up the account', async () => {
    const cloud = fakeCloud(played(4321));
    const b = device(cloud, newProfile());
    await b.sync.start('u');
    expect(b.local.coins).toBe(4321);
  });

  it('pushes changes after the delay, not on every change', async () => {
    const cloud = fakeCloud();
    const a = device(cloud, played(1));
    await a.sync.start('u');
    const w = cloud.remote.writes;
    a.change(played(2));
    a.change(played(3));
    expect(cloud.remote.writes).toBe(w);
    await a.fireTimers();
    expect(cloud.remote.writes).toBe(w + 1);
    expect(cloud.row?.data.coins).toBe(3);
  });

  it('two devices: the second never overwrites the first, it asks', async () => {
    const cloud = fakeCloud();
    const a = device(cloud, played(10));
    await a.sync.start('u');
    const b = device(cloud, newProfile());
    await b.sync.start('u'); // b now has 10
    a.change(played(20));
    await a.fireTimers(); // cloud: 20
    b.change(played(30)); // b changed without seeing 20
    await b.fireTimers();
    expect(cloud.row?.data.coins).toBe(20);
    expect(b.status.state).toBe('conflict');
    expect(b.status.conflict?.cloud.coins).toBe(20);
    expect(b.status.conflict?.device.coins).toBe(30);
    await b.sync.resolve('device');
    expect(cloud.row?.data.coins).toBe(30);
    expect(b.status.state).toBe('synced');
  });

  it('a clean device takes newer cloud progress on pull', async () => {
    const cloud = fakeCloud(played(1));
    const a = device(cloud, newProfile());
    await a.sync.start('u');
    cloud.bump(played(99));
    await a.sync.pull();
    expect(a.local.coins).toBe(99);
  });

  it('mid-game the cloud copy waits for the next pull', async () => {
    const cloud = fakeCloud(played(1));
    let ok = true;
    const a = device(cloud, newProfile(), { canApply: () => ok });
    await a.sync.start('u');
    cloud.bump(played(99));
    ok = false;
    await a.sync.pull();
    expect(a.local.coins).toBe(1);
    ok = true;
    await a.sync.pull();
    expect(a.local.coins).toBe(99);
  });

  it('offline: changes wait and go out once back online', async () => {
    const cloud = fakeCloud();
    const a = device(cloud, played(1));
    await a.sync.start('u');
    cloud.setOnline(false);
    a.change(played(2));
    expect(await a.sync.flush()).toBe(false);
    expect(a.status.state).toBe('offline');
    cloud.setOnline(true);
    expect(await a.sync.flush()).toBe(true);
    expect(cloud.row?.data.coins).toBe(2);
  });

  it('keeping the cloud copy in a conflict replaces the device', async () => {
    const cloud = fakeCloud(played(5));
    const a = device(cloud, played(6));
    await a.sync.start('u');
    expect(a.status.state).toBe('conflict');
    await a.sync.resolve('cloud');
    expect(a.local.coins).toBe(5);
    expect(a.status.state).toBe('synced');
  });

  it('the link survives a relaunch, and stop() forgets it', async () => {
    const cloud = fakeCloud();
    const a = device(cloud, played(1));
    await a.sync.start('u');
    const again = device(cloud, played(1), { storage: a.store });
    await again.sync.start('u');
    expect(again.status.state).toBe('synced');
    again.sync.stop();
    expect(a.store.has('sbt.sync.v1')).toBe(false);
  });
});
