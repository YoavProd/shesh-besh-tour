import { afterEach, describe, expect, it } from 'vitest';
import { loadProfile, newProfile, saveProfile } from '../economy';
import { canOpen, emptyProgress, progressOf, recordAnswer, seeExample, setProgress, startExample, startQuiz, nextQuestion, score } from './progress';

const STEPS = 4; // example steps
const QUIZ = 3;

describe('lesson step machine', () => {
  it('goes concept → example → quiz → done, in order', () => {
    let lp = emptyProgress();
    expect(lp.step).toBe('concept');
    lp = startExample(lp);
    expect(lp.step).toBe('example');
    expect(lp.exampleAt).toBe(0);
    for (let i = 1; i < STEPS; i++) lp = seeExample(lp, i, STEPS);
    expect(lp.exampleAt).toBe(STEPS - 1);
    lp = startQuiz(lp, STEPS);
    expect(lp.step).toBe('quiz');
    lp = recordAnswer(lp, 0, 'right', QUIZ);
    lp = recordAnswer(lp, 1, 'wrong', QUIZ);
    expect(lp.step).toBe('quiz');
    lp = recordAnswer(lp, 2, 'right', QUIZ);
    expect(lp.step).toBe('done');
    expect(score(lp)).toBe(2);
  });

  it('refuses to skip a stage', () => {
    const fresh = emptyProgress();
    expect(() => startQuiz(fresh, STEPS)).toThrow();
    expect(() => seeExample(fresh, 1, STEPS)).toThrow();
    expect(() => recordAnswer(fresh, 0, 'right', QUIZ)).toThrow();
    const midExample = seeExample(startExample(fresh), 1, STEPS);
    expect(() => startQuiz(midExample, STEPS)).toThrow(); // example not finished
    expect(() => recordAnswer(midExample, 0, 'right', QUIZ)).toThrow();
  });

  it('only opens a stage once it has been reached; nothing else gates it', () => {
    const fresh = emptyProgress();
    expect([canOpen(fresh, 'concept'), canOpen(fresh, 'example'), canOpen(fresh, 'quiz')]).toEqual([true, false, false]);
    const ex = startExample(fresh);
    expect([canOpen(ex, 'example'), canOpen(ex, 'quiz')]).toEqual([true, false]);
  });

  it('keeps the first answer to a question and resumes at the first unanswered one', () => {
    let lp = seeExample(startExample(emptyProgress()), STEPS - 1, STEPS);
    lp = startQuiz(lp, STEPS);
    lp = recordAnswer(lp, 0, 'wrong', QUIZ);
    lp = recordAnswer(lp, 0, 'right', QUIZ);
    expect(lp.answers[0]).toBe('wrong');
    expect(nextQuestion(lp, QUIZ)).toBe(1);
  });

  it('is re-entrant: moving forward again never loses progress', () => {
    let lp = seeExample(startExample(emptyProgress()), STEPS - 1, STEPS);
    lp = startQuiz(lp, STEPS);
    expect(startExample(lp)).toEqual(lp);
    expect(startQuiz(lp, STEPS)).toEqual(lp);
  });

  it('survives a JSON round trip mid-quiz (tab killed)', () => {
    let lp = seeExample(startExample(emptyProgress()), STEPS - 1, STEPS);
    lp = recordAnswer(startQuiz(lp, STEPS), 0, 'wrong', QUIZ);
    const back = JSON.parse(JSON.stringify(setProgress(newProfile(), 'cube-take-point', lp)));
    const restored = progressOf(back, 'cube-take-point');
    expect(restored).toEqual(lp);
    expect(restored.step).toBe('quiz');
    expect(nextQuestion(restored, QUIZ)).toBe(1);
  });
});

describe('profile with lessons', () => {
  const store: Record<string, string> = {};
  const g = globalThis as { localStorage?: unknown };
  const before = g.localStorage;
  afterEach(() => {
    g.localStorage = before;
  });
  const fake = () =>
    (g.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v), removeItem: (k: string) => void delete store[k] });

  it('defaults to no lessons', () => {
    expect(newProfile().lessons).toEqual({});
  });

  it('loads an old save that has no lessons field', () => {
    fake();
    const { lessons: _drop, ...old } = newProfile();
    store['sbt.profile.v1'] = JSON.stringify({ ...old, coins: 123 });
    const p = loadProfile();
    expect(p.coins).toBe(123);
    expect(p.lessons).toEqual({});
  });

  it('saves and reloads lesson progress', () => {
    fake();
    const lp = startExample(emptyProgress());
    saveProfile(setProgress(newProfile(), 'opening-replies', lp));
    expect(progressOf(loadProfile(), 'opening-replies')).toEqual(lp);
  });
});
