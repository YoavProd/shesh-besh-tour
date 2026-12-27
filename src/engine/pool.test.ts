/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import fixture from './gnubg.fixture.json';
import { answer } from './answer';
import { loadNets } from './gnubg';
import { createPool, EngineWorker, work } from './pool';

beforeAll(() => {
  const b = readFileSync('src/engine/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
});

/** A worker in the same process: messages are copied and answered later, as a real one would. */
function fake(broken = false): EngineWorker {
  const w: EngineWorker = {
    onmessage: null,
    onerror: null,
    postMessage: (m) => {
      const copy = structuredClone(m);
      setTimeout(() => (broken ? w.onerror!(new Error('boom')) : w.onmessage!({ data: structuredClone(work(copy)) })));
    },
  };
  return w;
}

const [a, b] = fixture.twoPly.cases;
const requests = (c: typeof a, played: unknown) => {
  const base = { pos: c.pos, player: c.p, dice: c.dice, cubeOwner: null };
  return [base, { ...base, alts: played }, { ...base, top: true }, { cube: true, pos: c.pos, player: c.p, cubeOwner: null }];
};

describe('engine worker pool', () => {
  it('gives exactly the single-worker answers, also when a helper dies', async () => {
    for (const [c, ask] of [
      [a, createPool([fake(), fake(), fake()])],
      [b, createPool([fake(), fake(true)])],
    ] as const) {
      const best = (answer(requests(c, null)[0]) as { play: { result: unknown } }).play.result;
      // Ask the pool first: the single-worker answer would otherwise be remembered and nothing split.
      const reqs = requests(c, best).reverse();
      const pooled = await Promise.all(reqs.map((r) => ask(r)));
      expect(pooled).toEqual(reqs.map((r) => answer(r)));
    }
  }, 60_000);
});
