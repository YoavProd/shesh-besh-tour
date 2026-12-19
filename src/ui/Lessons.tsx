import { useState } from 'preact/hooks';
import { lessonsIn, trackOf } from '../lessons';
import { progressOf, score } from '../lessons/progress';
import type { Lesson, LessonTrack } from '../lessons/types';
import type { Profile } from '../economy';
import { IconCheck } from './icons';

/** Where a lesson stands, in words: never locked, so every state has a way in. */
function status(l: Lesson, profile: Profile): string {
  const lp = progressOf(profile, l.id);
  switch (lp.step) {
    case 'concept':
      return Object.keys(lp.answers).length ? 'Pick up where you left off' : `${l.quiz.length}\u00a0questions · about\u00a05\u00a0min` // no-break spaces: it wraps only at the dot, never "about 5 / min";
    case 'example':
      return 'Worked example in progress';
    case 'quiz':
      return `Quiz: ${Object.keys(lp.answers).length} of ${l.quiz.length} answered`;
    default:
      return `Done · ${score(lp)} of ${l.quiz.length} right`;
  }
}

/** How far through a lesson, 0 to 1 for the track on its tile: concept 20%, worked example 30%, quiz 50%. */
function fraction(l: Lesson, profile: Profile): number {
  const lp = progressOf(profile, l.id);
  if (lp.step === 'done') return 1;
  if (lp.step === 'concept') return 0;
  if (lp.step === 'example') return 0.2 + 0.3 * (((lp.exampleAt ?? 0) + 1) / l.example.steps.length);
  return 0.5 + 0.5 * (Object.keys(lp.answers).length / l.quiz.length);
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
      {(() => {
        const list = lessonsIn(track);
        const isDone = (l: Lesson) => progressOf(profile, l.id).step === 'done';
        const doneCount = list.filter(isDone).length;
        const nextId = list.find((l) => !isDone(l))?.id;
        return (
          <>
            <div class="ls-course" style={`--p:${list.length ? doneCount / list.length : 0}`}>
              <p>
                <strong>
                  {doneCount} of {list.length}
                </strong>{' '}
                lessons done
              </p>
              <span class="ls-course-bar" aria-hidden="true">
                <i />
              </span>
            </div>
            {list.map((l, i) => {
              const done = isDone(l);
              return (
                <button
                  class={`tile ls-node${done ? ' is-done' : ''}${l.id === nextId ? ' is-next' : ''}`}
                  style={`--f:${fraction(l, profile)}`}
                  onClick={() => {
                    lastTrack = trackOf(l);
                    openLesson(l.id);
                  }}
                >
                  <span class="tile-icon">{done ? <IconCheck size={24} /> : <span class="ls-num" aria-hidden="true">{i + 1}</span>}</span>
                  <span class="tile-main">
                    <strong>{l.title}</strong>
                    <small>{status(l, profile)}</small>
                    <span class="ls-track" aria-hidden="true">
                      <i />
                    </span>
                  </span>
                  <span class="tile-side">{done ? 'Replay ›' : progressOf(profile, l.id).step === 'concept' ? 'Start ›' : 'Continue ›'}</span>
                </button>
              );
            })}
          </>
        );
      })()}
    </>
  );
}
