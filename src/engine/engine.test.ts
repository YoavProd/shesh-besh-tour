import { describe, expect, it } from 'vitest';
import { BAR, initialPosition, own, pipCount, Player, Position, toIndex } from './board';
import { afterGame, canDouble, cubeOff, gameResult, matchWinner, MatchState, newCube, newMatch, ruleTag } from './game';
import { destinations, forcedRest, legalPlays, makeStep, nextSteps, resumeTurn, startTurn, turnComplete, undoLast, undoSteps, uniquePlays } from './moves';

/** Build a position from per-player maps of pip → count (in each player's own pips). */
function pos(p0: Record<number, number>, p1: Record<number, number>, extra: Partial<Position> = {}): Position {
  const points = new Array(24).fill(0);
  for (const [pip, n] of Object.entries(p0)) points[toIndex(0, +pip)] += n;
  for (const [pip, n] of Object.entries(p1)) points[toIndex(1, +pip)] -= n;
  const c0 = Object.values(p0).reduce((a, b) => a + b, 0);
  const c1 = Object.values(p1).reduce((a, b) => a + b, 0);
  const bar = extra.bar ?? [0, 0];
  return { points, bar, off: extra.off ?? [15 - c0 - bar[0], 15 - c1 - bar[1]] };
}

describe('setup', () => {
  it('starts with 15 checkers each and 167 pips', () => {
    const s = initialPosition();
    for (const p of [0, 1] as Player[]) {
      let n = 0;
      for (let pip = 1; pip <= 24; pip++) n += own(s, p, pip);
      expect(n).toBe(15);
      expect(pipCount(s, p)).toBe(167);
    }
  });
});

describe('legal plays', () => {
  it('opening 3-1 has the classic 8/5 6/5 among 16 unique plays', () => {
    const plays = uniquePlays(legalPlays(initialPosition(), 0, [3, 1]));
    expect(plays.length).toBe(16);
    const point = plays.find((pl) => own(pl.result, 0, 5) === 2);
    expect(point).toBeTruthy();
  });

  it('player 1 mirrors player 0', () => {
    const a = uniquePlays(legalPlays(initialPosition(), 0, [6, 4])).length;
    const b = uniquePlays(legalPlays(initialPosition(), 1, [6, 4])).length;
    expect(a).toBe(b);
  });

  it('must play the larger die when only one die can be used', () => {
    // One checker on pip 9, dice 6-1: 9→8 then 8→2, or 9→3 then 3→2 — the
    // opponent holds pip 2, so only one die can be used, and it must be the 6.
    // Opponent pips are mirrored: player 0's pip x is player 1's pip 25-x.
    const s = pos({ 9: 1 }, { [25 - 2]: 2, 10: 13 });
    const plays = legalPlays(s, 0, [6, 1]);
    expect(plays.every((pl) => pl.moves.length === 1)).toBe(true);
    expect(plays.every((pl) => pl.moves[0].die === 6)).toBe(true);
  });

  it('has no legal play when the bar checker faces a closed board', () => {
    // Player 1's home (their pips 1..6) is where player 0 enters.
    const s = pos({ 13: 14 }, { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 }, { bar: [1, 0] });
    const plays = legalPlays(s, 0, [3, 5]);
    expect(plays.length).toBe(1);
    expect(plays[0].moves.length).toBe(0);
  });

  it('must enter from the bar before anything else', () => {
    const s = pos({ 13: 14 }, { 1: 15 }, { bar: [1, 0] });
    const plays = legalPlays(s, 0, [4, 2]);
    expect(plays.every((pl) => pl.moves[0].from === BAR)).toBe(true);
  });

  it('bears off with a high roll from the highest point only', () => {
    const s = pos({ 4: 1, 2: 1 }, { 1: 15 });
    const plays = uniquePlays(legalPlays(s, 0, [6, 5]));
    // Both checkers come off.
    expect(plays.some((pl) => pl.result.off[0] === 15)).toBe(true);
  });

  it('does not bear off while a checker is outside home', () => {
    const s = pos({ 7: 1, 2: 1 }, { 1: 15 });
    const plays = legalPlays(s, 0, [6, 6]);
    // 7→1 first, then bearing off becomes possible.
    expect(plays.every((pl) => pl.moves[0].from === 7)).toBe(true);
  });

  it('hits a blot and sends it to the bar', () => {
    const s = pos({ 10: 15 }, { [25 - 7]: 1, 1: 14 });
    const hits = legalPlays(s, 0, [3, 1]).filter((pl) => pl.moves.some((m) => m.hit));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].result.bar[1]).toBe(1);
  });
});

describe('step-by-step turns', () => {
  it('accepts doubles in any order', () => {
    let t = startTurn(initialPosition(), 0, [3, 3]);
    // 6/3 first, then 13/10 (higher "from" after a lower one).
    expect(nextSteps(t).some((m) => m.from === 6)).toBe(true);
    t = makeStep(t, 6, 3);
    expect(nextSteps(t).some((m) => m.from === 13)).toBe(true);
    t = makeStep(t, 13, 3);
    t = makeStep(t, 8, 3);
    t = makeStep(t, 8, 3);
    expect(turnComplete(t)).toBe(true);
  });

  it('blocks a first step that would make a full play impossible', () => {
    const s = pos({ 9: 1 }, { [25 - 2]: 2, 10: 13 });
    const t = startTurn(s, 0, [6, 1]);
    const steps = nextSteps(t);
    expect(steps.length).toBe(1);
    expect(steps[0].die).toBe(6);
  });
});

describe('turn helpers', () => {
  it('offers combined destinations for one checker and undoes one step', () => {
    let t = startTurn(initialPosition(), 0, [6, 5]);
    const d = destinations(t, 24);
    // 24→19 is blocked (opponent's 6-point), so the 5 only works after the 6.
    expect([...d.keys()].sort((a, b) => a - b)).toEqual([13, 18]);
    expect(d.get(13)!.length).toBe(2);
    t = makeStep(t, 24, 6);
    t = makeStep(t, 18, 5);
    t = undoLast(t);
    expect(t.made.length).toBe(1);
    expect(own(t.pos, 0, 18)).toBe(1);
  });
});

describe('undoSteps', () => {
  it('rewinds any number of steps, down to the start of the turn', () => {
    let t = startTurn(initialPosition(), 0, [3, 3]); // doubles: four steps
    t = makeStep(t, 8, 3);
    t = makeStep(t, 8, 3);
    t = makeStep(t, 6, 3);
    expect(t.made.length).toBe(3);
    expect(undoSteps(t, 2).made.length).toBe(1);
    expect(undoSteps(t, 2).remaining).toEqual([3, 3, 3]);
    const start = undoSteps(t, 99);
    expect(start.made.length).toBe(0);
    expect(start.pos).toEqual(t.start);
    expect(undoSteps(t, 0).made.length).toBe(3);
    expect(undoSteps(start, 1).made.length).toBe(0); // nothing left to undo is harmless
  });

  it('can be resumed after an undo: the shortened turn replays to the same position', () => {
    let t = startTurn(initialPosition(), 0, [6, 5]);
    t = makeStep(t, 24, 6);
    t = makeStep(t, 18, 5);
    const u = undoSteps(t, 1);
    expect(resumeTurn(startTurn(initialPosition(), 0, [6, 5]), u.made).pos).toEqual(u.pos);
  });

  it('undoing a forced remainder plus the last choice lands where there was still a choice', () => {
    const s = pos({ 9: 1 }, { [25 - 2]: 2, 10: 13 });
    let t = startTurn(s, 0, [6, 1]);
    const rest = forcedRest(t)!;
    for (const m of rest) t = makeStep(t, m.from, m.die);
    expect(turnComplete(t)).toBe(true);
    expect(undoSteps(t, rest.length).made.length).toBe(0);
  });
});

describe('forced remainder', () => {
  it('detects a single way to finish, and none when there is a choice', () => {
    const forced = pos({ 9: 1 }, { [25 - 2]: 2, 10: 13 });
    expect(forcedRest(startTurn(forced, 0, [6, 1]))).toHaveLength(1);
    expect(forcedRest(startTurn(initialPosition(), 0, [6, 5]))).toBeNull();
  });
});

describe('cube and match', () => {
  it('handles doubling rights and the Crawford game', () => {
    let m = newMatch(3);
    const cube = { value: 1, owner: null };
    expect(canDouble(cube, 0, m)).toBe(true);
    expect(canDouble({ value: 2, owner: 1 }, 0, m)).toBe(false);
    m = afterGame(m, 0, 2); // 2-0 in a 3-point match: next game is Crawford
    expect(m.crawford).toBe(true);
    expect(canDouble(cube, 1, m)).toBe(false);
    m = afterGame(m, 1, 1); // post-Crawford
    expect(m.crawford).toBe(false);
    expect(canDouble(cube, 1, m)).toBe(true);
    expect(canDouble(cube, 0, m)).toBe(false); // 2 + 1 already wins: cube is dead for player 0
    m = afterGame(m, 0, 1);
    expect(matchWinner(m)).toBe(0);
  });
});

describe('game result', () => {
  it('detects single, gammon and backgammon', () => {
    expect(gameResult(pos({}, { 1: 1 }))?.kind).toBe('single');
    expect(gameResult(pos({}, { 10: 15 }, { off: [15, 0] }))?.kind).toBe('gammon');
    expect(gameResult(pos({}, { 20: 15 }, { off: [15, 0] }))?.kind).toBe('backgammon');
    expect(gameResult(initialPosition())).toBeNull();
  });
});

describe('resumeTurn', () => {
  it('rebuilds a partial turn from saved steps', () => {
    let t = startTurn(initialPosition(), 0, [3, 1]);
    const m = nextSteps(t)[0];
    t = makeStep(t, m.from, m.die);
    const r = resumeTurn(startTurn(initialPosition(), 0, [3, 1]), t.made);
    expect(r.pos).toEqual(t.pos);
    expect(r.remaining).toEqual(t.remaining);
    expect(r.made).toEqual(t.made);
  });
});

describe('match rules shown on the board', () => {
  const m = (over: Partial<MatchState>): MatchState => ({ ...newMatch(5), ...over });
  it('tags the Crawford and post-Crawford games', () => {
    expect(ruleTag(newMatch(0))).toBeNull();
    expect(ruleTag(m({}))).toBeNull();
    expect(ruleTag(m({ crawford: true, crawfordDone: true }))).toBe('Crawford');
    expect(ruleTag(m({ crawford: false, crawfordDone: true }))).toBe('Post-Crawford');
  });
  it('dims the cube when nobody can double', () => {
    const c = newCube();
    expect(cubeOff(c, m({}))).toBe(false);
    expect(cubeOff(c, m({ crawford: true, crawfordDone: true, score: [4, 2] }))).toBe(true); // the Crawford game
    expect(cubeOff(c, m({ score: [4, 4] }))).toBe(true); // dead: a 2 wins the match for either side
    expect(cubeOff(c, m({ score: [4, 0] }))).toBe(false); // the trailer can still double
    expect(cubeOff({ value: 64, owner: null }, newMatch(0))).toBe(true);
    expect(cubeOff({ value: 2, owner: 1 }, newMatch(0))).toBe(false); // the bot holds it and can redouble
  });
});
