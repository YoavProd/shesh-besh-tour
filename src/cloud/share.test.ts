import { describe, expect, it, vi } from 'vitest';
import { loadShared, shareReview, sharedIdFromUrl } from './share';
import type { LastReview } from '../review';

const lr = { botId: 'b', won: true, at: 1, entries: [{ loss: 0 }] } as unknown as LastReview;
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('shared reviews', () => {
  it('uploads the review and builds a link with its id', async () => {
    const f = reply('Ab3dEf7hJk');
    const link = await shareReview(lr, f);
    expect(link).toMatch(/\?game=Ab3dEf7hJk$/);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toContain('/rest/v1/rpc/bg_share_review');
    expect(JSON.parse(init.body)).toEqual({ p_data: lr });
  });
  it('fails loudly when the upload is refused', async () => {
    await expect(shareReview(lr, reply({ message: 'no' }, 400))).rejects.toThrow();
  });
  it('reads the id from the address, ignoring junk', () => {
    expect(sharedIdFromUrl('?game=Ab3dEf7hJk')).toBe('Ab3dEf7hJk');
    expect(sharedIdFromUrl('?game=../../x')).toBeNull();
    expect(sharedIdFromUrl('?accounts=1')).toBeNull();
  });
  it('loads a shared review, and null for a dead link or a broken one', async () => {
    expect(await loadShared('Ab3dEf7hJk', reply(lr))).toEqual(lr);
    expect(await loadShared('Ab3dEf7hJk', reply(null))).toBeNull();
    expect(await loadShared('Ab3dEf7hJk', reply({ botId: 'b', entries: [] }))).toBeNull();
  });
});
