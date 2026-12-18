import { Player } from './board';
import { Rng, rollDie } from './game';

/**
 * Verifiable dice. Every game draws all its dice (both sides, opening roll included) from one seeded stream,
 * so the same seed always gives the same sequence of rolls.
 *
 * Algorithm (pinned): the seed string is hashed to 128 bits with cyrb128, then drives sfc32; each rng() call is
 * one uniform float in [0,1) and each die is 1 + floor(rng() * 6) (rollDie in game.ts).
 * Changing any of that changes every sequence: bump DICE_VERSION when you do.
 */
export const DICE_VERSION = 1;

/** 12 lowercase hex characters from the platform CSPRNG. */
export function makeSeed(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

/** Deterministic generator for a seed (cyrb128 → sfc32). */
export function makeRng(seed: string): Rng {
  let [a, b, c, d] = cyrb128(seed);
  return () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/** A game's dice. `used` counts rng() calls consumed, so a resumed game fast-forwards and carries on with the same sequence. */
export class DiceSource {
  private rng: Rng;
  used: number;

  constructor(readonly seed: string, used = 0) {
    this.rng = makeRng(seed);
    for (let i = 0; i < used; i++) this.rng();
    this.used = used;
  }

  private next = (): number => (this.used++, this.rng());

  roll(): [number, number] {
    return [rollDie(this.next), rollDie(this.next)];
  }

  /** Each side rolls one die, ties re-rolled (so it can consume more than two draws). Higher die moves first with both dice. */
  opening(): { first: Player; dice: [number, number] } {
    for (;;) {
      const a = rollDie(this.next);
      const b = rollDie(this.next);
      if (a !== b) return { first: a > b ? 0 : 1, dice: [a, b] };
    }
  }
}
