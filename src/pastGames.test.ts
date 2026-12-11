import { describe, expect, it } from 'vitest';
import { filterPast, pastOptions, ALL_PAST } from './pastGames';
import type { LastReview } from './review';

const e = (loss: number) => ({ kind: 'cube', loss }) as unknown as LastReview['entries'][number];
const g = (at: number, botId: string, length: number | undefined, losses: number[]): LastReview => ({ botId, won: true, at, entries: losses.map(e), length });
const h = [g(1, 'a', 3, [0.1]), g(2, 'b', 0, [0.01]), g(3, 'a', undefined, []), g(4, 'b', 3, [0.05])];

describe('pastGames', () => {
  it('lists distinct bots and sorted lengths', () => {
    expect(pastOptions(h)).toEqual({ bots: ['a', 'b'], lengths: [0, 3] });
  });
  it('sorts newest first by default', () => {
    expect(filterPast(h, ALL_PAST).map((x) => x.at)).toEqual([4, 3, 2, 1]);
  });
  it('filters by bot and length; unknown length only under all', () => {
    expect(filterPast(h, { ...ALL_PAST, botId: 'a' }).map((x) => x.at)).toEqual([3, 1]);
    expect(filterPast(h, { ...ALL_PAST, length: 3 }).map((x) => x.at)).toEqual([4, 1]);
    expect(filterPast(h, { ...ALL_PAST, botId: 'b', length: 0 }).map((x) => x.at)).toEqual([2]);
  });
  it('sorts by best PR with unrated games last', () => {
    expect(filterPast(h, { ...ALL_PAST, sort: 'pr' }).map((x) => x.at)).toEqual([2, 4, 1, 3]);
  });
  it('does not mutate the input', () => {
    const copy = [...h];
    filterPast(h, { ...ALL_PAST, sort: 'pr' });
    expect(h).toEqual(copy);
  });
});
