import { useMemo, useState } from 'preact/hooks';
import type { Move } from '../engine/board';
import { diceToUse } from '../engine/moves';
import type { LogEntry } from '../blunderLog';
import { DAY, Deck, DRILL_MIN, drillCount, unlockText, dueNow, grade, Grade, intervalText, nextDue, nextInterval, newCard } from '../drill';
import { Profile } from '../economy';
import { brief, notate, pointsOf } from '../review';
import { Board } from './Board';
import { IconChevronLeft } from './icons';
import { WhyDetails } from './WhyCard';

const noop = () => {};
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

/** Drill your own mistakes: see the position, pick the better play, then grade how it felt. */
export function Drill({ profile, update, onExit }: { profile: Profile; update: (f: (p: Profile) => Profile) => Profile | void; onExit: () => void }) {
  // The queue is fixed when the drill opens: grading a card must not reshuffle what comes next.
  const [now] = useState(() => Date.now());
  const queue = useMemo(() => dueNow(profile.blunders, profile.drill, now), []);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<0 | 1 | null>(null); // 0 = first option shown
  const [done, setDone] = useState(0);
  const l = queue[i];

  const header = (
    <header class="topbar">
      <button class="icon" aria-label="Close drill" onClick={onExit}>
        <IconChevronLeft size={22} />
      </button>
      <div class="ctx">{l ? `Drill · ${i + 1} of ${queue.length}` : 'Drill'}</div>
    </header>
  );

  if (drillCount(profile.blunders) < DRILL_MIN)
    return (
      <div class="blog">
        {header}
        <div class="bl-empty">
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
          <h2>{done ? `Done: ${done} reviewed` : profile.blunders.length ? 'All caught up' : 'Nothing to drill yet'}</h2>
          <p>
            {profile.blunders.length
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
  const revealed = pick !== null;
  const right = pick === correct;
  const card = profile.drill[l.id] ?? newCard(now);
  const values = m ? diceToUse(m.dice) : [];

  const finish = (g: Grade) => {
    update((p) => ({ ...p, drill: { ...p.drill, [l.id]: grade(card, g, Date.now()) } as Deck }));
    setDone(done + 1);
    setPick(null);
    setI(i + 1);
  };

  const question = e.kind === 'cube' ? (e.action === 'take' || e.action === 'pass' ? 'Take or pass?' : 'Double or not?') : `Which play is better with ${m!.dice[0]}-${m!.dice[1]}?`;

  return (
    <div class="blog">
      {header}
      <div class="boardwrap bl-board">
        <Board
          mirror={profile.bearOff === 'left'}
          pos={e.start}
          movable={[]}
          selected={null}
          dests={[]}
          dice={m ? { owner: 0, values, used: values.map(() => false), still: true } : null}
          cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
          flight={null}
          plays={m && revealed ? [{ start: e.start, moves: m.best, kind: 'best' as const }, { start: e.start, moves: m.played, kind: 'played' as const }] : []}
          marks={m && revealed ? pointsOf(m.best) : []}
          onTap={noop}
          onDragStart={noop}
          onDrop={noop}
        />
      </div>

      <section class="bl-panel" aria-label="Question">
        {!revealed ? (
          <>
            <p class="dr-q">{question}</p>
            <div class="dr-opts">
              {shown.map((t, k) => (
                <button class="secondary" onClick={() => setPick(k as 0 | 1)}>
                  {t}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <p class={`verdict ${right ? 'best' : 'blunder'}`}>
              <b>{right ? 'Right' : 'Not this time'}</b> The better play is <span class="mv">{m ? show(m.best) : best}</span>
              {!right && (
                <small>
                  You played {m ? show(m.played) : mine} and lost {e.loss.toFixed(3)}. {m ? m.why.replace(/^Why: /, '') : e.why}
                </small>
              )}
              {right && <small>{m ? m.why.replace(/^Why: /, '') : e.why}</small>}
            </p>
            {(m ?? e).more && (m ?? e).more!.length > 0 && (
              <details class="why-more">
                <summary>{(m ?? e).theme ? `${(m ?? e).theme}: the numbers` : 'The numbers'}</summary>
                <WhyDetails more={(m ?? e).more!} />
              </details>
            )}
            <nav class="actions dr-grade" aria-label="How did it feel">
              {right ? (
                GRADES.map(({ g, label }) => (
                  <button class={g === 'good' ? 'primary' : 'secondary'} onClick={() => finish(g)}>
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
          </>
        )}
      </section>
    </div>
  );
}
