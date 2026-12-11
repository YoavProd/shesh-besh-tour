import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { newProfile, Profile } from '../economy';
import { withoutHistory } from '../history';
import { setIdentity } from '../analytics';
import { accountsEnabled, LINK_ANALYTICS } from '../cloud/config';
import type { Account } from '../cloud/account';
import { createSync, SyncStatus } from '../cloud/sync';

/** The account bits the UI needs. `enabled` false = accounts are switched off: render nothing. */
export interface Cloud {
  enabled: boolean;
  /** undefined while we don't know yet (client loading). */
  account: Account | null | undefined;
  status: SyncStatus;
  /** Show the sign-in screen. */
  signInOpen: boolean;
  openSignIn: () => void;
  closeSignIn: () => void;
  signOut: () => Promise<string | null>;
  deleteAccount: () => Promise<string | null>;
  resolve: (keep: 'device' | 'cloud') => Promise<void>;
  syncNow: () => Promise<void>;
}

/** Loads the account code on demand (it pulls in supabase-js). */
const lib = () => import('../cloud/account');

/**
 * Wires sign-in and the cloud copy into the app. `apply` replaces the device's profile (returns false if
 * now is a bad moment, e.g. mid-game); `getLocal` reads it.
 */
export function useCloud(getLocal: () => Profile, apply: (p: Profile) => boolean): Cloud & { noteChange: (gameEnded: boolean) => void } {
  const enabled = useMemo(accountsEnabled, []);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [status, setStatus] = useState<SyncStatus>({ state: 'off', at: null });
  const [signInOpen, setSignInOpen] = useState(false);
  const watching = useRef(false);
  const fns = useRef({ getLocal, apply });
  fns.current = { getLocal, apply };

  const sync = useMemo(
    () =>
      createSync({
        remote: {
          fetchSave: () => lib().then((m) => m.remote.fetchSave()),
          putSave: (d, r) => lib().then((m) => m.remote.putSave(d, r, m.deviceName())),
        },
        storage: localStorage,
        now: () => Date.now(),
        device: '', // named per write, in putSave above
        getLocal: () => withoutHistory(fns.current.getLocal()), // past games stay on this device
        apply: (p) => fns.current.apply(p),
        onStatus: setStatus,
        setTimer: (fn, ms) => window.setTimeout(fn, ms),
        clearTimer: (id) => window.clearTimeout(id),
      }),
    [],
  );

  const watch = async () => {
    if (watching.current) return;
    watching.current = true;
    const m = await lib();
    let current: string | null | undefined;
    await m.watchAccount((a) => {
      setAccount(a);
      if ((a?.id ?? null) === current) return; // the same session announced twice (launch + token refresh)
      current = a?.id ?? null;
      if (a) {
        setSignInOpen(false);
        void sync.start(a.id);
        void m.touchPlayer().catch(() => {});
        if (LINK_ANALYTICS) setIdentity(m.currentIdentity);
      } else {
        setIdentity(() => null);
        sync.stop();
      }
    });
  };

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    lib().then((m) => {
      if (!alive) return;
      if (m.mightBeSignedIn()) void watch();
      else setAccount(null);
    });
    const onVis = () => {
      if (document.visibilityState === 'hidden') void sync.flush();
      else void sync.pull();
    };
    const onOnline = () => void sync.pull();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onOnline);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return {
    enabled,
    account,
    status,
    signInOpen,
    openSignIn: () => {
      setSignInOpen(true);
      void watch();
    },
    closeSignIn: () => setSignInOpen(false),
    noteChange: (gameEnded) => {
      if (!enabled) return;
      sync.noteChange();
      if (gameEnded) void sync.flush();
    },
    async signOut() {
      const saved = await sync.flush();
      if (!saved && !confirm("Your latest progress isn't saved to your account yet (no connection). Sign out anyway and lose it?")) return 'Not signed out.';
      const m = await lib();
      await m.signOut();
      sync.stop();
      apply(newProfile());
      return null;
    },
    async deleteAccount() {
      const m = await lib();
      const err = await m.deleteAccount();
      if (!err) sync.stop();
      return err;
    },
    resolve: (keep) => sync.resolve(keep),
    syncNow: () => sync.pull(),
  };
}
