import type { Player } from './board';
import { rankPlays } from './gnubg';
import { decodePositionId } from './ids';
import type { BestAfter } from '../luck';

type Top = { equity: number; win: number };

/** gnubg's 0-ply best play for each roll from the position before a roll (as its own luck analysis uses), memoised per roll. */
function engineBest(pid: string, by: Player, cubeOwner: Player | null): (d: [number, number]) => Top {
  const pos = decodePositionId(pid, by);
  if (!pos) throw new Error('bad position id');
  const memo = new Map<string, Top>();
  return (d) => {
    const k = d.join();
    let t = memo.get(k);
    if (!t) memo.set(k, (t = rankPlays(pos, by, d, cubeOwner, 0)[0]));
    return t;
  };
}

/** Equity after the roller's best play. */
export function engineBestAfter(pid: string, by: Player, cubeOwner: Player | null): BestAfter {
  const best = engineBest(pid, by, cubeOwner);
  return (d) => best(d).equity;
}

/** Equity and win chance (0..1) after the roller's best play, sharing one engine pass. */
export function engineBestBoth(pid: string, by: Player, cubeOwner: Player | null): { eq: BestAfter; win: BestAfter } {
  const best = engineBest(pid, by, cubeOwner);
  return { eq: (d) => best(d).equity, win: (d) => best(d).win };
}
