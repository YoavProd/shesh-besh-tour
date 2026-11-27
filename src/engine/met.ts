import type { MatchState } from './game';
import { MET_DATA } from './met-data';

export type MetId = 'kazaross-xg2' | 'rockwell-kazaross';
export const DEFAULT_MET: MetId = 'kazaross-xg2';
export const MET_NAMES: Record<MetId, string> = { 'kazaross-xg2': 'Kazaross-XG2', 'rockwell-kazaross': 'Rockwell-Kazaross' };

/**
 * Player 0's chance of winning the match when player 0 is `away0` points from winning and
 * player 1 `away1`. `post` = post-Crawford (the 1-away player never gets the cube again).
 */
export function matchEquity(away0: number, away1: number, post = false, table: MetId = DEFAULT_MET): number {
  if (away0 <= 0) return 1;
  if (away1 <= 0) return 0;
  const { pre, post: pc } = MET_DATA[table];
  // shortcut: matches longer than the 25-point table are clamped to it, when we ever offer them.
  const a = Math.min(away0, 25);
  const b = Math.min(away1, 25);
  if (post && a === 1 && b > 1) return 1 - pc[b - 1];
  if (post && b === 1 && a > 1) return pc[a - 1];
  return pre[a - 1][b - 1];
}

/** The taker's winning chance needed to take a double to 2×`cube`: break-even of take vs drop in match equity. */
export function takePoint(m: MatchState, cube: number, taker: 0 | 1, table: MetId = DEFAULT_MET): number {
  const eq = (winner: 0 | 1, pts: number) => {
    const s = [...m.score];
    s[winner] += pts;
    const p0 = matchEquity(m.length - s[0], m.length - s[1], m.crawfordDone, table);
    return taker === 0 ? p0 : 1 - p0;
  };
  const q = (1 - taker) as 0 | 1;
  const lose = eq(q, 2 * cube);
  return (eq(q, cube) - lose) / (eq(taker, 2 * cube) - lose);
}
