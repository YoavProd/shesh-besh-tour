import { useMemo } from 'preact/hooks';
import { COACH_MIN, coachNotes, gamesToNotes, HabitStat, WINDOW } from '../coach';
import type { Profile } from '../economy';
import { IconBulb, IconChevronLeft } from './icons';

const minus = (x: number) => `−${x.toFixed(2)}`;
const per10 = (x: number) => (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

/** The trend as an arrow and a word (never colour alone). Down means fewer: improving. */
function Trend({ s }: { s: HabitStat }) {
  if (!s.trend) return null;
  const text = s.trend === 'down' ? 'Improving' : s.trend === 'up' ? 'More often' : 'Steady';
  const arrow = s.trend === 'down' ? '↓' : s.trend === 'up' ? '↑' : '→';
  return (
    <span class={`co-trend ${s.trend}`} title={`${per10(s.before!)} → ${per10(s.now)} per 10 games`}>
      <span aria-hidden="true">{arrow}</span> {text}
    </span>
  );
}

/**
 * Coach's notes (TL-13): the player's three costliest habits from the blunder log, each with a one-tap drill of
 * exactly those positions and a lesson when one exists. Free and offline, like everything that helps you improve.
 */
export function Coach({ profile, onExit, onDrill, onLesson }: { profile: Profile; onExit: () => void; onDrill: (ids: string[]) => void; onLesson: (id: string) => void }) {
  const notes = useMemo(() => coachNotes(profile.blunders, profile.history.map((h) => h.at)), [profile.blunders, profile.history]);
  const mistakes = profile.blunders.length;
  const top = notes.habits.slice(0, 3);
  const max = top[0]?.loss || 1;

  const header = (
    <header class="topbar">
      <button class="icon" aria-label="Close coach's notes" onClick={onExit}>
        <IconChevronLeft size={22} />
      </button>
      <h1 class="co-title">Coach's notes</h1>
      {mistakes >= COACH_MIN && <span class="co-window">{notes.games >= WINDOW ? `last ${WINDOW} games` : `${notes.games} ${notes.games === 1 ? 'game' : 'games'}`}</span>}
    </header>
  );

  if (mistakes < COACH_MIN || !top.length) {
    const n = gamesToNotes(mistakes);
    return (
      <div class="blog co-page">
        {header}
        <div class="bl-empty">
          <span class="bl-crest" aria-hidden="true">
            <IconBulb size={22} />
          </span>
          <h2>Not enough games yet</h2>
          <p>
            {mistakes < COACH_MIN
              ? `Your coach needs about ${COACH_MIN} logged mistakes to spot a pattern; you have ${mistakes}. Play ${n} more training ${n === 1 ? 'game' : 'games'} (about 2 mistakes each).`
              : 'Your logged mistakes show no clear habit yet. Play a few more training games.'}
          </p>
          <button class="primary" onClick={onExit}>
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div class="blog co-page">
      {header}
      <div class="co-body">
        <section class="co-card" aria-label="Your costliest habits">
          <p class="co-lead">Your {top.length === 3 ? 'three' : top.length === 2 ? 'two' : ''} costliest {top.length === 1 ? 'habit' : 'habits'}, from the blunder log</p>
          <ol class="co-list">
            {top.map((s, k) => (
              <li class="co-habit" style={`--k:${k}`}>
                <div class="co-head">
                  <h2>{s.habit.name}</h2>
                  <span class="co-num" aria-label={`${s.count} times, ${s.loss.toFixed(2)} equity lost`}>
                    {s.count}× · {minus(s.loss)}
                  </span>
                </div>
                <span class="co-bar" aria-hidden="true">
                  <i style={`--w:${Math.max(0.04, s.loss / max)}`} />
                </span>
                <p class="co-meaning">
                  {s.habit.meaning} <Trend s={s} />
                </p>
                <div class="co-actions">
                  <button class="primary" onClick={() => onDrill(s.ids)}>
                    Drill {s.ids.length === 1 ? 'this one' : `these ${s.ids.length}`}
                  </button>
                  {s.habit.lesson && (
                    <button class="secondary" onClick={() => onLesson(s.habit.lesson!.id)}>
                      Lesson: {s.habit.lesson.name}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
        {notes.better ? (
          <section class="co-card co-better" aria-label="Getting better">
            <span class="co-better-text">
              <strong>Getting better</strong>
              <small>
                {notes.better.stat.habit.short} {notes.better.stat.now ? `is down from ${per10(notes.better.stat.before!)} to ${per10(notes.better.stat.now)}` : `went from ${per10(notes.better.stat.before!)} to none`} per 10 games
              </small>
            </span>
            <span class="co-better-pct">
              <span aria-hidden="true">↓</span> {notes.better.pct}%
            </span>
          </section>
        ) : (
          notes.earlier === 0 && <p class="co-foot fine">Trends show once you have played more than {WINDOW} games: each window is compared with the one before.</p>
        )}
      </div>
    </div>
  );
}
