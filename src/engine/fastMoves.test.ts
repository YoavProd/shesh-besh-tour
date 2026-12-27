import { describe, expect, it } from 'vitest';
import { initialPosition, Player, Position } from './board';
import { BOARD, generate, results } from './fastMoves';
import { toGBoard } from './gnubg';
import { legalPlays, uniquePlays } from './moves';

/** The search's generator must give the same positions in the same order as the rules module. */
describe('fast move generator', () => {
  it('matches uniquePlays(legalPlays()) on every roll over many random games', () => {
    let seed = 1;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    let checked = 0;
    for (let game = 0; game < 40; game++) {
      let pos: Position = initialPosition();
      let p: Player = 0;
      for (let turn = 0; turn < 200 && pos.off[0] < 15 && pos.off[1] < 15; turn++) {
        const [them, me] = toGBoard(pos, p);
        for (let a = 1; a <= 6; a++)
          for (let b = 1; b <= 6; b++) {
            if (turn % 3 && a !== 1 + (turn % 6)) continue;
            const want = uniquePlays(legalPlays(pos, p, [a, b])).map((pl) => {
              const [o, m] = toGBoard(pl.result, p);
              return `${m}|${o}`;
            });
            const n = generate(me, them, a, b);
            const got = Array.from({ length: n }, (_, i) => `${results.slice(i * BOARD, i * BOARD + 25)}|${results.slice(i * BOARD + 25, (i + 1) * BOARD)}`);
            // Message only built on failure: keeps the loop fast.
            if (got.join(';') !== want.join(';')) expect({ pos, p, a, b, got }).toEqual({ pos, p, a, b, got: want });
            checked++;
          }
        const plays = uniquePlays(legalPlays(pos, p, [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)]));
        pos = plays[Math.floor(rnd() * plays.length)].result;
        p = (1 - p) as Player;
      }
    }
    expect(checked).toBeGreaterThan(10_000);
  }, 60_000);
});
