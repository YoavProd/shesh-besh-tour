import { CHECKERS, other, own, Player, Position } from './board';

export type WinKind = 'single' | 'gammon' | 'backgammon';

export interface GameResult {
  winner: Player;
  kind: WinKind;
  multiplier: 1 | 2 | 3;
}

export function gameResult(s: Position): GameResult | null {
  for (const winner of [0, 1] as Player[]) {
    if (s.off[winner] < CHECKERS) continue;
    const loser = other(winner);
    if (s.off[loser] > 0) return { winner, kind: 'single', multiplier: 1 };
    // Backgammon: loser still on the bar or inside the winner's home board
    // (the loser's pips 19..24).
    let deep = s.bar[loser] > 0;
    for (let pip = 19; pip <= 24 && !deep; pip++) if (own(s, loser, pip) > 0) deep = true;
    return deep
      ? { winner, kind: 'backgammon', multiplier: 3 }
      : { winner, kind: 'gammon', multiplier: 2 };
  }
  return null;
}

export type Rng = () => number;

export const rollDie = (rng: Rng = Math.random) => 1 + Math.floor(rng() * 6);

export function rollDice(rng: Rng = Math.random): [number, number] {
  return [rollDie(rng), rollDie(rng)];
}

/** Opening roll: each side rolls one die; re-roll ties. Higher die moves first with both dice. */
export function openingRoll(rng: Rng = Math.random): { first: Player; dice: [number, number] } {
  for (;;) {
    const a = rollDie(rng);
    const b = rollDie(rng);
    if (a !== b) return { first: a > b ? 0 : 1, dice: [a, b] };
  }
}
