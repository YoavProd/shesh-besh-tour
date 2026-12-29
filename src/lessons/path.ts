import type { Profile } from '../economy';
import { ARCS, LESSONS, type Arc } from './index';
import { progressOf } from './progress';
import { copyOf, termByKey, termsIn } from './terms';
import type { Lesson } from './types';

const isDone = (p: Pick<Profile, 'lessons'>, id: string) => progressOf(p, id).step === 'done';

/** The recommended next lesson: the first in path order not yet done. None once the whole path is done. */
export const nextLessonId = (p: Pick<Profile, 'lessons'>): string | undefined => LESSONS.find((l) => !isDone(p, l.id))?.id;

/** The arc card open by default: the one holding the next lesson, or the last arc when everything is done. */
export function openArcId(p: Pick<Profile, 'lessons'>): string {
  const next = nextLessonId(p);
  return (ARCS.find((a) => a.lessons.some((l) => l.id === next)) ?? ARCS[ARCS.length - 1]).id;
}

/** How many of an arc's lessons are done. */
/** An arc after your next lesson's arc that still has lessons left: the list fades it. */
export const arcAhead = (arc: Arc, profile: Profile): boolean => {
  const next = nextLessonId(profile);
  const at = ARCS.findIndex((a) => a.lessons.some((l) => l.id === next));
  return at >= 0 && ARCS.indexOf(arc) > at && arcDone(arc, profile) < arc.lessons.length;
};

export const arcDone = (arc: Arc, p: Pick<Profile, 'lessons'>): number => arc.lessons.filter((l) => isDone(p, l.id)).length;

/** The lesson after this one along the whole path, crossing arcs. */
export function lessonAfter(id: string): Lesson | undefined {
  const i = LESSONS.findIndex((l) => l.id === id);
  return i < 0 ? undefined : LESSONS[i + 1];
}

/** An arc the player opened, and what their next lesson was then. */
export interface PickedArc {
  arc: string;
  next: string | undefined;
}

/**
 * The arc card the list opens on. A picked arc holds only while the next lesson is unchanged: once progress moves on, or a
 * different profile is loaded, the list follows the ringed lesson again.
 */
export const listArc = (picked: PickedArc | null, p: Pick<Profile, 'lessons'>): string =>
  picked && picked.next === nextLessonId(p) ? picked.arc : openArcId(p);

/** The glossary words a lesson uses that earlier lessons teach and this player has not finished, and the earliest of those lessons. */
export function earlierWords(lesson: Lesson, p: Pick<Profile, 'lessons'>, path: Lesson[] = LESSONS): { words: string[]; first?: Lesson } {
  const used = new Set(termsIn(copyOf(lesson).join('\n')));
  const missing = path.slice(0, path.indexOf(lesson)).filter((l) => !isDone(p, l.id) && l.teaches.some((k) => used.has(k)));
  return { words: missing.flatMap((l) => l.teaches.filter((k) => used.has(k)).map((k) => termByKey(k)!.forms[0])), first: missing[0] };
}
