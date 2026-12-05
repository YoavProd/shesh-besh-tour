/**
 * Accounts and cloud saves. Everything about which Supabase project the app talks to lives here,
 * so moving accounts to another project is a two-line change.
 */
import { Capacitor } from '@capacitor/core';

/** Project for sign-in and cloud saves. */
export const SUPABASE_URL = 'https://qvueniefauytsblxtdwv.supabase.co';
/** Publishable key: safe in the app; row-level security decides what each signed-in player can touch. */
export const SUPABASE_KEY = 'sb_publishable_EDO5Q5teV_Wa_l0Empje2w__5p2rutL';

/** Project the anonymous usage events go to (see analytics.ts). */
export const ANALYTICS_URL = 'https://qvueniefauytsblxtdwv.supabase.co';

/**
 * Accounts are ON for everyone. To switch them off again, set this to false and redeploy: guests are
 * unaffected, signed-in players just stop syncing and keep their progress on the device. While false,
 * ?accounts=1 / ?accounts=0 turns them on or off for one browser.
 */
export const ACCOUNTS_ENABLED = true;
const FLAG = 'sbt.accounts';

export function accountsEnabled(): boolean {
  if (ACCOUNTS_ENABLED) return true;
  try {
    const q = new URLSearchParams(location.search).get('accounts');
    if (q === '1') localStorage.setItem(FLAG, 'on');
    if (q === '0') localStorage.removeItem(FLAG);
    return localStorage.getItem(FLAG) === 'on';
  } catch {
    return false;
  }
}

/** Google refuses sign-in inside an app's embedded web view, so the iOS app offers the email code only (native Google sign-in is a follow-up). */
export const googleAvailable = () => GOOGLE_ENABLED && !Capacitor.isNativePlatform();
/** Google sign-in is parked until a Google OAuth client is set up in Supabase (the code path is ready). */
export const GOOGLE_ENABLED = false;

export const platform = (): 'web' | 'ios' | 'android' => {
  const p = Capacitor.getPlatform();
  return p === 'ios' || p === 'android' ? p : 'web';
};

/** Only link usage events to an account when both live in the same project (the session token is only valid there). */
export const LINK_ANALYTICS = ANALYTICS_URL === SUPABASE_URL;

/** Where supabase-js keeps the session; its presence at launch is how we know to load the client at all. */
export const AUTH_STORAGE_KEY = 'sbt.auth';
