import type { Player } from './board';
import { rankPlays } from './gnubg';
import { decodePositionId } from './ids';
import type { BestAfter } from '../luck';

/** gnubg's 0-ply equity after the roller's best play (as its own luck analysis uses), for the position before a roll. */
export function engineBestAfter(pid: string, by: Player, cubeOwner: Player | null): BestAfter {
  const pos = decodePositionId(pid, by);
  if (!pos) throw new Error('bad position id');
  return (d) => rankPlays(pos, by, d, cubeOwner, 0)[0].equity;
}
