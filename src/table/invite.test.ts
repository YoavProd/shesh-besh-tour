import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareOut, whatsappUrl } from './invite';

const TEXT = 'The Table · Thu 18 Dec: Abba 91, you 84.';
const URL_ = 'https://example.test/#t=ABC123';

function fakeWindow(opened: boolean) {
  const open = vi.fn(() => (opened ? ({ opener: {} } as unknown as Window) : null));
  vi.stubGlobal('window', { open });
  return open;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('whatsappUrl', () => {
  it('puts the text and the link in one encoded message', () => {
    expect(whatsappUrl('a b', 'https://x.test/?q=1')).toBe(`https://wa.me/?text=${encodeURIComponent('a b https://x.test/?q=1')}`);
  });
  it('does not repeat a link the text already carries', () => {
    expect(whatsappUrl(`hi ${URL_}`, URL_)).toBe(`https://wa.me/?text=${encodeURIComponent(`hi ${URL_}`)}`);
  });
  it('leaves the link out when there is none', () => {
    expect(whatsappUrl('hi', '')).toBe('https://wa.me/?text=hi');
  });
});

describe('shareOut', () => {
  it('uses the share sheet with the picture when it can take files', async () => {
    const share = vi.fn(async () => {});
    const canShare = vi.fn(() => true);
    vi.stubGlobal('navigator', { share, canShare });
    const open = fakeWindow(true);
    const out = await shareOut({ text: TEXT, url: URL_, title: 'The Table', file: new Blob(['x'], { type: 'image/png' }) });
    expect(out).toBe('shared');
    const data = (share.mock.calls[0] as unknown as [ShareData])[0];
    expect(data.files).toHaveLength(1);
    expect(data.files![0].type).toBe('image/png');
    expect(data.text).toBe(`${TEXT} ${URL_}`);
    expect(open).not.toHaveBeenCalled();
  });

  it('shares text and link without the picture when files are not supported', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { share, canShare: () => false });
    const out = await shareOut({ text: TEXT, url: URL_, file: new Blob(['x'], { type: 'image/png' }) });
    expect(out).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: undefined, text: TEXT, url: URL_ });
  });

  it('shares text and link when there is no file', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { share });
    expect(await shareOut({ text: TEXT, url: URL_ })).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: undefined, text: TEXT, url: URL_ });
  });

  it('shares the text alone when it already carries the link', async () => {
    const share = vi.fn(async () => {});
    vi.stubGlobal('navigator', { share });
    expect(await shareOut({ text: `${TEXT}\n${URL_}`, url: URL_ })).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: undefined, text: `${TEXT}\n${URL_}` });
  });

  it('reports cancelled when the share sheet is closed', async () => {
    const err = Object.assign(new Error('closed'), { name: 'AbortError' });
    vi.stubGlobal('navigator', { share: vi.fn(async () => Promise.reject(err)) });
    const open = fakeWindow(true);
    expect(await shareOut({ text: TEXT, url: URL_ })).toBe('cancelled');
    expect(open).not.toHaveBeenCalled();
  });

  it('falls back to WhatsApp when the share sheet fails for another reason', async () => {
    const err = Object.assign(new Error('no'), { name: 'NotAllowedError' });
    vi.stubGlobal('navigator', { share: vi.fn(async () => Promise.reject(err)) });
    const open = fakeWindow(true);
    expect(await shareOut({ text: TEXT, url: URL_ })).toBe('whatsapp');
    expect(open).toHaveBeenCalledWith(whatsappUrl(TEXT, URL_), '_blank');
  });

  it('opens WhatsApp when there is no share sheet', async () => {
    vi.stubGlobal('navigator', {});
    const open = fakeWindow(true);
    expect(await shareOut({ text: TEXT, url: URL_ })).toBe('whatsapp');
    expect((open.mock.calls[0] as unknown as string[])[0]).toBe(`https://wa.me/?text=${encodeURIComponent(`${TEXT} ${URL_}`)}`);
  });

  it('copies to the clipboard when the pop-up is blocked', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    fakeWindow(false);
    expect(await shareOut({ text: TEXT, url: URL_ })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(`${TEXT} ${URL_}`);
  });

  it('still answers copied when the clipboard fails too', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(async () => Promise.reject(new Error('denied'))) } });
    vi.stubGlobal('window', { open: () => { throw new Error('blocked'); } });
    expect(await shareOut({ text: TEXT, url: URL_ })).toBe('copied');
  });
});
