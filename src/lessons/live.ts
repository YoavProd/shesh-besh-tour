import { positionKey, type Move, type Position } from '../engine/board';
import { legalPlays, uniquePlays } from '../engine/moves';
import type { RankedPlay } from '../engine/gnubg';
import { bestPlay, cubeAnalysis, playedEquity } from '../ui/hint';
import { cubeVerdict, parseItem, verdict, type Graded } from './grade';
import { notate, sameNotation } from './notation';
import type { QuizItem } from './types';

/** What the screen needs to ask a question: the buttons to offer (cube questions only; checker questions are played on the board), and the engine's best play to draw afterwards. */
export interface Question {
  options: string[];
  bestMoves?: Move[];
}

const asked = new Map<string, Promise<{ q: Question; best?: RankedPlay } | null>>();

/** Ask the engine (in the hint worker) about an item once; null when the engine is unavailable. */
function analyse(item: QuizItem) {
  let job = asked.get(item.xgid);
  if (!job) {
    job = (async () => {
      const s = parseItem(item);
      if (item.kind === 'cube') return { q: { options: s.doubled ? ['take', 'pass'] : ['double', 'no double'] } };
      const best = await bestPlay(s.pos, s.onRoll, s.dice!, s.cube.owner);
      return best ? { q: { options: [], bestMoves: best.play.moves }, best } : null;
    })();
    asked.set(item.xgid, job);
    job.then((r) => r ?? asked.delete(item.xgid));
  }
  return job;
}

/** Warm up the engine for a question and return what the screen needs (null if the engine is unavailable). */
export async function askQuestion(item: QuizItem): Promise<Question | null> {
  return (await analyse(item))?.q ?? null;
}

/** Grade an answer with GNU Backgammon in the worker: same rule as `gradeQuiz`, off the main thread. null if the engine is unavailable. */
export async function gradeQuizLive(item: QuizItem, answer: string): Promise<Graded | null> {
  const s = parseItem(item);
  if (item.kind === 'cube') {
    const d = await cubeAnalysis(s.pos, s.onRoll, s.cube.owner);
    return d && cubeVerdict(d, s.doubled, answer);
  }
  const found = await analyse(item);
  if (!found?.best) return null;
  const play = uniquePlays(legalPlays(s.pos, s.onRoll, s.dice!)).find((p) => sameNotation(notate(p.moves), answer));
  if (!play) throw new Error(`"${answer}" is not a legal play here`);
  const same = positionKey(play.result) === positionKey(found.best.play.result);
  const eq = same ? found.best.equity : await playedEquity(s.pos, s.onRoll, s.dice!, s.cube.owner, play.result as Position);
  if (eq === null) return null;
  return verdict(found.best.equity, eq, notate(found.best.play.moves));
}
