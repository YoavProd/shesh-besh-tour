import { useState } from 'preact/hooks';
import { ARCS, LESSONS, type Arc } from '../lessons';
import { arcDone, listArc, nextLessonId, type PickedArc } from '../lessons/path';
import { progressOf, score } from '../lessons/progress';
import type { Lesson } from '../lessons/types';
import type { Profile } from '../economy';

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

// Remembered while the app is open, so coming back from a lesson lands on the same arc (until progress moves on).
let lastArc: PickedArc | null = null;

/** Where lesson k of n sits on an arc card's curve: a quadratic from (14,34) over (124,-6) to (234,34). */
function dotAt(k: number, n: number): [number, number] {
  const t = n === 1 ? 0.5 : k / (n - 1);
  const u = 1 - t;
  return [u * u * 14 + 2 * u * t * 124 + t * t * 234, u * u * 34 + 2 * u * t * -6 + t * t * 34];
}

/** An arc's lessons as dots on a curve: gold up to the last finished one, the next lesson ringed. */
function ArcCurve({ arc, profile, next }: { arc: Arc; profile: Profile; next?: string }) {
  const n = arc.lessons.length;
  const done = arc.lessons.map((l) => progressOf(profile, l.id).step === 'done');
  const last = done.lastIndexOf(true);
  const t = n === 1 ? 0.5 : last / (n - 1);
  // The gold overlay is the same curve, cut at the last finished dot (a quadratic split at t keeps its shape).
  const [ex, ey] = last >= 0 ? dotAt(last, n) : [14, 34];
  const cx = 14 + t * (124 - 14);
  const cy = 34 + t * (-6 - 34);
  return (
    <svg class="ls-curve" viewBox="0 0 248 40" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <path class="ls-curve-way" d="M14 34 Q124 -6 234 34" />
      {last > 0 && <path class="ls-curve-done" d={`M14 34 Q${cx} ${cy} ${ex} ${ey}`} />}
      {arc.lessons.map((l, k) => {
        const [x, y] = dotAt(k, n);
        return <circle class={done[k] ? 'is-done' : l.id === next ? 'is-next' : ''} cx={x} cy={y} r={l.id === next ? 8 : 6} />;
      })}
    </svg>
  );
}

/** The Learn tab: one path of six arcs, as cards. The arc you're in is open; every lesson is open from the start. */
export function LessonList({ profile, openLesson }: { profile: Profile; openLesson: (id: string) => void }) {
  const next = nextLessonId(profile);
  const [open, setOpen] = useState<string>(listArc(lastArc, profile));
  const pick = (id: string) => ((lastArc = { arc: id, next }), setOpen(id));
  const nextArc = ARCS.findIndex((a) => a.lessons.some((l) => l.id === next));
  const doneCount = LESSONS.filter((l) => progressOf(profile, l.id).step === 'done').length;
  return (
    <>
      <div class="ls-course" style={`--p:${doneCount / LESSONS.length}`}>
        <p>
          <strong>
            {doneCount} of {LESSONS.length}
          </strong>{' '}
          lessons done
        </p>
        <span class="ls-course-bar" aria-hidden="true">
          <i />
        </span>
      </div>
      <p class="fine">Six arcs, from your first moves to thinking like a pro. Every lesson is open; the ringed one is next.</p>
      {ARCS.map((arc, i) => {
        const isOpen = arc.id === open;
        const d = arcDone(arc, profile);
        const complete = d === arc.lessons.length;
        const ahead = nextArc >= 0 && i > nextArc;
        return (
          <section class={`ls-arc${isOpen ? ' is-open' : ''}${complete ? ' is-complete' : ''}${ahead ? ' is-ahead' : ''}`}>
            <button class="ls-arc-head" aria-expanded={isOpen} onClick={() => pick(arc.id)}>
              <span class="ls-arc-top">
                <span class="ls-arc-name">
                  <small>Arc {i + 1}</small>
                  <strong>{arc.title}</strong>
                </span>
                <span class="ls-arc-count">
                  {d} of {arc.lessons.length}
                </span>
              </span>
              <ArcCurve arc={arc} profile={profile} next={next} />
            </button>
            {isOpen && (
              <div class="ls-arc-body">
                {arc.lessons.map((l) => {
                  const lp = progressOf(profile, l.id);
                  const done = lp.step === 'done';
                  const isNext = l.id === next;
                  return (
                    <button
                      class={`ls-row${done ? ' is-done' : ''}${isNext ? ' is-next' : ''}`}
                      onClick={() => {
                        lastArc = { arc: arc.id, next };
                        openLesson(l.id);
                      }}
                    >
                      <span class="ls-dot" aria-hidden="true" />
                      <span class="ls-row-main">
                        <strong>{l.title}</strong>
                        <small>{status(l, profile)}</small>
                      </span>
                      {isNext ? <span class="ls-start">{lp.step === 'concept' && !Object.keys(lp.answers).length ? 'Start' : 'Continue'}</span> : <span class="ls-side">{done ? 'Replay ›' : lp.step === 'concept' ? 'Start ›' : 'Continue ›'}</span>}
                    </button>
                  );
                })}
                {arc.credit && <p class="fine ls-credit">{arc.credit}</p>}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
