import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { applyStep, Move, Position, positionKey } from '../engine/board';
import { destinations, diceToUse, forcedRest, legalPlays, makeStep, nextSteps, startTurn, Turn, turnComplete, uniquePlays, undoLast } from '../engine/moves';
import { parseIds } from '../engine/ids';
import type { Profile } from '../economy';
import { LESSONS } from '../lessons';
import { earlierWords, lessonAfter } from '../lessons/path';
import { askQuestion, gradeQuizLive, Question } from '../lessons/live';
import { Graded, parseItem } from '../lessons/grade';
import { notate, parseStep, readablePlay, readableText } from '../lessons/notation';
import { canOpen, nextQuestion, progressOf, recordAnswer, score, seeExample, setProgress, startExample, startQuiz } from '../lessons/progress';
import type { Lesson as LessonData, LessonProgress, QuizItem } from '../lessons/types';
import { Board } from './Board';
import { IconCheck, IconChevronLeft, IconChevronRight, IconTrophy, IconXCircle } from './icons';
import { Speak } from './Speak';

const noop = () => {};
type Stage = 'concept' | 'example' | 'quiz' | 'summary';
const STAGES: { id: 'concept' | 'example' | 'quiz'; label: string }[] = [
  { id: 'concept', label: 'Concept' },
  { id: 'example', label: 'Example' },
  { id: 'quiz', label: 'Quiz' },
];

/** In lesson copy, _a new word_ becomes <em> where it is explained and **a key phrase** becomes <strong>. */
const marked = (text: string) => text.split(/(\*\*.+?\*\*|_[^_]+_)/).map((t) => (t.startsWith('**') ? <strong>{t.slice(2, -2)}</strong> : /^_.+_$/.test(t) ? <em class="ls-term">{t.slice(1, -1)}</em> : t));

/** Lesson copy as plain sentences for reading aloud: no markers, bullets or line breaks. */
const plain = (text: string) => readableText(text.replace(/\*\*|_/g, '').replace(/^- /gm, '').replace(/\s*\n+\s*/g, ' '));

/** Lesson prose: a blank line starts a new paragraph, lines starting "- " make a bullet list, _new words_ and **key phrases** stand out. */
const Prose = ({ text }: { text: string }) => (
  <>
    {text.split('\n\n').map((block) =>
      block.startsWith('- ') ? (
        <ul class="ls-list">
          {block.split('\n').map((l) => (
            <li>{marked(readableText(l.slice(2)))}</li>
          ))}
        </ul>
      ) : (
        <p class="ls-body">{marked(readableText(block))}</p>
      ),
    )}
  </>
);

/** Up to two words by name, then how many more: "blot, anchor and 3 more words". */
const listed = (words: string[]) => {
  const named = words.slice(0, 2).map((w) => <em class="ls-term">{w}</em>);
  const more = words.length - named.length;
  if (named.length === 1) return named[0];
  return more ? <>{named[0]}, {named[1]} and {more} more {more === 1 ? 'word' : 'words'}</> : <>{named[0]} and {named[1]}</>;
};

/** Pips (1–24) a play touches, to outline them on the board. */
const touched = (moves: Move[]) => [...new Set(moves.flatMap((m) => [m.from, m.to]).filter((p) => p >= 1 && p <= 24))];

/** The cube as drawn: a double on offer sits centred at twice the current value. */
const cubeOf = (s: { doubled: boolean; cube: { value: number; owner: 0 | 1 | null } }) => (s.doubled ? { value: s.cube.value * 2, owner: null } : s.cube);

interface BoardInput {
  movable: number[];
  selected: number | null;
  dests: number[];
  onTap: (pip: number | null) => void;
  onDragStart: (pip: number) => void;
  onDrop: (from: number, to: number | null) => void;
}

/** The lesson's position: a picture, except in a quiz question where `input` lets you play the move. */
function LessonBoard({ profile, pos, dice, used, cube, marks, best, input }: { profile: Profile; pos: Position; dice?: [number, number] | null; used?: boolean[]; cube?: { value: number; owner: 0 | 1 | null }; marks?: number[]; best?: Move[]; input?: BoardInput }) {
  const values = dice ? diceToUse(dice) : [];
  return (
    <div class="boardwrap bl-board">
      <Board
        mirror={profile.bearOff === 'left'}
        pos={pos}
        movable={input?.movable ?? []}
        selected={input?.selected ?? null}
        dests={input?.dests ?? []}
        dice={dice ? { owner: 0, values, used: values.map((_, i) => !!used?.[i]), still: true } : null}
        cube={cube ?? { value: 1, owner: null }}
        flight={null}
        plays={best ? [{ start: pos, moves: best, kind: 'best' as const }] : []}
        marks={marks ?? []}
        onTap={input?.onTap ?? noop}
        onDragStart={input?.onDragStart ?? noop}
        onDrop={input?.onDrop ?? noop}
      />
    </div>
  );
}

type Update = (f: (p: Profile) => Profile) => Profile | void;

/** One lesson: concept card, worked example, quiz. Progress is saved after every step, so it resumes where you left off. */
export function Lesson({ id, profile, update, onExit, onOpen }: { id: string; profile: Profile; update: Update; onExit: () => void; onOpen: (id: string) => void }) {
  const lesson = LESSONS.find((l) => l.id === id)!;
  const saved = progressOf(profile, id);
  const total = lesson.quiz.length;
  // Replaying a finished lesson keeps the saved result: the replay's answers live here only.
  const [replay, setReplay] = useState<LessonProgress | null>(null);
  const lp = replay ?? saved;
  const [stage, setStage] = useState<Stage>(saved.step === 'done' ? 'summary' : saved.step);
  const [ex, setEx] = useState(saved.exampleAt ?? 0);
  const [qi, setQi] = useState(() => Math.min(nextQuestion(saved, total), total - 1));

  const change = (f: (lp: LessonProgress) => LessonProgress) => {
    if (replay) setReplay(f(replay));
    else update((p) => setProgress(p, id, f(progressOf(p, id))));
  };

  // How far through the whole lesson, 0 to 1: concept, then the three worked-example steps, then the quiz questions. Drawn as the rail under the stages.
  const stageIndex = STAGES.findIndex((s) => s.id === stage);
  const progress =
    stage === 'concept' ? 0.04 : stage === 'example' ? (1 + (ex + 1) / lesson.example.steps.length) / 3 : (2 + Object.keys(lp.answers).length / total) / 3;

  const header = (
    <header class="topbar">
      <button class="icon" aria-label="Back to lessons" onClick={onExit}>
        <IconChevronLeft size={22} />
      </button>
      <div class="ctx ls-title">{lesson.title}</div>
    </header>
  );
  const steps = (
    <nav class="ls-steps" aria-label="Lesson stages" style={`--p:${progress.toFixed(3)}`}>
      {STAGES.map((s, i) => (
        <button class={stage === s.id ? 'on' : i < stageIndex ? 'passed' : ''} aria-current={stage === s.id ? 'step' : undefined} disabled={!canOpen(lp, s.id)}
          onClick={() => {
            if (s.id === 'quiz') setQi(Math.min(nextQuestion(lp, total), total - 1)); // resume at the first unanswered question
            setStage(s.id);
          }}
        >
          {i + 1}. {s.label}
        </button>
      ))}
    </nav>
  );

  if (stage === 'summary') {
    const perfect = score(lp) === total;
    const next = lessonAfter(id); // "Next lesson" follows the whole path, into the next arc
    return (
      <div class="blog ls">
        {header}
        <section class="bl-empty ls-done" aria-label="Lesson complete">
          <div class="ls-done-top">
          {/* A finished lesson earns a check; a perfect score earns the trophy and a burst of sparks. */}
          <div class={`ls-crest${perfect ? ' perfect' : ''}`} aria-hidden="true">
            {perfect && (
              <span class="ls-sparks">
                {Array.from({ length: 12 }, (_, i) => (
                  <i style={`--i:${i}`} />
                ))}
              </span>
            )}
            {perfect ? <IconTrophy size={34} /> : <IconCheck size={34} />}
          </div>
          <h2>Lesson complete</h2>
          <p class="ls-score">
            {score(lp)} of {total} right
          </p>
          <p class="ls-takeaway">{lesson.takeaway}</p>
          <ul class="ls-dots" aria-label="Your answers">
            {lesson.quiz.map((_, i) => (
              <li class={lp.answers[i] ?? ''} style={`--i:${i}`}>
                <span aria-hidden="true">Q{i + 1}</span>
                <span class="ls-mark-q" aria-hidden="true">
                  {lp.answers[i] === 'right' ? <IconCheck size={14} /> : <IconXCircle size={14} />}
                </span>
                <span class="ls-vh">{lp.answers[i] === 'right' ? 'right' : 'missed'}</span>
              </li>
            ))}
          </ul>
          </div>
          {/* With a next lesson, it is the gold action: the path goes forward. Replay steps back to secondary. */}
          {next && (
            <button class="primary ls-next" onClick={() => onOpen(next.id)}>
              <span class="ls-next-k">Next lesson</span>
              <span class="ls-next-t">{next.title}</span>
            </button>
          )}
          <button
            class={next ? 'secondary' : 'primary'}
            onClick={() => {
              setReplay({ ...saved, step: 'quiz', answers: {} });
              setQi(0);
              setEx(0);
              setStage('concept');
            }}
          >
            Replay this lesson
          </button>
          <button class="secondary" onClick={onExit}>
            Back to lessons
          </button>
        </section>
      </div>
    );
  }

  if (stage === 'concept') {
    const s = parseIds(lesson.concept.xgid)!;
    const before = earlierWords(lesson, profile);
    return (
      <div class="blog ls">
        {header}
        {steps}
        <LessonBoard profile={profile} pos={s.pos} marks={lesson.concept.highlight} cube={cubeOf(s)} />
        <section class="bl-panel ls-text" aria-label="Concept">
          <Speak text={plain(lesson.concept.text)} />
          {before.first && (
            <p class="ls-before">
              This uses {listed(before.words)} from earlier lessons.{' '}
              <button class="ls-before-go" onClick={() => onOpen(before.first!.id)}>
                Start with “{before.first.title}”
              </button>
            </p>
          )}
          <Prose text={lesson.concept.text} />
        </section>
        <nav class="actions bl-nav" aria-label="Lesson navigation">
          <button
            class="primary"
            onClick={() => {
              if (!replay) change(startExample);
              setStage('example');
            }}
          >
            Next: worked example
            <IconChevronRight size={16} />
          </button>
        </nav>
      </div>
    );
  }

  if (stage === 'example')
    return <Example lesson={lesson} profile={profile} header={header} steps={steps} at={ex} setAt={setEx} replay={!!replay} change={change} goConcept={() => setStage('concept')} goQuiz={() => setStage('quiz')} />;

  return (
    <Quiz
      key={qi}
      item={lesson.quiz[qi]}
      profile={profile}
      header={header}
      steps={steps}
      count={`Question ${qi + 1} of ${total}`}
      nextText={qi === total - 1 ? 'Finish lesson' : 'Next question'}
      onAnswer={(r) => change((cur) => recordAnswer(cur, qi, r, total))}
      onNext={() => (qi >= total - 1 ? setStage('summary') : setQi(qi + 1))}
    />
  );
}

interface ExampleProps {
  lesson: LessonData;
  profile: Profile;
  header: JSX.Element;
  steps: JSX.Element;
  at: number;
  setAt: (n: number) => void;
  replay: boolean;
  change: (f: (lp: LessonProgress) => LessonProgress) => void;
  goConcept: () => void;
  goQuiz: () => void;
}

function Example({ lesson, profile, header, steps, at, setAt, replay, change, goConcept, goQuiz }: ExampleProps) {
  const n = lesson.example.steps.length;
  const state = useMemo(() => parseIds(lesson.example.xgid)!, [lesson]);
  // Play the example's moves up to the current step.
  const { pos, used } = useMemo(() => {
    let p = state.pos;
    const u: boolean[] = [];
    const dice = state.dice ? diceToUse(state.dice) : [];
    for (const st of lesson.example.steps.slice(0, at + 1)) {
      const m = st.move && parseStep(st.move);
      if (!m) continue;
      const die = m.from - m.to;
      p = applyStep(p, state.onRoll, m.from, die).pos;
      const k = dice.findIndex((d, i) => d === die && !u[i]);
      if (k >= 0) u[k] = true;
    }
    return { pos: p, used: u };
  }, [lesson, state, at]);
  const step = lesson.example.steps[at];
  const last = at === n - 1;
  const to = (i: number) => {
    setAt(i);
    if (!replay) change((cur) => seeExample(cur, i, n));
  };
  return (
    <div class="blog ls">
      {header}
      {steps}
      <LessonBoard profile={profile} pos={pos} dice={state.dice} used={used} marks={step.highlight} cube={cubeOf(state)} />
      <section key={at} class="bl-panel ls-text ls-swap" aria-label="Worked example">
        <Speak text={plain(step.caption)} />
        <p class="ls-count">
          Step {at + 1} of {n}
        </p>
        <Prose text={step.caption} />
      </section>
      <nav class="actions bl-nav" aria-label="Lesson navigation">
        <button class="secondary" onClick={() => (at === 0 ? goConcept() : to(at - 1))}>
          <IconChevronLeft size={16} />
          Back
        </button>
        <button
          class="primary"
          onClick={() => {
            if (!last) return to(at + 1);
            if (!replay) change((cur) => startQuiz(cur, n));
            goQuiz();
          }}
        >
          {last ? 'Start the quiz' : 'Next'}
          <IconChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

const ANSWER_TEXT: Record<string, string> = { double: 'Double', 'no double': 'No double', take: 'Take', pass: 'Pass' };
const label = (a: string) => ANSWER_TEXT[a] ?? readablePlay(a);

interface QuizProps {
  item: QuizItem;
  profile: Profile;
  header: JSX.Element;
  /** The lesson's stage bar; none for a puzzle. */
  steps?: JSX.Element;
  /** The small line above the question: "Question 2 of 4", "Puzzle of the day · Priming". */
  count: string;
  /** Text of the gold button once answered. */
  nextText: string;
  /** Accessible name of the question panel: "Question" in a lesson; the puzzle names itself. */
  panelName?: string;
  onAnswer: (r: 'right' | 'wrong') => void;
  onNext: () => void;
  /** Offered once answered: try the same position again (a fresh copy, for fun). */
  onRetry?: () => void;
}

/** One quiz question, played on the board (checker) or picked (cube), graded by GNU Backgammon at 2-ply. Used by lessons and the puzzle of the day. */
export function Quiz({ item, profile, header, steps, count, nextText, panelName = 'Question', onAnswer, onNext, onRetry }: QuizProps) {
  const s = useMemo(() => parseItem(item), [item]);
  const checker = item.kind === 'checker';
  const fresh = () => (checker ? startTurn(s.pos, s.onRoll, s.dice!) : null);
  const [q, setQ] = useState<Question | null | undefined>(undefined); // undefined = asking the engine
  const [pick, setPick] = useState<string | null>(null);
  const [graded, setGraded] = useState<Graded | null | undefined>(undefined);
  const [tries, setTries] = useState(0);
  // Checker questions are played on the board: the turn in progress, and the checker whose destinations are lit.
  const [turn, setTurn] = useState<Turn | null>(fresh);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    setQ(undefined);
    askQuestion(item).then((r) => live && setQ(r));
    return () => {
      live = false;
    };
  }, [item, tries]);

  const answer = async (a: string) => {
    setPick(a);
    setGraded(undefined);
    const g = await gradeQuizLive(item, a);
    setGraded(g);
    if (g) onAnswer(g.right ? 'right' : 'wrong');
    else {
      setPick(null);
      setTurn(fresh());
    }
  };

  const playing = !!turn && pick === null;
  const movable = useMemo(() => (turn && playing ? [...new Set(nextSteps(turn).map((m) => m.from))] : []), [turn, playing]);
  const dests = useMemo(() => (turn && playing && selected !== null ? destinations(turn, selected) : new Map<number, Move[]>()), [turn, playing, selected]);

  /** Make the steps of one choice (plus any forced remainder); a finished turn is graded at once. */
  const play = (path: Move[]) => {
    if (!turn) return;
    let u = turn;
    for (const m of path) u = makeStep(u, m.from, m.die);
    const rest = turnComplete(u) ? null : forcedRest(u);
    for (const m of rest ?? []) u = makeStep(u, m.from, m.die);
    setTurn(u);
    setSelected(null);
    if (turnComplete(u)) {
      const found = uniquePlays(legalPlays(s.pos, s.onRoll, s.dice!)).find((p) => positionKey(p.result) === positionKey(u.pos));
      if (found) answer(notate(found.moves));
    }
  };
  const onTap = (pip: number | null) => {
    if (!turn || !playing) return;
    if (pip !== null && selected !== null && dests.has(pip)) return play(dests.get(pip)!);
    if (pip !== null && movable.includes(pip)) {
      const d = destinations(turn, pip);
      if (d.size === 1) return play([...d.values()][0]);
      return setSelected(pip === selected ? null : pip);
    }
    setSelected(null);
  };
  const onDrop = (from: number, to: number | null) => {
    if (!turn || !playing) return;
    const d = destinations(turn, from);
    if (to !== null && d.has(to)) return play(d.get(to)!);
    setSelected(from);
  };
  const input: BoardInput | undefined = playing ? { movable, selected, dests: [...dests.keys()], onTap, onDragStart: (pip) => setSelected(pip), onDrop } : undefined;

  const question =
    item.kind === 'cube' ? (s.doubled ? 'Your opponent doubles. Take or pass?' : 'You are on roll with the cube in the middle. Double or not?') : `You rolled ${Math.max(...s.dice!)}-${Math.min(...s.dice!)}. Play it on the board.`;
  const done = graded !== undefined && graded !== null;
  const missed = done && checker && !graded!.right;
  const bestMoves = missed ? q?.bestMoves : undefined;
  // After a miss the board goes back to the start with the best play drawn; after a hit it shows your play.
  const shown = turn && !missed ? turn.pos : s.pos;
  const values = checker ? diceToUse(s.dice!) : [];
  const spare = turn && !missed ? [...turn.remaining] : [...values];
  const used = values.map((v) => {
    const k = spare.indexOf(v);
    if (k < 0) return true;
    spare.splice(k, 1);
    return false;
  });

  return (
    <div class="blog ls">
      {header}
      {steps}
      <LessonBoard profile={profile} pos={shown} dice={checker ? s.dice : null} used={used} cube={cubeOf(s)} best={bestMoves} marks={bestMoves ? touched(bestMoves) : []} input={input} />
      <section class="bl-panel ls-text" aria-label={panelName} aria-live="polite">
        <Speak text={done ? `${question} ${graded!.right ? 'Correct.' : 'Not this time.'} ${plain(item.why)}` : question} />
        <p class="ls-count">{count}</p>
        <p class="dr-q">{question}</p>
        {!done && (
          <>
            {q === undefined && !checker && <p class="ls-wait">Setting up the question…</p>}
            {q === null && (
              <div class="ls-wait">
                <p>GNU Backgammon could not start, so this question cannot be checked yet.</p>
                <button class="secondary" onClick={() => setTries(tries + 1)}>
                  Try again
                </button>
              </div>
            )}
            {q && !checker && (
              <div class="dr-opts ls-opts" role="group" aria-label="Answers">
                {q.options.map((a) => (
                  <button class="secondary" disabled={pick !== null} aria-pressed={pick === a} onClick={() => answer(a)}>
                    {label(a)}
                  </button>
                ))}
              </div>
            )}
            {playing && <p class="ls-wait">{selected !== null ? 'Tap a glowing spot to move there.' : 'Tap a checker, then where it goes.'}</p>}
            {pick !== null && graded === undefined && <p class="ls-wait">Checking with GNU Backgammon…</p>}
            {graded === null && <p class="ls-wait">The engine did not answer. {checker ? 'Play it again.' : 'Pick again.'}</p>}
          </>
        )}
        {done && (
          <>
            <div class={`ls-result ${graded!.right ? 'right' : 'wrong'}`} role="status">
              <p class="ls-head">
                <span class="ls-mark" aria-hidden="true">
                  {graded!.right ? <IconCheck size={18} /> : <IconXCircle size={18} />}
                </span>
                {graded!.right ? 'Correct' : 'Not this time'}
              </p>
              <dl class="ls-ans">
                <dt>You chose</dt>
                <dd class="mv">{label(pick!)}</dd>
                {!graded!.right && (
                  <>
                    <dt>Best play</dt>
                    <dd class="mv ls-best">{label(graded!.best)}</dd>
                  </>
                )}
              </dl>
            </div>
            <div class="ls-why">
              <h3>Why</h3>
              {readableText(item.why).split(/(?<=[.!?])\s+/).map((t) => (
                <p>{marked(t)}</p>
              ))}
            </div>
          </>
        )}
      </section>
      <nav class="actions bl-nav" aria-label="Lesson navigation">
        {checker && !done && (
          <button class="secondary" disabled={!playing || !turn || turn.made.length === 0} onClick={() => turn && (setTurn(undoLast(turn)), setSelected(null))}>
            Undo
          </button>
        )}
        {onRetry && done && (
          <button class="secondary" onClick={onRetry}>
            Try again
          </button>
        )}
        <button class="primary" disabled={!done} onClick={onNext}>
          {nextText}
          <IconChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}
