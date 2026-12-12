/** Sending a photo of a board to be read: shrink it on the phone, send it signed in, get a BoardRead back. */
import { SUPABASE_KEY, SUPABASE_URL } from '../cloud/config';
import { currentIdentity } from '../cloud/account';
import { BoardRead, parseRead, startingRead } from './read';

const MAX_SIDE = 1568;

/** The photo as a JPEG no bigger than the model needs, as base64 without the data: prefix. */
export async function shrinkPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const url = canvas.toDataURL('image/jpeg', 0.85);
  return url.slice(url.indexOf(',') + 1);
}

export type ScanResult = { ok: true; read: BoardRead } | { ok: false; error: string; needsSignIn?: boolean };

/** Ask the server to read the board in the photo. Never throws: the screen shows `error` and offers to set it up by hand. */
export async function readBoard(photo: string): Promise<ScanResult> {
  // Development only: ?scan=demo skips the server and returns the starting position with a couple of checkers moved.
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('scan') === 'demo') {
    await new Promise((r) => setTimeout(r, 900));
    const r = startingRead();
    r.bottom[4] = 2;
    r.bottom[7] = 1;
    r.confidence = 'medium';
    r.note = 'Demo read: nothing was sent anywhere.';
    return { ok: true, read: r };
  }
  const who = currentIdentity();
  if (!who) return { ok: false, error: 'Sign in to scan a board.', needsSignIn: true };
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/scan-board`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${who.token}`, apikey: SUPABASE_KEY },
      body: JSON.stringify({ image: photo, mediaType: 'image/jpeg' }),
    });
    const body = await res.json().catch(() => null);
    if (res.status === 401) return { ok: false, error: 'Sign in again to scan a board.', needsSignIn: true };
    if (res.status === 429) return { ok: false, error: "You've used today's scans. Set it up by hand, or try again tomorrow." };
    if (!res.ok) return { ok: false, error: typeof body?.error === 'string' ? body.error : "Couldn't read that photo." };
    const read = parseRead(body);
    return read ? { ok: true, read } : { ok: false, error: "That didn't look like a backgammon board." };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection, or set the board up by hand." };
  }
}
