/** "Replay my split": play on from where two games parted, with one side's choice made. */
import { applyStep, type Player, type Position } from '../engine/board';
import type { Cube } from '../engine/game';
import type { Split } from './types';

/**
 * The position to play on from after `side`'s choice at the split, who acts next, and the cube.
 * A checker play: that side's moves applied to the start, the House (player 1) to roll.
 * A cube decision (`Split` keeps no cube, so the cube is taken as centred at 1 before it):
 * you doubled → you roll with the House owning a 2-cube; no double → you roll, cube centred;
 * you took the House's double → the House rolls, you own a 2-cube; you passed → the House rolls with the cube centred (the passed game is played on).
 */
export function replayStart(split: Split, side: 'a' | 'b'): { pos: Position; toAct: Player; cube: Cube } {
  const s = split[side];
  const centred: Cube = { value: 1, owner: null };
  if (split.kind === 'move') {
    let pos = split.start;
    for (const m of s.played) pos = applyStep(pos, 0, m.from, m.die).pos;
    return { pos, toAct: 1, cube: centred };
  }
  switch (s.action) {
    case 'double':
      return { pos: split.start, toAct: 0, cube: { value: 2, owner: 1 } };
    case 'take':
      return { pos: split.start, toAct: 1, cube: { value: 2, owner: 0 } };
    case 'pass':
      return { pos: split.start, toAct: 1, cube: centred };
    default:
      return { pos: split.start, toAct: 0, cube: centred };
  }
}
