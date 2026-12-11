import { useState } from 'preact/hooks';
import type { Profile } from '../economy';
import { difficultyText, puzzleFor, recordDay } from '../puzzles/daily';
import { IconChevronLeft } from './icons';
import { Quiz } from './Lesson';

/**
 * Solve the puzzle of the day for `day` (a local date key, fixed when the puzzle was opened, so an answer just
 * after midnight still counts for the day it was shown). It is the lesson quiz: play the move on the board,
 * GNU Backgammon grades it at 2-ply, and the answer comes with the best play and why. The first attempt is
 * recorded; "Try again" replays it for fun and changes nothing.
 */
export function PuzzleScreen({ day, profile, update, onExit }: { day: string; profile: Profile; update: (f: (p: Profile) => Profile) => Profile | void; onExit: () => void }) {
  const [y, m, d] = day.split('-').map(Number);
  const pz = puzzleFor(new Date(y, m - 1, d));
  const [round, setRound] = useState(0);
  // Already answered when opened, or a retry: practice, the record stays as it was.
  const [answered] = useState(() => !!profile.daily?.[day]);
  const header = (
    <header class="topbar">
      <button class="icon" aria-label="Back to the lobby" onClick={onExit}>
        <IconChevronLeft size={22} />
      </button>
      <div class="ctx ls-title">Puzzle of the day</div>
    </header>
  );
  return (
    <Quiz
      key={round}
      item={pz}
      profile={profile}
      header={header}
      count={`${pz.theme} · ${difficultyText(pz)}${answered || round > 0 ? ' · practice' : ''}`}
      nextText="Done"
      panelName="Puzzle of the day"
      onAnswer={(r) => update((p) => (p.daily?.[day] ? p : { ...p, daily: recordDay(p.daily ?? {}, day, r === 'right' ? 'solved' : 'missed') }))}
      onNext={onExit}
      onRetry={() => setRound(round + 1)}
    />
  );
}
