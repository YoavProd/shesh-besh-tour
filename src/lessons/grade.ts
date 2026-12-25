import { positionKey } from '../engine/board';
import { cubeDecision, playRanked, rankPlays, type CubeDecision } from '../engine/gnubg';
import { parseIds, type IdState } from '../engine/ids';
import { legalPlays, uniquePlays } from '../engine/moves';
import { notate, sameNotation } from './notation';
import type { QuizItem } from './types';

/** An answer within this much equity of the engine's best counts as right. */
export const QUIZ_TOLERANCE = 0.02;
/** Analysis depth for grading: the same 2-ply the in-game hints use. */
export const QUIZ_PLIES = 2;

export interface Graded {
  right: boolean;
  /** Equity given up against the engine's best (0 for the best answer). */
  loss: number;
  /** The engine's best answer, as text. */
  best: string;
}

/** The question above a cube item: who has the cube decides how it reads. */
export function cubeQuestion(s: IdState): string {
  if (s.doubled) return s.cube.owner === null ? 'Your opponent doubles. Take or pass?' : `Your opponent redoubles to ${s.cube.value * 2}. Take or pass?`;
  const turn = 'It is your turn, before you roll.';
  return s.cube.owner === null ? `${turn} The cube is in the middle. Double or not?` : `${turn} You own the cube, on ${s.cube.value}. Redouble or not?`;
}

export type CubeAnswer = 'double' | 'no double' | 'take' | 'pass';

/** The position an item describes; throws if its XGID is unreadable or doesn't fit its kind. */
export function parseItem(item: QuizItem): IdState {
  const s = parseIds(item.xgid);
  if (!s) throw new Error(`unreadable XGID: ${item.xgid}`);
  if (item.kind === 'checker' && (!s.dice || s.doubled)) throw new Error('a checker item needs dice and no double on offer');
  return s;
}

export const verdict = (bestEq: number, eq: number, best: string): Graded => {
  const loss = Math.max(0, bestEq - eq);
  return { right: loss <= QUIZ_TOLERANCE, loss, best };
};

/** A cube answer against the doubler's analysis `d`. A double on offer ("D" in the XGID) asks take/pass, otherwise double/no double. */
export function cubeVerdict(d: CubeDecision, doubled: boolean, answer: string): Graded {
  // Equities for the player making the call.
  const options: [CubeAnswer, number][] = doubled
    ? [
        ['take', -d.dt],
        ['pass', -1],
      ]
    : [
        ['no double', d.nd],
        ['double', Math.min(d.dt, 1)],
      ];
  const mine = options.find(([a]) => a === answer);
  if (!mine) throw new Error(`"${answer}" is not an answer to this cube decision`);
  const top = options.reduce((a, b) => (b[1] > a[1] ? b : a));
  return verdict(top[1], mine[1], top[0]);
}

/** The cube answer the engine prefers, for authoring checks: 'too good' counts as playing on. */
export const bestCubeAnswer = (d: CubeDecision, doubled: boolean): CubeAnswer => (doubled ? (d.dt > 1 ? 'pass' : 'take') : d.proper === 'no double' || d.proper === 'too good' ? 'no double' : 'double');

/** Every legal play for a checker item, in standard notation. */
export const checkerAnswers = (item: QuizItem): string[] => {
  const s = parseItem(item);
  return uniquePlays(legalPlays(s.pos, s.onRoll, s.dice!)).map((p) => notate(p.moves));
};

/** Grade an answer with GNU Backgammon on this thread (tests, authoring); the app uses `gradeQuizLive`, which runs it in the worker. */
export function gradeQuiz(item: QuizItem, answer: string): Graded {
  const s = parseItem(item);
  if (item.kind === 'cube') return cubeVerdict(cubeDecision(s.pos, s.onRoll, s.cube.owner, QUIZ_PLIES), s.doubled, answer);
  const dice = s.dice!;
  const play = uniquePlays(legalPlays(s.pos, s.onRoll, dice)).find((p) => sameNotation(notate(p.moves), answer));
  if (!play) throw new Error(`"${answer}" is not a legal play here`);
  const ranked = rankPlays(s.pos, s.onRoll, dice, s.cube.owner, QUIZ_PLIES);
  const key = positionKey(play.result);
  const eq = ranked.find((r) => positionKey(r.play.result) === key)?.equity ?? playRanked(s.pos, s.onRoll, dice, s.cube.owner, play.result, QUIZ_PLIES).equity;
  return verdict(ranked[0].equity, eq, notate(ranked[0].play.moves));
}
