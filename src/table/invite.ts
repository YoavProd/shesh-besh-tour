/** Sending things out of the app: the system share sheet when there is one, else WhatsApp, else the clipboard. */
export type ShareOutcome = 'shared' | 'whatsapp' | 'copied' | 'cancelled';

/** The wa.me link that opens WhatsApp with the message typed in (the link goes inside the text). */
export const whatsappUrl = (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(withLink(text, url))}`;

/** The text with the link after it, unless the text already carries the link. */
const withLink = (text: string, url: string) => (url && !text.includes(url) ? `${text} ${url}` : text);

/**
 * Share `text` + `url` (and an image `file`, when the share sheet can take one).
 * 1. navigator.share: with the file when canShare({files}) says yes, else text and link only. Closing the sheet = 'cancelled';
 *    any other failure falls through to WhatsApp.
 * 2. wa.me in a new tab ('whatsapp'). 3. If the pop-up is blocked: the clipboard ('copied').
 * If even the clipboard fails it still returns 'copied' after a best effort, so callers can show "copied" or the text by hand.
 */
export async function shareOut(opts: { text: string; url: string; title?: string; file?: Blob }): Promise<ShareOutcome> {
  const { text, url, title, file } = opts;
  // Some share targets drop `url` when a file is attached, so the link also rides in the text.
  const full = withLink(text, url);
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav && typeof nav.share === 'function') {
    let data: ShareData = { title, text: full };
    if (file && typeof File !== 'undefined' && typeof nav.canShare === 'function') {
      const f = file instanceof File ? file : new File([file], 'the-table.png', { type: file.type || 'image/png' });
      try {
        if (nav.canShare({ files: [f] })) data = { title, text: full, files: [f] };
      } catch {
        // canShare can throw on odd inputs: share without the picture
      }
    }
    if (!data.files) data = full === text && url ? { title, text } : { title, text, url };
    try {
      await nav.share(data);
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  const win = typeof window !== 'undefined' ? window : undefined;
  let opened: Window | null = null;
  try {
    // No 'noopener' feature: with it, window.open always returns null and a blocked pop-up can't be told apart.
    opened = win?.open?.(whatsappUrl(text, url), '_blank') ?? null;
    if (opened) opened.opener = null;
  } catch {
    opened = null;
  }
  if (opened) return 'whatsapp';
  try {
    await nav?.clipboard?.writeText(full);
  } catch {
    // nothing more to try; the caller shows the text
  }
  return 'copied';
}
