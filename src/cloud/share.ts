/**
 * Shared game reviews: upload a finished game's review, get a short link anyone can open.
 * Works for guests too (the publishable key is enough); the database only lets you create one and read one by id.
 */
import { Capacitor } from '@capacitor/core';
import type { LastReview } from '../review';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

/** Where links point: the web app players already use (the iOS app's own address can't be opened by others). */
export const WEB_URL = 'https://yoavprod.github.io/shesh-besh-tour/';
const PARAM = 'game';
const ID = /^[A-Za-z0-9]{6,16}$/;

type Fetch = typeof fetch;

async function rpc<T>(fn: string, body: unknown, f: Fetch): Promise<T> {
  const res = await f(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${fn} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

/** Upload the review; returns the link to send. Throws when offline or the upload is refused. */
export async function shareReview(lr: LastReview, f: Fetch = fetch): Promise<string> {
  const id = await rpc<string>('bg_share_review', { p_data: lr }, f);
  if (typeof id !== 'string' || !ID.test(id)) throw new Error('bad id');
  return shareLink(id);
}

export const shareLink = (id: string): string => {
  const base = Capacitor.isNativePlatform() || typeof location === 'undefined' ? WEB_URL : location.origin + location.pathname;
  return `${base}?${PARAM}=${id}`;
};

/** The shared game's id in this page's address, if it was opened from a link. */
export function sharedIdFromUrl(search: string = typeof location === 'undefined' ? '' : location.search): string | null {
  const id = new URLSearchParams(search).get(PARAM);
  return id && ID.test(id) ? id : null;
}

/** Fetch a shared review: the review, null when the link leads nowhere. Throws when offline. */
export async function loadShared(id: string, f: Fetch = fetch): Promise<LastReview | null> {
  const lr = await rpc<LastReview | null>('bg_get_shared_review', { p_id: id }, f);
  return lr && Array.isArray(lr.entries) && lr.entries.length > 0 && typeof lr.botId === 'string' ? lr : null;
}

/** Drop ?game=… from the address bar once the shared game is closed, so a reload goes back to the app. */
export function clearSharedFromUrl() {
  try {
    const u = new URL(location.href);
    u.searchParams.delete(PARAM);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch {
    /* nothing to clear */
  }
}
