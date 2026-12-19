/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { applyStep, canStep } from '../engine/board';
import { cubeDecision, loadNets, rankPlays } from '../engine/gnubg';
import { parseIds } from '../engine/ids';
import { ARCS, arcOf, LESSONS } from './index';
import { bestCubeAnswer, checkerAnswers, parseItem, QUIZ_PLIES } from './grade';
import { notate, parseStep, sameNotation } from './notation';
import type { QuizItem } from './types';

beforeAll(() => {
  const b = readFileSync('src/engine/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
});

const words = (t: string) => t.trim().split(/\s+/).length;
const sentences = (t: string) => t.split(/[.!?]["')]?\s+/).filter(Boolean).length;
/** Arc 6, and Bearing in (written for the old Advanced list), may run longer until stage (b) sets per-arc limits. */
const longForm = (id: string) => id === 'adv-bear-in' || arcOf(LESSONS.find((l) => l.id === id)!).id === 'pro';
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
      it('has 3 to 5 quiz items and a short concept card', () => {
        expect(l.quiz.length).toBeGreaterThanOrEqual(3);
        expect(l.quiz.length).toBeLessThanOrEqual(5);
        expect(words(l.concept.text)).toBeLessThanOrEqual(longForm(l.id) ? 90 : 45);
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

      it('writes each "why" in one or two plain sentences with a number', () => {
        for (const q of l.quiz) {
          expect(q.why).toMatch(/\d/);
          expect(sentences(q.why), q.why).toBeLessThanOrEqual(longForm(l.id) ? 4 : 2);
        }
      });
    });
  }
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
