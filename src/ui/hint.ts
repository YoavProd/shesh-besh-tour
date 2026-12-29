import type { Player, Position } from '../engine/board';
import type { CubeDecision, RankedPlay } from '../engine/gnubg';
import type { Alt } from '../review';
import type { Probs } from '../resign';
import type { RollEntry } from '../dice-stats';
// Hashed file name, so a stale CDN or browser copy of older weights can never be loaded.
import netsUrl from '../engine/gnubg-nets.bin?url';
import { createPool, EngineWorker } from '../engine/pool';

let pool: ReturnType<typeof createPool> | null = null;
let ready: Promise<boolean> | null = null;

/** How many engine workers to run: the 2-ply search is split between them. Leave a core for the page. */
const workerCount = () => Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));

/** Start the hint workers and hand them GNU Backgammon's weights (cached offline by the service worker). */
function init(): Promise<boolean> {
  ready ??= (async () => {
    try {
      const r = await fetch(netsUrl);
      if (!r.ok) throw new Error(String(r.status));
      const buf = await r.arrayBuffer();
      const workers = Array.from({ length: workerCount() }, () => {
        const w = new Worker(new URL('../engine/hint.worker.ts', import.meta.url), { type: 'module' });
        w.postMessage({ nets: buf }); // each gets its own copy
        return w;
      });
      pool = createPool(workers as unknown as EngineWorker[]);
      return true;
    } catch {
      ready = null; // try again next time (e.g. first launch while offline)
      return false;
    }
  })();
  return ready;
}

async function ask<T>(msg: object): Promise<T | null> {
  if (!(await init())) return null;
  return pool!<T>(msg);
}

/** GNU Backgammon's 2-ply best play, computed in the background. null if the engine isn't available. */
export const bestPlay = (pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null) =>
  ask<RankedPlay>({ pos, player, dice, cubeOwner });

/** 2-ply equity of the play the human actually made (ends in `played`). */
export const playedEquity = (pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null, played: Position) =>
  ask<number>({ pos, player, dice, cubeOwner, played });

/** GNU Backgammon's 2-ply cube analysis for `player` about to roll (money equities), computed in the background. */
export const cubeAnalysis = (pos: Position, player: Player, cubeOwner: Player | null) => ask<CubeDecision>({ cube: true, pos, player, cubeOwner });

/** Cubeless win chance (0–1) for `player` about to roll at `pos`: gnubg's static 0-ply evaluation, instant. */
export const winChance = (pos: Position, player: Player) => ask<number>({ win: true, pos, player });

/** Top ranked plays (2-ply, 0-ply fill) with probabilities, always including the play that ends in `played`. */
export const rankedAlts = (pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null, played: Position) =>
  ask<Alt[]>({ pos, player, dice, cubeOwner, alts: played });

/** Cubeless win / gammon / backgammon chances for `player` about to roll at `pos` (gnubg static 0-ply). */
export const positionProbs = (pos: Position, player: Player) => ask<Probs>({ probs: true, pos, player });

/** Top ranked plays (2-ply) for the position with the dice already rolled, for comparing the best play with the runner-up. */
export const topAlts = (pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null) =>
  ask<Alt[]>({ pos, player, dice, cubeOwner, top: true });

/** Luck of every roll in a game's log (gnubg 0-ply, cube = 1). null if the engine isn't available or a roll can't be read. */
export const rollLuck = (log: RollEntry[]) => ask<number[]>({ luck: log });

/** Equity the bot gave up with the play that ends in `played` (2-ply, like your ratings); null for a forced play or no engine. */
export const botPlayLoss = (pos: Position, dice: [number, number], cubeOwner: Player | null, played: Position) =>
  ask<number>({ botLoss: played, pos, player: 1, dice, cubeOwner });
