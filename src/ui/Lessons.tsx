import { LESSONS } from '../lessons';
import { progressOf, score } from '../lessons/progress';
import type { Lesson } from '../lessons/types';
import type { Profile } from '../economy';
import { IconBook, IconCheck } from './icons';

/** Where a lesson stands, in words: never locked, so every state has a way in. */
function status(l: Lesson, profile: Profile): string {
  const lp = progressOf(profile, l.id);
  switch (lp.step) {
    case 'concept':
      return Object.keys(lp.answers).length ? 'Pick up where you left off' : `${l.quiz.length} questions · about 5 min`;
    case 'example':
      return 'Worked example in progress';
    case 'quiz':
      return `Quiz: ${Object.keys(lp.answers).length} of ${l.quiz.length} answered`;
    default:
      return `Done · ${score(lp)} of ${l.quiz.length} right`;
  }
}

/** The Learn tab: free lessons that teach first and quiz after. Every lesson is open from the start. */
export function LessonList({ profile, openLesson }: { profile: Profile; openLesson: (id: string) => void }) {
  return (
    <>
      <p class="fine">Each lesson is a short card, a worked example you step through, then a few questions checked by GNU Backgammon. All free, all open.</p>
      {LESSONS.map((l) => {
        const done = progressOf(profile, l.id).step === 'done';
        return (
          <button class="tile" onClick={() => openLesson(l.id)}>
            <span class="tile-icon">{done ? <IconCheck size={24} /> : <IconBook size={24} />}</span>
            <span class="tile-main">
              <strong>{l.title}</strong>
              <small>{status(l, profile)}</small>
            </span>
            <span class="tile-side">{done ? 'Replay ›' : progressOf(profile, l.id).step === 'concept' ? 'Start ›' : 'Continue ›'}</span>
          </button>
        );
      })}
    </>
  );
}
