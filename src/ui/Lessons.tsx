import { useState } from 'preact/hooks';
import { lessonsIn, trackOf } from '../lessons';
import { progressOf, score } from '../lessons/progress';
import type { Lesson, LessonTrack } from '../lessons/types';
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

// Remembered while the app is open, so coming back from a lesson lands on the same list.
let lastTrack: LessonTrack | null = null;

const INTRO: Record<LessonTrack, string> = {
  basic: 'Each lesson is a short card, a worked example you step through, then a few questions checked by GNU Backgammon. All free, all open.',
  advanced: 'Checker-play principles from Bill Robertie\'s Modern Backgammon (efficiency, connectivity, non-commitment, robustness), then ideas from Robin Clay\'s Backgammon Winning Strategies. The explanations and positions are our own, checked by GNU Backgammon.',
};

/** The Learn tab: free lessons that teach first and quiz after, in a Basics and an Advanced list. Every lesson is open from the start. */
export function LessonList({ profile, openLesson }: { profile: Profile; openLesson: (id: string) => void }) {
  const [track, setTrack] = useState<LessonTrack>(lastTrack ?? 'basic');
  const pick = (t: LessonTrack) => setTrack((lastTrack = t));
  return (
    <>
      <div class="segmented" role="tablist" aria-label="Lesson level">
        {(['basic', 'advanced'] as const).map((t) => (
          <button role="tab" aria-selected={track === t} class={track === t ? 'on' : ''} onClick={() => pick(t)}>
            {t === 'basic' ? 'Basics' : 'Advanced'}
          </button>
        ))}
      </div>
      <p class="fine">{INTRO[track]}</p>
      {lessonsIn(track).map((l) => {
        const done = progressOf(profile, l.id).step === 'done';
        return (
          <button class="tile" onClick={() => {
            lastTrack = trackOf(l);
            openLesson(l.id);
          }}>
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
