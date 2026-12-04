import type { Profile } from '../economy';
import type { LessonProgress, LessonStep } from './types';

const ORDER: LessonStep[] = ['concept', 'example', 'quiz', 'done'];
const rank = (s: LessonStep) => ORDER.indexOf(s);

export const emptyProgress = (): LessonProgress => ({ step: 'concept', answers: {} });

export const progressOf = (p: Pick<Profile, 'lessons'>, id: string): LessonProgress => p.lessons?.[id] ?? emptyProgress();

export const setProgress = (p: Profile, id: string, lp: LessonProgress): Profile => ({ ...p, lessons: { ...p.lessons, [id]: lp } });

/** A stage can be opened once it has been reached. Nothing else (coins, level, other lessons) gates it. */
export const canOpen = (lp: LessonProgress, stage: 'concept' | 'example' | 'quiz') => rank(lp.step) >= rank(stage);

/** Concept card read: open the worked example. Safe to call again later. */
export function startExample(lp: LessonProgress): LessonProgress {
  return lp.step === 'concept' ? { ...lp, step: 'example', exampleAt: 0 } : lp;
}

/** Reached example step `i` of `n`. Only inside the example stage or after it. */
export function seeExample(lp: LessonProgress, i: number, n: number): LessonProgress {
  if (lp.step === 'concept') throw new Error('read the concept card first');
  const at = Math.min(Math.max(i, 0), n - 1);
  return lp.step === 'example' && at > (lp.exampleAt ?? 0) ? { ...lp, exampleAt: at } : lp;
}

/** Open the quiz: only once the worked example has been stepped through to its last step. */
export function startQuiz(lp: LessonProgress, exampleSteps: number): LessonProgress {
  if (rank(lp.step) >= rank('quiz')) return lp;
  if (lp.step !== 'example' || (lp.exampleAt ?? 0) < exampleSteps - 1) throw new Error('finish the worked example first');
  return { ...lp, step: 'quiz' };
}

/** Save the answer to question `i`. The first answer to a question stands; answering the last one finishes the lesson. */
export function recordAnswer(lp: LessonProgress, i: number, result: 'right' | 'wrong', quizLength: number): LessonProgress {
  if (lp.step !== 'quiz') throw new Error('the quiz is not open');
  if (i < 0 || i >= quizLength) throw new Error('no such question');
  if (lp.answers[i]) return lp;
  const answers = { ...lp.answers, [i]: result };
  const finished = Array.from({ length: quizLength }, (_, k) => k).every((k) => answers[k]);
  return { ...lp, answers, step: finished ? 'done' : 'quiz' };
}

/** First unanswered question, i.e. where to resume (quizLength when all are answered). */
export function nextQuestion(lp: LessonProgress, quizLength: number): number {
  let i = 0;
  while (i < quizLength && lp.answers[i]) i++;
  return i;
}

export const score = (lp: LessonProgress) => Object.values(lp.answers).filter((a) => a === 'right').length;
