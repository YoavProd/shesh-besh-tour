import type { JSX } from 'preact';
import type { Player, Position } from '../engine/board';
import type { Profile } from '../economy';
import { parseItem } from '../lessons/grade';
import { bestWeek, dateKey, difficultyText, puzzleFor, solvedThisWeek, weekKeys } from '../puzzles/daily';
import type { Puzzle } from '../puzzles/types';
import { IconCheck } from './icons';

// Mini board geometry (SVG units): 12 points a side, a bar in the middle.
const M = 6;
const CW = 18;
const BAR = 12;
const PH = 58;
const MIDH = 10;
const R = 8;
const W = 2 * M + 12 * CW + BAR;
const H = 2 * M + 2 * PH + MIDH;

/** Left edge of column c (0..11, left to right), the bar between 5 and 6. */
const colX = (c: number, flip: boolean) => {
  const x = M + c * CW + (c >= 6 ? BAR : 0);
  return flip ? W - x - CW : x;
};
/** Absolute index 0..11 = bottom row right to left, 12..23 = top row left to right (the same as Board.tsx). */
const geom = (i: number, flip: boolean) => (i >= 12 ? { top: true, x: colX(i - 12, flip) } : { top: false, x: colX(11 - i, flip) });

/** A small, read-only picture of a position for the lobby card: points, checkers (with a count past five) and the bar. */
export function MiniBoard({ pos, mirror }: { pos: Position; mirror: boolean }) {
  const pieces: JSX.Element[] = [];
  const stack = (owner: Player, cx: number, top: boolean, n: number, room: number) => {
    const shown = Math.min(n, 5);
    const step = shown > 1 ? Math.min(2 * R, (room - 2 * R) / (shown - 1)) : 0;
    for (let k = 0; k < shown; k++) {
      const cy = top ? M + R + k * step : H - M - R - k * step;
      pieces.push(<circle class={`mb-c mb-p${owner}`} cx={cx} cy={cy} r={R - 0.6} />);
    }
    if (n > 5) {
      const cy = top ? M + R + (shown - 1) * step : H - M - R - (shown - 1) * step;
      pieces.push(
        <text class={`mb-n mb-n${owner}`} x={cx} y={cy + 3.4}>
          {n}
        </text>,
      );
    }
  };
  for (let i = 0; i < 24; i++) {
    const n = pos.points[i];
    if (!n) continue;
    const { top, x } = geom(i, mirror);
    stack(n > 0 ? 0 : 1, x + CW / 2, top, Math.abs(n), PH);
  }
  const barX = mirror ? W - (M + 6 * CW) - BAR / 2 : M + 6 * CW + BAR / 2;
  // On the bar, as on the big board: yours just below the middle, theirs just above, stacking outwards.
  for (const owner of [0, 1] as Player[])
    for (let k = 0; k < Math.min(pos.bar[owner], 3); k++)
      pieces.push(<circle class={`mb-c mb-p${owner}`} cx={barX} cy={H / 2 + (owner === 0 ? 1 : -1) * (R + 1 + k * 2 * R)} r={R - 0.6} />);
  return (
    <svg class="mini-board" viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden="true" focusable="false">
      <rect class="mb-frame" width={W} height={H} rx="6" />
      <rect class="mb-felt" x={M} y={M} width={W - 2 * M} height={H - 2 * M} rx="2" />
      <rect class="mb-bar" x={mirror ? W - M - 6 * CW - BAR : M + 6 * CW} y={M} width={BAR} height={H - 2 * M} />
      {Array.from({ length: 24 }, (_, i) => {
        const { top, x } = geom(i, mirror);
        const y0 = top ? M : H - M;
        const y1 = top ? M + PH : H - M - PH;
        return <path class={`mb-pt ${i % 2 ? 'b' : 'a'}`} d={`M${x + 1} ${y0}L${x + CW / 2} ${y1}L${x + CW - 1} ${y0}Z`} />;
      })}
      {pieces}
    </svg>
  );
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The question in a few words, as it reads on the card. */
export function promptOf(p: Puzzle): string {
  const s = parseItem(p);
  if (p.kind === 'cube') return s.doubled ? 'Your opponent doubles. Take or pass?' : 'Your turn, cube in the middle. Double?';
  const [a, b] = s.dice!;
  return `Your roll: ${Math.max(a, b)}-${Math.min(a, b)}. Find the best play.`;
}

/** The question in a couple of words, for the compact card. */
function shortPromptOf(p: Puzzle): string {
  const s = parseItem(p);
  if (p.kind === 'cube') return s.doubled ? 'Take or pass?' : 'Double or play on?';
  const [a, b] = s.dice!;
  return `${Math.max(a, b)}-${Math.min(a, b)} to play`;
}

/** "Today" on the Play tab: one quiet row. A small board, the question, the week as seven dots, and Solve.
 *  Nothing to lose by missing a day. */
export function TodayCard({ profile, onSolve }: { profile: Profile; onSolve: (key: string) => void }) {
  const now = new Date();
  const key = dateKey(now);
  const pz = puzzleFor(now);
  const s = parseItem(pz);
  const daily = profile.daily ?? {};
  const result = daily[key];
  const week = solvedThisWeek(daily, now);
  const best = Math.max(bestWeek(daily), week);
  const keys = weekKeys(now);
  const open = () => onSolve(key);
  const line = result === 'solved' ? 'Solved' : result ? 'Tried today' : shortPromptOf(pz);
  return (
    <section class={`today${result ? ` is-${result}` : ''}`} aria-labelledby="today-h">
      <button class="today-board" onClick={open} aria-label={`Open the puzzle: ${promptOf(pz)}`} tabIndex={-1}>
        <MiniBoard pos={s.pos} mirror={profile.bearOff === 'left'} />
      </button>
      <div class="today-side">
        <h2 id="today-h">Daily puzzle</h2>
        <p class={`today-q${result ? ` ${result}` : ''}`}>
          {result === 'solved' && <IconCheck size={13} />}
          {line}
        </p>
        <ol class="week-dots" aria-label={`This week: ${week} solved, best week ${best}. Today: ${pz.theme}, ${difficultyText(pz)}`}>
          {keys.map((k, i) => (
            <li
              class={`${daily[k] ?? ''}${k === key ? ' now' : ''}`}
              style={`--i:${i}`}
              aria-label={`${DAY_NAMES[i]}: ${daily[k] === 'solved' ? 'solved' : daily[k] === 'missed' ? 'tried' : k > key ? 'to come' : 'no puzzle'}`}
            />
          ))}
        </ol>
      </div>
      <button class={`today-go ${result ? 'secondary' : 'primary'}`} onClick={open}>
        {result ? 'Again' : 'Solve'}
      </button>
    </section>
  );
}
