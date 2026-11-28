import { applyStep, BAR, canStep, Move, own, Player, Position, positionKey } from './board';

export interface Play {
  moves: Move[];
  result: Position;
}

export function diceToUse(dice: [number, number]): number[] {
  return dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
}

function sources(s: Position, p: Player): number[] {
  if (s.bar[p] > 0) return [BAR];
  const out: number[] = [];
  for (let pip = 24; pip >= 1; pip--) if (own(s, p, pip) > 0) out.push(pip);
  return out;
}

/** Every legal single step: each distinct remaining die × each source it can move. */
function* steps(pos: Position, p: Player, remaining: number[]) {
  const tried = new Set<number>();
  for (let k = 0; k < remaining.length; k++) {
    const d = remaining[k];
    if (tried.has(d)) continue;
    tried.add(d);
    const rest = remaining.slice(0, k).concat(remaining.slice(k + 1));
    for (const from of sources(pos, p)) if (canStep(pos, p, from, d)) yield { ...applyStep(pos, p, from, d), rest };
  }
}

/**
 * Every legal full play for the roll, following the rules that a player must use
 * as many dice as possible and, if only one of two different dice can be used,
 * the larger one. Use `uniquePlays` to collapse plays that end in the same position.
 */
export function legalPlays(s: Position, p: Player, dice: [number, number]): Play[] {
  const results: Play[] = [];
  const isDouble = dice[0] === dice[1];

  const walk = (pos: Position, remaining: number[], moves: Move[]) => {
    let moved = false;
    for (const st of steps(pos, p, remaining)) {
      // With doubles, only generate non-increasing "from" order: same end positions, far fewer permutations.
      if (isDouble && moves.length > 0 && st.move.from > moves[moves.length - 1].from) continue;
      moved = true;
      walk(st.pos, st.rest, moves.concat(st.move));
    }
    if (!moved) results.push({ moves, result: pos });
  };

  walk(s, diceToUse(dice), []);

  const maxLen = Math.max(...results.map((r) => r.moves.length));
  let plays = results.filter((r) => r.moves.length === maxLen);
  if (maxLen === 1 && !isDouble) {
    const high = Math.max(dice[0], dice[1]);
    if (plays.some((r) => r.moves[0].die === high)) plays = plays.filter((r) => r.moves[0].die === high);
  }
  return plays;
}

/** Collapse plays that lead to the same resulting position. */
export function uniquePlays(plays: Play[]): Play[] {
  const seen = new Map<string, Play>();
  for (const pl of plays) {
    const k = positionKey(pl.result);
    if (!seen.has(k)) seen.set(k, pl);
  }
  return [...seen.values()];
}

/**
 * A turn in progress, for step-by-step input. Any order of steps is accepted
 * as long as it can still finish in one of the legal end positions.
 */
export interface Turn {
  player: Player;
  dice: [number, number];
  start: Position;
  pos: Position;
  remaining: number[];
  made: Move[];
  maxLen: number;
  targets: Set<string>;
}

export function startTurn(s: Position, p: Player, dice: [number, number]): Turn {
  const plays = legalPlays(s, p, dice);
  return {
    player: p,
    dice,
    start: s,
    pos: s,
    remaining: diceToUse(dice),
    made: [],
    maxLen: plays[0].moves.length,
    targets: new Set(plays.map((pl) => positionKey(pl.result))),
  };
}

function reachable(pos: Position, p: Player, remaining: number[], left: number, targets: Set<string>): boolean {
  if (left === 0) return targets.has(positionKey(pos));
  for (const st of steps(pos, p, remaining)) if (reachable(st.pos, p, st.rest, left - 1, targets)) return true;
  return false;
}

/** The single steps the player may make next. */
export function nextSteps(t: Turn): Move[] {
  const left = t.maxLen - t.made.length;
  if (left <= 0) return [];
  return [...steps(t.pos, t.player, t.remaining)]
    .filter((st) => reachable(st.pos, t.player, st.rest, left - 1, t.targets))
    .map((st) => st.move);
}

export function makeStep(t: Turn, from: number, die: number): Turn {
  const step = applyStep(t.pos, t.player, from, die);
  const k = t.remaining.indexOf(die);
  return {
    ...t,
    pos: step.pos,
    remaining: t.remaining.slice(0, k).concat(t.remaining.slice(k + 1)),
    made: t.made.concat(step.move),
  };
}

export const turnComplete = (t: Turn) => t.made.length >= t.maxLen;

/** If the rest of the turn can only end one way, the steps to get there (else null). */
export function forcedRest(t: Turn): Move[] | null {
  let first: Move[] | null = null;
  let key: string | null = null;
  let multiple = false;
  const walk = (u: Turn, path: Move[]) => {
    if (multiple) return;
    if (turnComplete(u)) {
      const k = positionKey(u.pos);
      if (key === null) [key, first] = [k, path];
      else if (key !== k) multiple = true;
      return;
    }
    for (const m of nextSteps(u)) walk(makeStep(u, m.from, m.die), path.concat(m));
  };
  walk(t, []);
  return multiple ? null : first;
}

/** Rebuild a turn in progress by re-applying saved steps (used to resume after the app was killed). */
export function resumeTurn(t: Turn, made: Move[]): Turn {
  return made.reduce((u, m) => makeStep(u, m.from, m.die), t);
}

/** Take back the last n steps of the turn (all of them when n is large). */
export function undoSteps(t: Turn, n: number): Turn {
  let u: Turn = { ...t, pos: t.start, remaining: diceToUse(t.dice), made: [] };
  for (const m of t.made.slice(0, Math.max(0, t.made.length - n))) u = makeStep(u, m.from, m.die);
  return u;
}

/** Take back the last step of the turn. */
export const undoLast = (t: Turn): Turn => undoSteps(t, 1);

/**
 * Where one checker can go this turn, using one or more dice in a row,
 * with the shortest sequence of steps to get there.
 */
export function destinations(t: Turn, from: number): Map<number, Move[]> {
  const out = new Map<number, Move[]>();
  const explore = (u: Turn, at: number, path: Move[]) => {
    for (const m of nextSteps(u)) {
      if (m.from !== at) continue;
      const p2 = path.concat(m);
      const known = out.get(m.to);
      if (!known || known.length > p2.length) out.set(m.to, p2);
      if (m.to !== 0) explore(makeStep(u, m.from, m.die), m.to, p2);
    }
  };
  explore(t, from, []);
  return out;
}
