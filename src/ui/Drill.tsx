import { useMemo, useState } from 'preact/hooks';
import { applyStep, Move, positionKey } from '../engine/board';
import { destinations, diceToUse, forcedRest, makeStep, nextSteps, startTurn, Turn, turnComplete, undoLast } from '../engine/moves';
import type { LogEntry } from '../blunderLog';
import { DAY, Deck, DRILL_MIN, drillCount, unlockText, dueNow, gameMisses, grade, Grade, intervalText, nextDue, nextInterval, newCard } from '../drill';
import { Profile } from '../economy';
import { brief, notate, pointsOf } from '../review';
import { Board } from './Board';
import { IconChevronLeft, IconCheck, IconLock } from './icons';
import { ToneMark, WhyDetails } from './WhyCard';

const show = (mv: Move[]) => brief([...mv].sort((a, b) => b.from - a.from || b.to - a.to));
const CUBE_TEXT = { double: 'Double', 'no double': 'No double', take: 'Take', pass: 'Pass' } as const;
const OPPOSITE = { double: 'no double', 'no double': 'double', take: 'pass', pass: 'take' } as const;

/** Both sides of the question: [your mistake, the better play], as text. */
function options(l: LogEntry): [string, string] {
  const e = l.entry;
  return e.kind === 'cube' ? [CUBE_TEXT[e.action], CUBE_TEXT[OPPOSITE[e.action]]] : [notate(e.played), notate(e.best)];
}

/** Fixed per card so the right answer isn't always on the same side. */
const flipped = (id: string) => [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 2 === 1;

const GRADES: { g: Grade; label: string }[] = [
  { g: 'hard', label: 'Hard' },
  { g: 'good', label: 'Good' },
  { g: 'easy', label: 'Easy' },
];

/** A checker card starts a fresh turn on the board; cube cards have none (you pick an answer instead). */
const freshTurn = (l?: LogEntry): Turn | null => (l && l.entry.kind !== 'cube' ? startTurn(l.entry.start, 0, l.entry.dice) : null);

/** Drill your own mistakes: see the position, play the better move on the board (or pick a cube answer), then grade how it felt. */
export function Drill({ profile, update, onExit, games, only }: { profile: Profile; update: (f: (p: Profile) => Profile) => Profile | void; onExit: () => void; games?: number[]; only?: string[] }) {
  // The queue is fixed when the drill opens: grading a card must not reshuffle what comes next.
  // `only` (from Coach's notes) drills exactly those logged decisions, in that order, due or not, with no unlock gate.
  const [now] = useState(() => Date.now());
  // From the result card: just those games' misses. From Coach's notes: exactly those decisions. Either way now, whatever the schedule says.
  const queue = useMemo(
    () =>
      only
        ? only.map((id) => profile.blunders.find((x) => x.id === id)).filter((x): x is LogEntry => !!x)
        : games
          ? gameMisses(profile.blunders, games)
          : dueNow(profile.blunders, profile.drill, now),
    [],
  );
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<0 | 1 | null>(null); // 0 = first option shown
  const [done, setDone] = useState(0);
  const l = queue[i];
  // Checker cards are played on the board: the turn in progress, the checker whose destinations are lit, and the verdict.
  const [turn, setTurn] = useState<Turn | null>(() => freshTurn(queue[0]));
  const [selected, setSelected] = useState<number | null>(null);
  const [played, setPlayed] = useState<boolean | null>(null); // did the finished play match the better one?
  const playing = !!turn && played === null;
  const movable = useMemo(() => (turn && playing ? [...new Set(nextSteps(turn).map((x) => x.from))] : []), [turn, playing]);
  const dests = useMemo(() => (turn && playing && selected !== null ? destinations(turn, selected) : new Map<number, Move[]>()), [turn, playing, selected]);

  const header = (
    <header class="topbar">
      <button class="icon" aria-label="Close drill" onClick={onExit}>
        <IconChevronLeft size={22} />
      </button>
      <div class="ctx">{l ? `Drill · ${i + 1} of ${queue.length}` : 'Drill'}</div>
    </header>
  );

  if (!games && !only && drillCount(profile.blunders) < DRILL_MIN)
    return (
      <div class="blog">
        {header}
        <div class="bl-empty">
          <span class="bl-crest" aria-hidden="true">
            <IconLock size={22} />
          </span>
          <h2>Locked</h2>
          <p>{unlockText(drillCount(profile.blunders))}. The drill opens once your games have given it {DRILL_MIN} mistakes to practise.</p>
          <button class="primary" onClick={onExit}>
            Back
          </button>
        </div>
      </div>
    );

  if (!l) {
    const next = nextDue(profile.blunders, profile.drill);
    const wait = next && next > Date.now() ? Math.max(1, Math.ceil((next - Date.now()) / (DAY / 24))) : 0;
    return (
      <div class="blog">
        {header}
        <div class="bl-empty">
          <span class="bl-crest" aria-hidden="true">
            <IconCheck size={22} />
          </span>
          <h2>{done ? `Done: ${done} reviewed` : profile.blunders.length ? 'All caught up' : 'Nothing to drill yet'}</h2>
          <p>
            {only
              ? 'You played every position behind this habit. Check your notes again after a few more games.'
              : profile.blunders.length
              ? `Nothing is due${wait ? ` until ${wait < 24 ? `${wait} h` : `${Math.round(wait / 24)} days`} from now` : ''}. Mistakes of ${'0.08'}+ from your training games come back here on a schedule.`
              : 'Finish a training game and your mistakes become drill cards.'}
          </p>
          <button class="primary" onClick={onExit}>
            Back
          </button>
        </div>
      </div>
    );
  }

  const e = l.entry;
  const m = e.kind === 'cube' ? null : e;
  const [mine, best] = options(l);
  const swap = flipped(l.id);
  const shown: [string, string] = swap ? [best, mine] : [mine, best];
  const correct = swap ? 0 : 1; // index in `shown` of the better play
  const revealed = m ? played !== null : pick !== null;
  const right = m ? played === true : pick === correct;
  const card = profile.drill[l.id] ?? newCard(now);
  const values = m ? diceToUse(m.dice) : [];
  const spare = turn && !revealed ? [...turn.remaining] : [...values];
  const used = values.map((v) => {
    const k = spare.indexOf(v);
    if (k < 0) return true;
    spare.splice(k, 1);
    return false;
  });

  const finish = (g: Grade) => {
    update((p) => ({ ...p, drill: { ...p.drill, [l.id]: grade(card, g, Date.now()) } as Deck }));
    setDone(done + 1);
    setPick(null);
    setPlayed(null);
    setSelected(null);
    setTurn(freshTurn(queue[i + 1]));
    setI(i + 1);
  };

  /** Make the steps of one choice (plus any forced remainder); a finished turn is judged at once against the better play. */
  const play = (path: Move[]) => {
    if (!turn || !m) return;
    let u = turn;
    for (const x of path) u = makeStep(u, x.from, x.die);
    const rest = turnComplete(u) ? null : forcedRest(u);
    for (const x of rest ?? []) u = makeStep(u, x.from, x.die);
    setTurn(u);
    setSelected(null);
    if (turnComplete(u)) {
      const best = m.best.reduce((pos, x) => applyStep(pos, 0, x.from, x.die).pos, e.start);
      setPlayed(positionKey(u.pos) === positionKey(best));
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

  const question = e.kind === 'cube' ? (e.action === 'take' || e.action === 'pass' ? 'Take or pass?' : 'Double or not?') : `Play the better move with ${m!.dice[0]}-${m!.dice[1]}.`;

  return (
    <div class="blog">
      {header}
      <div class="boardwrap bl-board">
        <Board
          mirror={profile.bearOff === 'left'}
          pos={turn && !revealed ? turn.pos : e.start}
          movable={movable}
          selected={selected}
          dests={[...dests.keys()]}
          dice={m ? { owner: 0, values, used, still: true } : null}
          cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
          flight={null}
          plays={m && revealed ? [{ start: e.start, moves: m.best, kind: 'best' as const }, { start: e.start, moves: m.played, kind: 'played' as const }] : []}
          marks={m && revealed ? pointsOf(m.best) : []}
          onTap={onTap}
          onDragStart={(pip) => setSelected(pip)}
          onDrop={onDrop}
        />
      </div>

      <section class="bl-panel" aria-label="Question">
        {!revealed ? (
          <>
            <p class="dr-q">{question}</p>
            {m ? (
              <>
                <p class="ls-wait">{selected !== null ? 'Tap a glowing spot to move there.' : 'Tap a checker, then where it goes.'}</p>
                <button class="secondary" disabled={!turn || turn.made.length === 0} onClick={() => turn && (setTurn(undoLast(turn)), setSelected(null))}>
                  Undo
                </button>
              </>
            ) : (
              <div class="dr-opts" key={l.id}>
                {shown.map((t, k) => (
                  <button class="secondary" style={`--k:${k}`} onClick={() => setPick(k as 0 | 1)}>
                    {t}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div class="dr-reveal" key="reveal">
            <p class={`verdict ${right ? 'best' : 'blunder'}`}>
              <ToneMark tone={right ? 'best' : 'blunder'} /> <b>{right ? 'Right' : 'Not this time'}</b> The better play is <span class="mv">{m ? show(m.best) : best}</span>
              {!right && (
                <small>
                  In the game you played {m ? show(m.played) : mine} and lost {e.loss.toFixed(3)}. {m ? m.why.replace(/^Why: /, '') : e.why.replace(/^Why: /, '')}
                </small>
              )}
              {right && <small>{m ? m.why.replace(/^Why: /, '') : e.why.replace(/^Why: /, '')}</small>}
            </p>
            {(m ?? e).more && (m ?? e).more!.length > 0 && (
              <details class="why-more">
                <summary>{(m ?? e).theme ? `${(m ?? e).theme}: the numbers` : 'The numbers'}</summary>
                <WhyDetails more={(m ?? e).more!} />
              </details>
            )}
            <nav class="actions dr-grade" aria-label="How did it feel">
              {right ? (
                GRADES.map(({ g, label }, k) => (
                  <button class={g === 'good' ? 'primary' : 'secondary'} style={`--k:${k}`} onClick={() => finish(g)}>
                    {label}
                    <small>{intervalText(nextInterval(card, g))}</small>
                  </button>
                ))
              ) : (
                <button class="primary" onClick={() => finish('again')}>
                  Again
                  <small>{intervalText(0)}</small>
                </button>
              )}
            </nav>
          </div>
        )}
      </section>
    </div>
  );
}
