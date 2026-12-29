import { describe, expect, it } from 'vitest';
import type { Profile } from '../economy';
import { ARCS, LESSONS } from './index';
import type { Lesson } from './types';
import { arcAhead, arcDone, earlierWords, lessonAfter, listArc, nextLessonId, openArcId } from './path';

const prof = (lessons: Profile['lessons']) => ({ lessons }) as Profile;
const done = { step: 'done', answers: {} } as const;

describe('the lesson path', () => {
  it('has the 20 lessons in teaching order', () => {
    expect(ARCS.map((a) => [a.id, ...a.lessons.map((l) => l.id)])).toEqual([
      ['first-moves', 'first-roll', 'opening-replies', 'opening-replies-2', 'safe-plays'],
      ['counting', 'shots', 'race-pip-count'],
      ['game-plans', 'priming', 'holding', 'blitz', 'pick-a-plan'],
      ['coming-home', 'adv-bear-in', 'bear-off-safe'],
      ['cube', 'cube-doubling', 'cube-take-point', 'cube-redouble'],
      ['pro', 'adv-connectivity', 'adv-non-commitment', 'adv-robustness', 'adv-return-shots', 'adv-timing'],
    ]);
  });

  it('sends someone who finished the first 16 lessons to the new ones, in order', () => {
    const added = ['first-roll', 'shots', 'holding', 'pick-a-plan'];
    const p = Object.fromEntries(LESSONS.filter((l) => !added.includes(l.id)).map((l) => [l.id, done]));
    const seen: string[] = [];
    for (let next = nextLessonId(prof(p)); next; next = nextLessonId(prof(p))) (seen.push(next), (p[next] = done));
    expect(seen).toEqual(added);
  });

  it('starts a fresh player at the first lesson of arc 1', () => {
    expect(nextLessonId(prof({}))).toBe('first-roll');
    expect(openArcId(prof({}))).toBe('first-moves');
  });

  it('recommends a lesson that is mid-quiz, and opens its arc', () => {
    const p = prof({ 'first-roll': done, 'opening-replies': done, 'opening-replies-2': done, 'safe-plays': done, shots: done, 'race-pip-count': { step: 'quiz', answers: { 0: 'right' } } });
    expect(nextLessonId(p)).toBe('race-pip-count');
    expect(openArcId(p)).toBe('counting');
  });

  it('has no next lesson when every lesson is done, and opens the last arc', () => {
    const p = prof(Object.fromEntries(LESSONS.map((l) => [l.id, done])));
    expect(nextLessonId(p)).toBeUndefined();
    expect(openArcId(p)).toBe('pro');
    expect(ARCS.every((a) => arcDone(a, p) === a.lessons.length)).toBe(true);
  });

  it('counts done lessons per arc', () => {
    expect(arcDone(ARCS[0], prof({ 'safe-plays': done }))).toBe(1);
  });

  it('fades arcs after your next lesson, but never one you finished', () => {
    const p = prof(Object.fromEntries(ARCS[4].lessons.map((l) => [l.id, done])));
    expect(ARCS.map((a) => arcAhead(a, p))).toEqual([false, true, true, true, false, true]);
    expect(ARCS.some((a) => arcAhead(a, prof(Object.fromEntries(LESSONS.map((l) => [l.id, done])))))).toBe(false);
  });

  it('copes with a save from before lessons existed', () => {
    expect(nextLessonId({} as Profile)).toBe('first-roll');
  });

  it('follows the whole path for the lesson after', () => {
    expect(lessonAfter('safe-plays')?.id).toBe('shots');
    expect(lessonAfter('cube-redouble')?.id).toBe('adv-connectivity');
    expect(lessonAfter('adv-timing')).toBeUndefined();
  });
});

describe('the arc the list opens on', () => {
  const done = { step: 'done', answers: {} } as const;
  it('keeps the arc you picked while your next lesson is unchanged', () => {
    expect(listArc({ arc: 'cube', next: 'first-roll' }, prof({}))).toBe('cube');
  });
  it('moves to the next lesson\'s arc once progress moves on', () => {
    const p = prof({ 'first-roll': done, 'opening-replies': done, 'opening-replies-2': done, 'safe-plays': done });
    expect(listArc({ arc: 'first-moves', next: 'safe-plays' }, p)).toBe('counting');
  });
  it('starts a different (fresh) profile at its own next arc', () => {
    expect(listArc({ arc: 'cube', next: 'cube-doubling' }, prof({}))).toBe('first-moves');
  });
  it('falls back to the next lesson\'s arc when nothing was picked', () => {
    expect(listArc(null, prof({}))).toBe('first-moves');
  });
});

describe('words from lessons you have not done', () => {
  const lesson = (id: string, text: string, teaches: string[]): Lesson => ({ id, title: id, themes: [], teaches, takeaway: '', concept: { text, xgid: '' }, example: { xgid: '', steps: [] }, quiz: [] });
  const a = lesson('a', 'A _blot_ is alone.', ['blot']);
  const b = lesson('b', 'An _anchor_ is no blot.', ['anchor']);
  const c = lesson('c', 'An anchor beats a blot in a _race_.', ['race']);
  const path = [a, b, c];

  it('names the words and the earliest lesson that teaches one', () => {
    expect(earlierWords(c, prof({}), path)).toEqual({ words: ['blot', 'anchor'], first: a });
  });
  it('leaves out words from finished lessons', () => {
    expect(earlierWords(c, prof({ a: done }), path)).toEqual({ words: ['anchor'], first: b });
  });
  it('says nothing once every earlier lesson is done, or on the first lesson', () => {
    expect(earlierWords(c, prof({ a: done, b: done }), path)).toEqual({ words: [], first: undefined });
    expect(earlierWords(a, prof({}), path)).toEqual({ words: [], first: undefined });
    expect(earlierWords(LESSONS[0], prof({})).words).toEqual([]);
  });
});
