export interface QuizItem {
  kind: 'checker' | 'cube';
  /** Position as an XGID string; includes the dice for checker items. A take/pass item is a position with a double on offer ("D"). */
  xgid: string;
  /** Authored best answer: move notation (e.g. "13/7* 8/7"), or 'double' | 'no double' | 'take' | 'pass'. */
  best: string;
  /** Authored explanation, plain English, one or two sentences, with at least one number. */
  why: string;
}

export interface Lesson {
  /** Stable, never reused: progress is saved under it. */
  id: string;
  title: string;
  /** Glossary words (terms.ts) this lesson explains; later lessons may then use them. */
  teaches?: string[];
  /** The one line to remember, shown when the lesson is done. */
  takeaway?: string;
  /** For a later "Learn this" link from the review, e.g. ['cube', 'take-point']. */
  themes: string[];
  concept: { text: string; xgid: string; highlight?: number[] };
  example: { xgid: string; steps: { caption: string; move?: string; highlight?: number[] }[] };
  /** 3 to 5 positions, graded by the engine. */
  quiz: QuizItem[];
}

export type LessonStep = 'concept' | 'example' | 'quiz' | 'done';

/** Saved per lesson in `Profile.lessons`. `step` is the furthest stage reached. */
export interface LessonProgress {
  step: LessonStep;
  /** Furthest example step seen (0-based). */
  exampleAt?: number;
  /** Quiz item index -> result. */
  answers: Record<number, 'right' | 'wrong'>;
}
