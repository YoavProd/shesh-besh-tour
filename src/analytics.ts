/**
 * Anonymous, opt-in usage events (Supabase `bg_events`, insert-only for the public key).
 *
 * Privacy: events carry a random per-install id, the event name, a few non-identifying props (mode, bot
 * level, won/lost) and the app version. Nothing from the save, no names, no IP stored. Nothing is sent
 * unless the player said yes; saying no (or later switching off) deletes the id and any unsent events.
 * Events queue in localStorage while offline and go out on the next launch or when the network returns.
 */
import pkg from '../package.json';

const ENDPOINT = 'https://qvueniefauytsblxtdwv.supabase.co/rest/v1/bg_events';
// Publishable key: it can only insert into bg_events (RLS); it cannot read anything.
const API_KEY = 'sb_publishable_EDO5Q5teV_Wa_l0Empje2w__5p2rutL';

export type EventName = 'app_open' | 'consent_on' | 'game_start' | 'game_end' | 'hint_used' | 'review_opened' | 'champ_entered' | 'table_created' | 'table_joined' | 'daily_done' | 'reveal_viewed' | 'table_shared';
export type Props = Record<string, string | number | boolean>;

/**
 * The Table's events. bg_events only accepts the names in its check constraint, and one refused row drops the
 * whole batch, so these stay off until supabase/migrations/20261218120100_bg_events_table_names.sql is applied.
 */
const TABLE_EVENTS: EventName[] = ['table_created', 'table_joined', 'daily_done', 'reveal_viewed', 'table_shared'];
export const TABLE_EVENTS_LIVE = false;
export const sendable = (name: EventName, live = TABLE_EVENTS_LIVE) => live || !TABLE_EVENTS.includes(name);
export type Consent = 'on' | 'off' | null;

interface Queued {
  name: EventName;
  props: Props;
  client_ts: string;
}

interface Deps {
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  fetch: typeof fetch;
  now: () => number;
  uuid: () => string;
  version: string;
}

const CONSENT = 'sbt.analytics';
const DEVICE = 'sbt.device';
const QUEUE = 'sbt.queue';
const MAX_QUEUE = 100;
const MAX_AGE_MS = 25 * 24 * 3600 * 1000; // the table rejects events older than 30 days

export function createAnalytics(d: Deps) {
  let sending = false;
  let identity: () => { userId: string; token: string } | null = () => null;

  const read = (k: string): string | null => {
    try {
      return d.storage.getItem(k);
    } catch {
      return null;
    }
  };
  const write = (k: string, v: string | null) => {
    try {
      if (v === null) d.storage.removeItem(k);
      else d.storage.setItem(k, v);
    } catch {
      /* storage unavailable: analytics just stays quiet */
    }
  };
  const loadQueue = (): Queued[] => {
    try {
      const q = JSON.parse(read(QUEUE) ?? '[]');
      return Array.isArray(q) ? q : [];
    } catch {
      return [];
    }
  };
  const deviceId = (): string => {
    let id = read(DEVICE);
    if (!id) {
      id = d.uuid();
      write(DEVICE, id);
    }
    return id;
  };

  const getConsent = (): Consent => {
    const v = read(CONSENT);
    return v === 'on' || v === 'off' ? v : null;
  };

  async function flush(): Promise<void> {
    if (sending || getConsent() !== 'on') return;
    const cutoff = d.now() - MAX_AGE_MS;
    const batch = loadQueue().filter((e) => Date.parse(e.client_ts) > cutoff);
    if (!batch.length) return write(QUEUE, null);
    sending = true;
    try {
      const id = deviceId();
      // Signed in: the events carry the account id, sent with the player's own token so the table can check it's theirs.
      const who = identity();
      const res = await d.fetch(ENDPOINT, {
        method: 'POST',
        headers: { apikey: API_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(who ? { Authorization: `Bearer ${who.token}` } : {}) },
        body: JSON.stringify(
          batch.map((e) => ({ device_id: id, name: e.name, props: e.props, app_version: d.version, client_ts: e.client_ts, ...(who ? { user_id: who.userId } : {}) })),
        ),
        keepalive: true,
      });
      // Sent, or rejected for good (4xx other than rate limiting): drop these so one bad row can't block the rest.
      // A 401 with a player token means it expired mid-batch: keep the events, the next flush has a fresh one.
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429 && !(who && res.status === 401))) {
        const sent = new Set(batch.map((e) => e.client_ts + e.name));
        write(QUEUE, JSON.stringify(loadQueue().filter((e) => !sent.has(e.client_ts + e.name))));
      }
    } catch {
      /* offline: keep the queue for next time */
    } finally {
      sending = false;
    }
  }

  function track(name: EventName, props: Props = {}): void {
    if (getConsent() !== 'on' || !sendable(name)) return;
    const q = loadQueue();
    q.push({ name, props, client_ts: new Date(d.now()).toISOString() });
    write(QUEUE, JSON.stringify(q.slice(-MAX_QUEUE)));
    void flush();
  }

  /** Record the player's choice. Saying yes sends one snapshot of their counts so past play shows up too. */
  function setConsent(on: boolean, snapshot: Props = {}): void {
    write(CONSENT, on ? 'on' : 'off');
    if (on) {
      track('consent_on', snapshot);
    } else {
      write(DEVICE, null);
      write(QUEUE, null);
    }
  }

  /** Accounts: who to link events to (only used while the player has agreed to share usage). */
  const setIdentity = (fn: typeof identity) => {
    identity = fn;
  };

  return { getConsent, setConsent, track, flush, setIdentity };
}

export const analytics = createAnalytics({
  storage: {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: (k) => localStorage.removeItem(k),
  },
  fetch: (...a) => fetch(...a),
  now: () => Date.now(),
  uuid: () => crypto.randomUUID(),
  version: pkg.version,
});

export const { track, getConsent, setConsent, flush, setIdentity } = analytics;

/** Call once at launch: records the open and retries anything queued while offline. */
export function startAnalytics() {
  track('app_open');
  void flush();
  window.addEventListener('online', () => void flush());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void flush());
}
