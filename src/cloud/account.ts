/**
 * Sign-in and the cloud copy, on Supabase. supabase-js is loaded only when needed (someone opens the
 * sign-in screen, or a stored session exists), so guests never download it.
 */
import type { SupabaseClient, Session } from '@supabase/supabase-js';
import pkg from '../../package.json';
import type { Profile } from '../economy';
import { AUTH_STORAGE_KEY, platform, SUPABASE_KEY, SUPABASE_URL } from './config';
import type { CloudSave, Remote } from './sync';

export interface Account {
  id: string;
  email: string | null;
  /** 'email' or 'google'. */
  via: string;
}

let client: Promise<SupabaseClient> | null = null;
let session: Session | null = null;

function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    }),
  );
  return client;
}

/** Whether to load the client at launch: a session is stored, or we're coming back from Google with a code. */
export function mightBeSignedIn(): boolean {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEY) !== null || new URLSearchParams(location.search).has('code');
  } catch {
    return false;
  }
}

const toAccount = (s: Session | null): Account | null =>
  s ? { id: s.user.id, email: s.user.email ?? null, via: String(s.user.app_metadata?.provider ?? 'email') } : null;

/** Watch sign-in state. Calls back once with the current state, then on every change. */
export async function watchAccount(cb: (a: Account | null) => void): Promise<void> {
  const sb = await getClient();
  sb.auth.onAuthStateChange((event, s) => {
    session = s;
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') cb(toAccount(s));
  });
  // Back from Google: the code in the URL has been exchanged; tidy the address bar.
  const url = new URL(location.href);
  if (url.searchParams.has('code')) {
    url.searchParams.delete('code');
    history.replaceState(null, '', url.toString());
  }
}

/** Email the player a 6-digit sign-in code (creates the account on first use). */
export async function sendCode(email: string): Promise<string | null> {
  const sb = await getClient();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  return error ? friendly(error.message, error.status) : null;
}

export async function verifyCode(email: string, code: string): Promise<string | null> {
  const sb = await getClient();
  const { error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
  return error ? friendly(error.message, error.status) : null;
}

/** Leaves the page for Google and comes back signed in. */
export async function signInWithGoogle(): Promise<string | null> {
  const sb = await getClient();
  const back = location.origin + location.pathname;
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
  return error ? friendly(error.message, error.status) : null;
}

export async function signOut(): Promise<void> {
  const sb = await getClient();
  await sb.auth.signOut({ scope: 'local' });
}

/** Deletes the account and its cloud copy for good. */
export async function deleteAccount(): Promise<string | null> {
  const sb = await getClient();
  const { error } = await sb.rpc('bg_delete_account');
  if (error) return friendly(error.message, undefined);
  await sb.auth.signOut({ scope: 'local' });
  return null;
}

/** Tell the data side this player is around (creates their player row on first sign-in). */
export async function touchPlayer(): Promise<void> {
  const sb = await getClient();
  await sb.rpc('bg_touch_player', { p_version: pkg.version, p_platform: platform() });
}

/** For analytics: who is signed in, with a token the events table accepts. */
export const currentIdentity = (): { userId: string; token: string } | null =>
  session ? { userId: session.user.id, token: session.access_token } : null;

export const remote: Remote = {
  async fetchSave(): Promise<CloudSave | null> {
    const sb = await getClient();
    const { data, error } = await sb.from('bg_saves').select('data, rev, updated_at, device').maybeSingle();
    if (error) throw new Error(error.message);
    return data ? { data: data.data, rev: Number(data.rev), updatedAt: data.updated_at, device: data.device } : null;
  },
  async putSave(data: Profile, baseRev: number, device: string): Promise<number | null> {
    const sb = await getClient();
    const { data: rev, error } = await sb.rpc('bg_put_save', { p_data: data, p_base_rev: baseRev, p_device: device });
    if (error) throw new Error(error.message);
    return rev === null ? null : Number(rev);
  },
};

/** A short name for this device in the cloud copy ("iPhone", "Mac · Chrome"), to help tell copies apart. */
export function deviceName(): string {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Device';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
  return platform() === 'web' && br ? `${os} · ${br}` : os;
}

/** Plain-language errors for the sign-in screen. */
export function friendly(message: string, status?: number): string {
  const m = message.toLowerCase();
  if (status === 429 || m.includes('rate limit') || m.includes('security purposes')) return 'Too many tries. Wait a minute and try again.';
  if (m.includes('expired') || m.includes('invalid') || m.includes('otp')) return "That code didn't work. Check it, or send a new one.";
  if (m.includes('email') && m.includes('valid')) return "That doesn't look like an email address.";
  if (m.includes('provider is not enabled')) return "Google sign-in isn't switched on yet. Use your email for now.";
  if (m.includes('fetch') || m.includes('network')) return "Can't reach the server. Check your connection.";
  return 'Something went wrong. Try again in a moment.';
}
