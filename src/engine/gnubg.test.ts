/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import fixture from './gnubg.fixture.json';
import cubeFixture from './gnubg.cube.fixture.json';
import { cubeDecision, evaluate, loadNets, playEquity, rankPlays, toGBoard } from './gnubg';
import { initialPosition, Player, Position } from './board';

// Reference values captured from the real GNU Backgammon 1.08.003 (see fixture "source").
beforeAll(() => {
  const b = readFileSync('src/engine/gnubg-nets.bin');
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

  // Bearoff positions are excluded: gnubg uses exact bearoff tables there, the port uses the race net.
  it(`matches gnubg's 2-ply hint on ${fixture.twoPly.cases.length} positions`, () => {
    for (const c of fixture.twoPly.cases) {
      const best = rankPlays(c.pos as Position, c.p as Player, c.dice as [number, number], null, 2)[0];
      expect(Math.abs(best.equity - c.bestEq)).toBeLessThan(1e-4);
    }
  }, 60_000);

  it("scores a given play at 2-ply the same as the hint's ranking", () => {
    const c = fixture.twoPly.cases[0];
    const [pos, p, dice] = [c.pos as Position, c.p as Player, c.dice as [number, number]];
    const best = rankPlays(pos, p, dice, null, 2)[0];
    expect(playEquity(pos, p, dice, null, best.play.result)).toBeCloseTo(best.equity, 9);
  }, 60_000);
});

describe('cube decision', () => {
  it(`matches gnubg's 2-ply No Double / Double-Take on ${cubeFixture.cases.length} positions`, () => {
    for (const c of cubeFixture.cases) {
      const d = cubeDecision(c.pos as Position, c.p as Player, null, 2);
      expect(Math.abs(d.nd - c.nd)).toBeLessThan(1e-3);
      expect(Math.abs(d.dt - c.dt)).toBeLessThan(1e-3);
      const proper = c.dt >= c.nd && 1 >= c.nd ? (c.dt >= 1 ? 'double, pass' : 'double, take') : c.nd > 1 ? 'too good' : 'no double';
      expect(d.proper).toBe(proper);
    }
  }, 120_000);
});

describe('win chance', () => {
  it('is about even in the opening position and lopsided when far ahead', () => {
    const start = initialPosition();
    const even = evaluate(toGBoard(start, 0))[0];
    expect(even).toBeGreaterThan(0.45);
    expect(even).toBeLessThan(0.55);
    const ahead = { points: Array.from({ length: 24 }, (_, i) => (i >= 3 && i <= 5 ? 5 : i === 0 ? -15 : 0)), bar: [0, 0] as [number, number], off: [0, 0] as [number, number] };
    expect(evaluate(toGBoard(ahead, 0))[0]).toBeGreaterThan(0.8);
  });
});
