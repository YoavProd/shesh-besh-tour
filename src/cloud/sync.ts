/**
 * Cloud save sync. The device's own copy (localStorage) stays the source of truth for play: the app
 * never waits on the network. A signed-in device keeps one cloud copy in step with it:
 *
 *  - every local change marks the device "dirty" and schedules a push (debounced: the profile changes on every move);
 *  - a push sends the rev this device last saw; the server only accepts it if the cloud copy is still at that rev
 *    (compare-and-set), so a second device can never be silently overwritten;
 *  - on sign-in, on launch and when the app comes back to the front, the device pulls and decides (see `decide`).
 *
 * When both copies have changed, the player picks which to keep. Nothing is ever merged field by field.
 */
import { fromSave, Profile } from '../economy';

export interface CloudSave {
  data: unknown;
  rev: number;
  updatedAt: string;
  device?: string | null;
}

export interface Remote {
  /** The player's cloud copy, or null if they have none. Throws when offline. */
  fetchSave(): Promise<CloudSave | null>;
  /** Write the copy; baseRev 0 = create, -1 = overwrite. Returns the new rev, or null if the cloud copy moved on. Throws when offline. */
  putSave(data: Profile, baseRev: number, device: string): Promise<number | null>;
}

/** What this device knows about its link to an account (localStorage `sbt.sync.v1`). */
export interface SyncMeta {
  userId: string;
  /** The cloud rev this device's copy was last equal to. */
  rev: number;
  /** Local changes not pushed yet. */
  dirty: boolean;
  syncedAt: number;
}

export interface Summary {
  coins: number;
  games: number;
  mistakes: number;
  lessons: number;
  inGame: boolean;
  /** When this copy was last saved to the cloud (cloud copy) or synced (device); null if never. */
  at: number | null;
}

export type Decision =
  | { kind: 'same' }
  /** No cloud copy yet (or an empty one): this device's progress becomes the account's. */
  | { kind: 'upload'; force: boolean }
  /** Take the cloud copy. */
  | { kind: 'adopt'; profile: Profile; rev: number }
  /** This device is ahead: push. */
  | { kind: 'push' }
  /** Both changed: the player chooses. */
  | { kind: 'ask'; cloud: Profile; rev: number };

/** A profile nobody has played on yet: no finished game, no game going, no lessons, no daily puzzles. */
export function isFresh(p: Profile): boolean {
  return !p.tutorialDone && !p.game && p.stats.games === 0 && !p.lastReview && Object.keys(p.lessons ?? {}).length === 0 && Object.keys(p.daily ?? {}).length === 0;
}

export function summarize(p: Profile, at: number | null): Summary {
  return {
    coins: p.coins,
    games: p.stats.games,
    mistakes: p.blunders?.length ?? 0,
    lessons: Object.values(p.lessons ?? {}).filter((l) => (l as { done?: boolean }).done).length,
    inGame: !!p.game,
    at,
  };
}

const sameData = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What to do after reading the cloud copy. Pure: the caller acts on it. */
export function decide(meta: SyncMeta | null, userId: string, local: Profile, cloud: CloudSave | null): Decision {
  const remote = cloud ? fromSave(cloud.data) : null;
  if (!cloud || !remote) return { kind: 'upload', force: !!cloud }; // none, or unreadable: replace it

  if (meta?.userId === userId) {
    // This device has synced with this account before.
    if (cloud.rev === meta.rev) return meta.dirty ? { kind: 'push' } : { kind: 'same' };
    if (cloud.rev > meta.rev) return meta.dirty ? { kind: 'ask', cloud: remote, rev: cloud.rev } : { kind: 'adopt', profile: remote, rev: cloud.rev };
    return { kind: 'upload', force: true }; // cloud went backwards (restored by hand): this device's copy wins
  }

  // First time this device meets this account.
  if (sameData(local, remote)) return { kind: 'same' };
  if (isFresh(local)) return { kind: 'adopt', profile: remote, rev: cloud.rev };
  if (isFresh(remote)) return { kind: 'upload', force: true };
  return { kind: 'ask', cloud: remote, rev: cloud.rev };
}

export type SyncState = 'off' | 'syncing' | 'synced' | 'offline' | 'conflict';

export interface SyncStatus {
  state: SyncState;
  /** Last successful sync. */
  at: number | null;
  conflict?: {
    device: Summary;
    cloud: Summary;
    cloudProfile: Profile;
    rev: number;
  };
}

export interface SyncDeps {
  remote: Remote;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  now: () => number;
  device: string;
  /** The device's current profile. */
  getLocal: () => Profile;
  /** Replace the device's profile with the cloud one. Returns false if now is a bad moment (mid-game): try later. */
  apply: (p: Profile) => boolean;
  onStatus: (s: SyncStatus) => void;
  setTimer: (fn: () => void, ms: number) => number;
  clearTimer: (id: number) => void;
}

const META = 'sbt.sync.v1';
/** Wait this long after the last change before pushing (the profile changes on every move). */
export const PUSH_DELAY = 10_000;

export function createSync(d: SyncDeps) {
  let userId: string | null = null;
  let status: SyncStatus = { state: 'off', at: null };
  let timer = 0;
  /** Bumped on every local change, so a push that raced with a change doesn't mark the device clean. */
  let changes = 0;
  let busy: Promise<void> | null = null;

  const readMeta = (): SyncMeta | null => {
    try {
      const m = JSON.parse(d.storage.getItem(META) ?? 'null');
      return m && typeof m.userId === 'string' && typeof m.rev === 'number' ? m : null;
    } catch {
      return null;
    }
  };
  const writeMeta = (m: SyncMeta | null) => {
    try {
      if (m) d.storage.setItem(META, JSON.stringify(m));
      else d.storage.removeItem(META);
    } catch {
      /* storage unavailable: we'll re-decide next launch */
    }
  };
  const set = (s: Partial<SyncStatus>) => {
    status = { ...status, ...s };
    if (s.state && s.state !== 'conflict') delete status.conflict;
    d.onStatus(status);
  };
  const linked = (rev: number, dirty: boolean) => {
    const at = d.now();
    writeMeta({ userId: userId!, rev, dirty, syncedAt: at });
    set({ state: 'synced', at });
  };

  /** One pass: read the cloud copy, decide, act. Serialized: never two at once. */
  const run = (): Promise<void> => {
    if (!userId) return Promise.resolve();
    busy ??= (async () => {
      try {
        set({ state: status.state === 'conflict' ? 'conflict' : 'syncing' });
        // A push can lose a race with another device; then read again and decide again (at most a couple of times).
        for (let tries = 0; tries < 3; tries++) if (await pass()) return;
        set({ state: 'offline' });
      } catch {
        set({ state: 'offline' });
      } finally {
        busy = null;
      }
    })();
    return busy;
  };

  /** Read, decide, act. False if a push lost a race and the pass should run again. */
  async function pass(): Promise<boolean> {
    const cloud = await d.remote.fetchSave();
    const meta = readMeta();
    const local = d.getLocal();
    const dec = decide(meta, userId!, local, cloud);
    switch (dec.kind) {
      case 'same':
        linked(cloud!.rev, false);
        return true;
      case 'adopt':
        if (d.apply(dec.profile)) linked(dec.rev, false);
        else set({ state: 'synced' }); // mid-game: taken on the next pull
        return true;
      case 'upload':
        return push(dec.force ? -1 : 0);
      case 'push':
        return push(meta!.rev);
      case 'ask':
        set({
          state: 'conflict',
          conflict: {
            device: summarize(local, meta?.userId === userId ? meta.syncedAt : null),
            cloud: summarize(dec.cloud, Date.parse(cloud!.updatedAt)),
            cloudProfile: dec.cloud,
            rev: dec.rev,
          },
        });
        return true;
    }
  }

  /** Send the device's copy. False if the cloud copy moved on since baseRev (the device stays dirty). */
  async function push(baseRev: number): Promise<boolean> {
    const seen = changes;
    const rev = await d.remote.putSave(d.getLocal(), baseRev, d.device);
    if (rev === null) {
      const meta = readMeta();
      if (meta?.userId === userId) writeMeta({ ...meta, dirty: true });
      return false;
    }
    linked(rev, changes !== seen);
    if (changes !== seen) schedule();
    return true;
  }

  function schedule() {
    d.clearTimer(timer);
    timer = d.setTimer(() => void flush(), PUSH_DELAY);
  }

  /** Push now if there's anything to push (game end, app going to the background, sign-out). */
  async function flush(): Promise<boolean> {
    d.clearTimer(timer);
    if (!userId) return true;
    if (busy) await busy;
    const meta = readMeta();
    if (status.state === 'conflict' || !meta || meta.userId !== userId) return false;
    if (!meta.dirty) return true;
    set({ state: 'syncing' });
    try {
      if (!(await push(meta.rev))) await run(); // another device pushed first
    } catch {
      set({ state: 'offline' });
    }
    return !readMeta()?.dirty && (status.state as SyncState) !== 'conflict';
  }

  return {
    status: () => status,
    /** Signed in (or a stored session came back): link this device to the account. */
    start(id: string) {
      userId = id;
      return run();
    },
    /** Pull and reconcile (launch, back to the foreground, back online). */
    pull: run,
    flush,
    /** Call after every local save. */
    noteChange() {
      changes++;
      const meta = readMeta();
      if (!userId || !meta || meta.userId !== userId) return;
      if (!meta.dirty) writeMeta({ ...meta, dirty: true });
      schedule();
    },
    /** The player's answer to "which progress do you want to keep?". */
    async resolve(keep: 'device' | 'cloud') {
      const c = status.conflict;
      if (!c || !userId) return;
      if (keep === 'cloud') {
        if (d.apply(c.cloudProfile)) linked(c.rev, false);
        return;
      }
      set({ state: 'syncing' });
      try {
        await push(-1);
      } catch {
        set({ state: 'offline' });
      }
    },
    /** Signed out or account deleted: forget the link (the caller decides what happens to the local copy). */
    stop() {
      d.clearTimer(timer);
      userId = null;
      writeMeta(null);
      set({ state: 'off', at: null });
    },
  };
}

export type Sync = ReturnType<typeof createSync>;
