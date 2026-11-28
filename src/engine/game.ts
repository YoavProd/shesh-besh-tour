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

export interface Cube {
  value: number;
  owner: Player | null; // null = centred, either side may double
}

/** `length` 0 = a money game (one game, no Crawford). */
export interface MatchState {
  length: number;
  score: [number, number];
  crawford: boolean; // the current game is the Crawford game: no doubling
  crawfordDone: boolean;
}

export const newCube = (): Cube => ({ value: 1, owner: null });
export const newMatch = (length: number): MatchState => ({ length, score: [0, 0], crawford: false, crawfordDone: false });

export function canDouble(cube: Cube, p: Player, m: MatchState): boolean {
  if (cube.owner !== null && cube.owner !== p) return false;
  if (cube.value >= 64) return false;
  if (m.length === 0) return true;
  // No doubling in the Crawford game, nor once the current cube already wins the match.
  return !m.crawford && m.score[p] + cube.value < m.length;
}

/** Nobody can double any more: the Crawford game, a dead cube (each side's score plus the cube already reaches the match length), or a cube at 64. */
export const cubeOff = (cube: Cube, m: MatchState): boolean => !canDouble(cube, 0, m) && !canDouble(cube, 1, m);

/** The match-rule label for the board: the Crawford game, or the games after it. null in a money game or before the Crawford game. */
export const ruleTag = (m: MatchState): 'Crawford' | 'Post-Crawford' | null => (m.length === 0 ? null : m.crawford ? 'Crawford' : m.crawfordDone ? 'Post-Crawford' : null);

/** Record a finished game in the match. */
export function afterGame(m: MatchState, winner: Player, points: number): MatchState {
  const score: [number, number] = [m.score[0], m.score[1]];
  score[winner] += points;
  // The game after someone first reaches match point minus one is the Crawford game.
  const crawford = m.length > 0 && !m.crawfordDone && score[winner] === m.length - 1;
  return { ...m, score, crawford, crawfordDone: m.crawfordDone || crawford };
}

export const matchWinner = (m: MatchState): Player | null =>
  m.length > 0 && m.score[0] >= m.length ? 0 : m.length > 0 && m.score[1] >= m.length ? 1 : null;

/** Opening roll: each side rolls one die; re-roll ties. Higher die moves first with both dice. */
export function openingRoll(rng: Rng = Math.random): { first: Player; dice: [number, number] } {
  for (;;) {
    const a = rollDie(rng);
    const b = rollDie(rng);
    if (a !== b) return { first: a > b ? 0 : 1, dice: [a, b] };
  }
}
