import { allHome, Player, Position, pipCount } from './engine/board';
import { hasContact } from './blunderLog';
import { legalPlays, Play } from './engine/moves';

/** A pure bear-off nobody can still turn around: no contact, both sides home. Works with a live cube too: you double before rolling, and auto-finish only plays the roll you already have. */
export const autoFinishable = (s: Position): boolean => !hasContact(s) && allHome(s, 0) && allHome(s, 1);

/** The "max bear-off" play: most checkers off, then the fewest pips left. */
export function maxBearOff(s: Position, p: Player, dice: [number, number]): Play | null {
  let best: Play | null = null;
  let key = [-1, 0];
  for (const pl of legalPlays(s, p, dice)) {
    const k = [pl.result.off[p], -pipCount(pl.result, p)];
    if (k[0] > key[0] || (k[0] === key[0] && k[1] > key[1]) || !best) (best = pl), (key = k);
  }
  return best;
}
