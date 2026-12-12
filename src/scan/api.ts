/**
 * Sending a photo of a board to be read: shrink it on the phone, send it signed in, get a BoardRead back.
 * The server (supabase/functions/scan-board) asks a small vision model; a scan takes a few seconds, so callers show
 * progress (see ScanBoard) and may cancel through the AbortSignal.
 */
import { SUPABASE_KEY, SUPABASE_URL } from '../cloud/config';
import { currentIdentity } from '../cloud/account';
import { BoardRead, parseRead, startingRead } from './read';

// About 1,000 image tokens at this size: enough to count a stack of five, and the cheapest the read can be.
const MAX_SIDE = 1280;
/** Give up after this long and offer to try again or set the board up by hand. */
export const SCAN_TIMEOUT_MS = 45_000;

/** The photo as a JPEG no bigger than the model needs, as base64 without the data: prefix. */
export async function shrinkPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const url = canvas.toDataURL('image/jpeg', 0.8);
  return url.slice(url.indexOf(',') + 1);
}

export type ScanResult = { ok: true; read: BoardRead; ms: number } | { ok: false; error: string; needsSignIn?: boolean; cancelled?: boolean };

/** Ask the server to read the board in the photo. Never throws: the screen shows `error` and offers to set it up by hand. `ms` is the whole wait. */
export async function readBoard(photo: string, signal?: AbortSignal): Promise<ScanResult> {
  const t0 = performance.now();
  // Development only: ?scan=demo skips the server and returns the starting position with a couple of checkers moved;
  // &delay=8000 makes the wait as long as you like, to see the progress screen.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('scan') === 'demo') {
    const delay = Number(new URLSearchParams(location.search).get('delay')) || 900;
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, delay);
      signal?.addEventListener('abort', () => (clearTimeout(t), resolve()));
    });
    if (signal?.aborted) return { ok: false, error: '', cancelled: true };
    const r = startingRead();
    r.bottom[4] = 2;
    r.bottom[7] = 1;
    r.confidence = 'medium';
    r.note = 'Demo read: nothing was sent anywhere.';
    return { ok: true, read: r, ms: Math.round(performance.now() - t0) };
  }
  const who = currentIdentity();
  if (!who) return { ok: false, error: 'Sign in to scan a board.', needsSignIn: true };
  const timer = new AbortController();
  const stop = setTimeout(() => timer.abort(), SCAN_TIMEOUT_MS);
  const onAbort = () => timer.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/scan-board`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${who.token}`, apikey: SUPABASE_KEY },
      body: JSON.stringify({ image: photo, mediaType: 'image/jpeg' }),
      signal: timer.signal,
    });
    const body = await res.json().catch(() => null);
    if (res.status === 401) return { ok: false, error: 'Sign in again to scan a board.', needsSignIn: true };
    if (res.status === 429) return { ok: false, error: "You've used your 10 scans for this week. Set the board up by hand, or try again later." };
    if (!res.ok) return { ok: false, error: typeof body?.error === 'string' ? body.error : "Couldn't read that photo." };
    const read = parseRead(body);
    return read ? { ok: true, read, ms: Math.round(performance.now() - t0) } : { ok: false, error: "That didn't look like a backgammon board." };
  } catch {
    if (signal?.aborted) return { ok: false, error: '', cancelled: true };
    if (timer.signal.aborted) return { ok: false, error: 'That took too long. Try again, or set the board up by hand.' };
    return { ok: false, error: "Couldn't reach the server. Check your connection, or set the board up by hand." };
  } finally {
    clearTimeout(stop);
    signal?.removeEventListener('abort', onAbort);
  }
}
