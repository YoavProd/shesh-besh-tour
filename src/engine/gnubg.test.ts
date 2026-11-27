/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import fixture from './gnubg.fixture.json';
import { evaluate, loadNets, rankPlays, toGBoard } from './gnubg';
import type { Player, Position } from './board';

// Reference values captured from the real GNU Backgammon 1.08.003 (see fixture "source").
beforeAll(() => {
  const b = readFileSync('public/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
});

describe('GNU Backgammon port', () => {
  it(`matches gnubg on ${fixture.cases.length} positions`, () => {
    for (const c of fixture.cases) {
      const pos = c.pos as Position;
      const p = c.p as Player;
      const out = evaluate(toGBoard(pos, p));
      out.forEach((v, k) => expect(Math.abs(v - c.static[k])).toBeLessThan(2e-4));
      const best = rankPlays(pos, p, c.dice as [number, number], null)[0];
      expect(Math.abs(best.equity - c.bestEq)).toBeLessThan(1e-5);
    }
  });
});
