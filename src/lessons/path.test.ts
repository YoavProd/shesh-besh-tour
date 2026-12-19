import { describe, expect, it } from 'vitest';
import type { Profile } from '../economy';
import { ARCS, LESSONS } from './index';
import { arcDone, lessonAfter, nextLessonId, openArcId } from './path';

const prof = (lessons: Profile['lessons']) => ({ lessons }) as Profile;
const done = { step: 'done', answers: {} } as const;

describe('the lesson path', () => {
  it('starts a fresh player at the first lesson of arc 1', () => {
    expect(nextLessonId(prof({}))).toBe('opening-replies');
    expect(openArcId(prof({}))).toBe('first-moves');
  });

  it('recommends a lesson that is mid-quiz, and opens its arc', () => {
    const p = prof({ 'opening-replies': done, 'opening-replies-2': done, 'safe-plays': done, 'race-pip-count': { step: 'quiz', answers: { 0: 'right' } } });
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

  it('copes with a save from before lessons existed', () => {
    expect(nextLessonId({} as Profile)).toBe('opening-replies');
  });

  it('follows the whole path for the lesson after', () => {
    expect(lessonAfter('safe-plays')?.id).toBe('race-pip-count');
    expect(lessonAfter('cube-redouble')?.id).toBe('adv-connectivity');
    expect(lessonAfter('adv-timing')).toBeUndefined();
  });
});
