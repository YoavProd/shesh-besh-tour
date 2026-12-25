/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyStep, canStep } from '../engine/board';
import { cubeDecision, loadNets, rankPlays } from '../engine/gnubg';
import { parseIds } from '../engine/ids';
import { ARCS, arcOf, LESSONS } from './index';
import { bestCubeAnswer, checkerAnswers, cubeQuestion, parseItem, QUIZ_PLIES } from './grade';
import { notate, parseStep, sameNotation } from './notation';
import { copyOf, TERMS, termsIn } from './terms';
import type { QuizItem } from './types';

beforeAll(() => {
  const b = readFileSync('src/engine/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
});

const words = (t: string) => t.trim().split(/\s+/).length;
const sentences = (t: string) => t.split(/[.!?]["')]?\s+/).filter(Boolean).length;
const allItems = LESSONS.flatMap((l) => l.quiz.map((q, i) => ({ l, q, i })));

describe('lesson content', () => {
  it('has unique, stable-looking ids', () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('orders the path in six arcs', () => {
    expect(ARCS.map((a) => [a.id, a.lessons.map((l) => l.id)])).toEqual([
      ['first-moves', ['opening-replies', 'opening-replies-2', 'safe-plays']],
      ['counting', ['race-pip-count']],
      ['game-plans', ['priming', 'blitz']],
      ['coming-home', ['adv-bear-in', 'bear-off-safe']],
      ['cube', ['cube-doubling', 'cube-take-point', 'cube-redouble']],
      ['pro', ['adv-connectivity', 'adv-non-commitment', 'adv-robustness', 'adv-return-shots', 'adv-timing']],
    ]);
    expect(LESSONS).toHaveLength(16);
  });

  for (const l of LESSONS) {
    describe(l.id, () => {
      it('has 3 to 5 quiz items', () => {
        expect(l.quiz.length).toBeGreaterThanOrEqual(3);
        expect(l.quiz.length).toBeLessThanOrEqual(5);
        expect(l.themes.length).toBeGreaterThan(0);
      });

      it('parses every position and highlights real points', () => {
        for (const x of [l.concept.xgid, l.example.xgid]) expect(parseIds(x), x).not.toBeNull();
        const marks = [...(l.concept.highlight ?? []), ...l.example.steps.flatMap((s) => s.highlight ?? [])];
        for (const m of marks) expect(m >= 1 && m <= 24).toBe(true);
        expect(l.example.steps.length).toBeGreaterThanOrEqual(3);
      });

      it('has a worked example whose moves are legal in sequence', () => {
        const s = parseIds(l.example.xgid)!;
        let pos = s.pos;
        for (const st of l.example.steps) {
          if (!st.move) continue;
          const step = parseStep(st.move);
          expect(step, st.move).not.toBeNull();
          const die = step!.from - step!.to;
          expect(canStep(pos, s.onRoll, step!.from, die), st.move).toBe(true);
          pos = applyStep(pos, s.onRoll, step!.from, die).pos;
        }
      });

      it('gives a number in each "why"', () => {
        for (const q of l.quiz) {
          expect(q.why).toMatch(/\d/);
        }
      });
    });
  }
});

describe('plain words', () => {
  it('teaches every glossary word, each in one lesson', () => {
    expect(LESSONS.flatMap((l) => l.teaches).sort()).toEqual(TERMS.map((t) => t.key).sort());
  });

  LESSONS.forEach((l, at) => {
    const arc = arcOf(l).id;
    const copy = copyOf(l).join('\n');

    it(`${l.id}: only uses words taught by now, and explains the ones it teaches`, () => {
      const known = new Set(LESSONS.slice(0, at + 1).flatMap((x) => x.teaches));
      expect(termsIn(copy).filter((k) => !known.has(k))).toEqual([]);
      const text = [l.concept.text, ...l.example.steps.map((s) => s.caption), ...l.quiz.map((q) => q.why)].join('\n');
      const marked = [...text.matchAll(/_([^_]+)_/g)].flatMap((m) => termsIn(m[1]));
      for (const k of l.teaches) {
        expect(TERMS.some((t) => t.key === k), k).toBe(true);
        expect(marked, `marks the first use of ${k}`).toContain(k);
      }
    });

    it(`${l.id}: has no engine scores`, () => {
      expect(copy).not.toMatch(/[+−-]\d+\.\d/);
      expect(copy).not.toMatch(/\b(ply|equity|engine rates|scores?)\b/i);
      if (arc !== 'cube') expect(copy).not.toMatch(/%/);
    });

    it(`${l.id}: is short, and ends on a takeaway`, () => {
      expect(words(l.concept.text)).toBeLessThanOrEqual(arc === 'pro' ? 90 : 60);
      for (const q of l.quiz) expect(sentences(q.why), q.why).toBeLessThanOrEqual(['coming-home', 'pro'].includes(arc) ? 4 : 3);
      expect(l.takeaway).toBeTruthy();
      expect(words(l.takeaway)).toBeLessThanOrEqual(15);
    });
  });
});

describe('quiz positions agree with the engine', () => {
  const checker = allItems.filter((x) => x.q.kind === 'checker');
  const cube = allItems.filter((x) => x.q.kind === 'cube');

  it.each(checker.map((x) => [`${x.l.id} #${x.i + 1}`, x.q] as [string, QuizItem]))(`%s: the engine plays the authored best at 0-ply and ${QUIZ_PLIES}-ply`, (_n, q) => {
    const s = parseItem(q);
    expect(checkerAnswers(q).length).toBeGreaterThanOrEqual(2);
    for (const plies of [0, QUIZ_PLIES] as const) {
      const top = rankPlays(s.pos, s.onRoll, s.dice!, s.cube.owner, plies)[0];
      expect(sameNotation(notate(top.play.moves), q.best), `${plies}-ply picked ${notate(top.play.moves)}`).toBe(true);
    }
    expect(checkerAnswers(q).some((a) => sameNotation(a, q.best))).toBe(true);
  }, 60_000);

  it.each(cube.map((x) => [`${x.l.id} #${x.i + 1}`, x.q] as [string, QuizItem]))('%s: the engine gives the authored cube answer', (_n, q) => {
    const s = parseItem(q);
    expect(['double', 'no double', 'take', 'pass']).toContain(q.best);
    expect(['take', 'pass'].includes(q.best)).toBe(s.doubled);
    for (const plies of [0, QUIZ_PLIES] as const) expect(bestCubeAnswer(cubeDecision(s.pos, s.onRoll, s.cube.owner, plies), s.doubled), `${plies}-ply`).toBe(q.best);
  }, 60_000);

  it('the cube lesson has a clear pass and a clear take', () => {
    const cubeQuiz = LESSONS.find((l) => l.id === 'cube-take-point')!.quiz;
    expect(cubeQuiz).toHaveLength(4);
    expect(cubeQuiz.map((q) => q.best).sort()).toEqual(['double', 'no double', 'pass', 'take']);
  });
});

describe('the question above a cube item', () => {
  const ask = (id: string, i: number) => cubeQuestion(parseIds(LESSONS.find((l) => l.id === id)!.quiz[i].xgid)!);
  it('says who has the cube', () => {
    expect(ask('cube-doubling', 0)).toBe('It is your turn, before you roll. The cube is in the middle. Double or not?');
    expect(ask('cube-redouble', 0)).toBe('It is your turn, before you roll. You own the cube, on 2. Redouble or not?');
    expect(ask('cube-take-point', 0)).toBe('Your opponent doubles. Take or pass?');
    expect(ask('cube-redouble', 2)).toBe('Your opponent redoubles to 4. Take or pass?');
  });
});
