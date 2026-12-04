/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadNets } from '../engine/gnubg';
import { legalPlays, uniquePlays } from '../engine/moves';
import { QUIZ_TOLERANCE, gradeQuiz, parseItem } from './grade';
import { notate } from './notation';
import type { QuizItem } from './types';

beforeAll(() => {
  const b = readFileSync('src/engine/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
});

const answers = (item: QuizItem) => {
  const s = parseItem(item);
  return uniquePlays(legalPlays(s.pos, s.onRoll, s.dice!)).map((p) => notate(p.moves));
};

// Opponent opened 4-5 (24/20 13/8): you roll 3-1 and can point on their blot.
const point: QuizItem = { kind: 'checker', xgid: 'XGID=-a---aE-C---dE---d-e----B-:0:0:1:13:0:0:0:0:10', best: '6/5* 8/5', why: 'x 1' };
// Opponent opened 6-2 (24/18 13/11): you roll 2-1; two plays are within a hair of each other.
const close: QuizItem = { kind: 'checker', xgid: 'XGID=-a----EaC---dEa--c-e----B-:0:0:1:12:0:0:0:0:10', best: '8/7* 13/11', why: 'x 1' };
// Same opening, 3-1: the best play is clearly ahead of the runner-up.
const clear: QuizItem = { kind: 'checker', xgid: 'XGID=-a----EaC---dEa--c-e----B-:0:0:1:13:0:0:0:0:10', best: '6/5 8/5', why: 'x 1' };

describe('gradeQuiz: checker plays', () => {
  it('the best answer is right with loss 0', () => {
    const g = gradeQuiz(point, point.best);
    expect(g.right).toBe(true);
    expect(g.loss).toBe(0);
  });

  it('a clear blunder is wrong', () => {
    const all = answers(point).filter((a) => a !== point.best);
    expect(all.length).toBeGreaterThan(3);
    const worst = all.map((a) => ({ a, g: gradeQuiz(point, a) })).sort((x, y) => y.g.loss - x.g.loss)[0];
    expect(worst.g.right).toBe(false);
    expect(worst.g.loss).toBeGreaterThan(QUIZ_TOLERANCE);
  }, 60_000);

  it('an answer just inside the tolerance is right; just outside is wrong', () => {
    const graded = answers(close).map((a) => ({ a, g: gradeQuiz(close, a) }));
    const inside = graded.filter((x) => x.g.loss > 0 && x.g.loss <= QUIZ_TOLERANCE);
    expect(inside.length).toBeGreaterThan(0);
    for (const x of inside) expect(x.g.right).toBe(true);
    const outside = graded.filter((x) => x.g.loss > QUIZ_TOLERANCE);
    expect(outside.length).toBeGreaterThan(0);
    for (const x of outside) expect(x.g.right).toBe(false);
  }, 120_000);

  it('reports the engine best play', () => {
    expect(gradeQuiz(clear, answers(clear).find((a) => a !== clear.best)!).best).toBe(clear.best);
  }, 60_000);

  it('rejects an answer that is not a legal play', () => {
    expect(() => gradeQuiz(point, '24/1')).toThrow();
  });

  it('accepts the same play written in another order', () => {
    expect(gradeQuiz(point, '8/5 6/5*').right).toBe(true);
  });
});

describe('gradeQuiz: cube decisions', () => {
  const noDouble: QuizItem = { kind: 'cube', xgid: 'XGID=-ABABABBCA------cabbababa-:0:0:1:00:0:0:0:0:10', best: 'no double', why: 'x 1' };
  const pass: QuizItem = { kind: 'cube', xgid: 'XGID=-ABABABBCA----acaabaaabaa-:0:0:-1:D:0:0:0:0:10', best: 'pass', why: 'x 1' };

  it('grades double / no double', () => {
    expect(gradeQuiz(noDouble, 'no double')).toMatchObject({ right: true, loss: 0, best: 'no double' });
    const g = gradeQuiz(noDouble, 'double');
    expect(g.right).toBe(false);
    expect(g.loss).toBeGreaterThan(QUIZ_TOLERANCE);
  }, 60_000);

  it('grades take / pass', () => {
    expect(gradeQuiz(pass, 'pass')).toMatchObject({ right: true, loss: 0, best: 'pass' });
    expect(gradeQuiz(pass, 'take').right).toBe(false);
  }, 60_000);

  it('rejects the wrong kind of answer for the position', () => {
    expect(() => gradeQuiz(pass, 'double')).toThrow();
    expect(() => gradeQuiz(noDouble, 'take')).toThrow();
  });
});
