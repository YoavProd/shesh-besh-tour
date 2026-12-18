/** Sending things out of the app: the system share sheet when there is one, else WhatsApp, else the clipboard. */
export type ShareOutcome = 'shared' | 'whatsapp' | 'copied' | 'cancelled';

export async function shareOut(opts: { text: string; url: string; title?: string; file?: Blob }): Promise<ShareOutcome> {
  void opts;
  throw new Error('not implemented');
}
