import type { Player, Position } from '../engine/board';
import type { RankedPlay } from '../engine/gnubg';
// Hashed file name, so a stale CDN or browser copy of older weights can never be loaded.
import netsUrl from '../engine/gnubg-nets.bin?url';

let worker: Worker | null = null;
let ready: Promise<boolean> | null = null;
let seq = 0;
const pending = new Map<number, (best: RankedPlay | null) => void>();

/** Start the hint worker and hand it GNU Backgammon's weights (cached offline by the service worker). */
function init(): Promise<boolean> {
  ready ??= (async () => {
    try {
      const r = await fetch(netsUrl);
      if (!r.ok) throw new Error(String(r.status));
      const buf = await r.arrayBuffer();
      worker = new Worker(new URL('../engine/hint.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        pending.get(e.data.id)?.(e.data.best ?? null);
        pending.delete(e.data.id);
      };
      worker.postMessage({ nets: buf }, [buf]);
      return true;
    } catch {
      ready = null; // try again next time (e.g. first launch while offline)
      return false;
    }
  })();
  return ready;
}

/** GNU Backgammon's 2-ply best play, computed in the background. null if the engine isn't available. */
export async function bestPlay(pos: Position, player: Player, dice: [number, number], cubeOwner: Player | null): Promise<RankedPlay | null> {
  if (!(await init())) return null;
  const id = ++seq;
  return new Promise((res) => {
    pending.set(id, res);
    worker!.postMessage({ id, pos, player, dice, cubeOwner });
  });
}
