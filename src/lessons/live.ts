import { positionKey, type Move, type Position } from '../engine/board';
import { legalPlays, uniquePlays } from '../engine/moves';
import type { RankedPlay } from '../engine/gnubg';
import { bestPlay, cubeAnalysis, playedEquity, rankedAlts } from '../ui/hint';
import { arrangeOptions, cubeVerdict, parseItem, verdict, type Graded } from './grade';
import { notate, sameNotation } from './notation';
import type { QuizItem } from './types';

/** What the screen needs to ask a question: the answers on offer, and the engine's best play to draw afterwards. */
export interface Question {
  options: string[];
  bestMoves?: Move[];
}

const asked = new Map<string, Promise<{ q: Question; best?: RankedPlay } | null>>();

const MAX_OPTIONS = 4;

/** Ask the engine (in the hint worker) about an item once; null when the engine is unavailable. */
function analyse(item: QuizItem) {
  let job = asked.get(item.xgid);
  if (!job) {
    job = (async () => {
      const s = parseItem(item);
      if (item.kind === 'cube') return { q: { options: s.doubled ? ['take', 'pass'] : ['double', 'no double'] } };
      const best = await bestPlay(s.pos, s.onRoll, s.dice!, s.cube.owner);
      if (!best) return null;
      const alts = (await rankedAlts(s.pos, s.onRoll, s.dice!, s.cube.owner, best.play.result)) ?? [];
      const texts = [notate(best.play.moves)];
      for (const a of alts) {
        const t = notate(a.moves);
        if (texts.length < MAX_OPTIONS && !texts.some((x) => sameNotation(x, t))) texts.push(t);
      }
      return { q: { options: arrangeOptions(texts, item.xgid), bestMoves: best.play.moves }, best };
    })();
    asked.set(item.xgid, job);
    job.then((r) => r ?? asked.delete(item.xgid));
  }
  return job;
}

/** The answers to offer for a question (the engine's best plus its next-best alternatives for checker items). */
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
