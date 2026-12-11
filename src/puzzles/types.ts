import type { QuizItem } from '../lessons/types';

export type PuzzleTheme = 'Opening' | 'Priming' | 'Blitz' | 'Holding' | 'Middle game' | 'Race' | 'Bear-off' | 'Cube';
export type Difficulty = 'easy' | 'medium' | 'hard';

/** One puzzle of the day: a lesson-style quiz item (graded the same way) with a theme tag and a difficulty. */
export interface Puzzle extends QuizItem {
  /** Where it came from, for authoring: "lesson:priming:2", "fixture:17", "reply:31-64". */
  id: string;
  theme: PuzzleTheme;
  difficulty: Difficulty;
  /** Equity between the best answer and the runner-up at 2-ply, when the pool was built. */
  gap: number;
}
