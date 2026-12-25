/** Small pieces shared by The Table's screens. */
import type { ComponentChildren } from 'preact';
import { BOTS, type Bot } from '../../economy';
import type { DayKey } from '../../table/types';

/** 'YYYY-MM-DD' → "Thu 18 Dec" (parsed as a local date, so it never slips a day). */
export function dayLabel(day: DayKey, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  const parts = new Intl.DateTimeFormat('en-GB', opts).formatToParts(new Date(y, m - 1, d));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return [get('weekday'), get('day'), get('month'), get('year')].filter(Boolean).join(' ');
}

/** A timestamp → "08:12" (24h, local). */
export const timeLabel = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** "Won +2" / "Lost −1". */
export const resultLabel = (won: boolean, points: number, resigned?: boolean) => `${resigned ? 'Resigned' : won ? 'Won' : 'Lost'} ${won ? '+' : '−'}${Math.abs(points)}`;

/** "1 move" / "12 moves". */
export const movesLabel = (n: number) => `${n} ${n === 1 ? 'move' : 'moves'}`;

/** The House bot for a day's houseId (a stand-in if the id is unknown). */
export const houseOf = (id: string): Bot => BOTS.find((b) => b.id === id) ?? { id, name: 'The House', initial: 'H', level: 1, line: '' };

/** First letter of a name, for the ivory monogram. */
export const initialOf = (name: string) => (name.trim().charAt(0) || '?').toUpperCase();

/** A player's monogram: an ivory checker (the House is the ebony one, the app's usual bot avatar). */
export function PlayerMark({ name, you = false, small = false }: { name: string; you?: boolean; small?: boolean }) {
  return (
    <span class={`avatar tb-pmark${you ? ' you' : ''}${small ? ' small' : ''}`} aria-hidden="true">
      {initialOf(name)}
    </span>
  );
}

/** A wax-sealed envelope: someone played, but you haven't, so their score stays closed. */
export function Seal() {
  return (
    <svg class="tb-seal" width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" focusable="false">
      <rect x="1" y="2" width="18" height="12" rx="2" />
      <path d="M1.8 3l8.2 6 8.2-6" />
      <circle cx="10" cy="9" r="3" />
    </svg>
  );
}

/** One row on the table's seat list. */
export function Seat({ name, you, done, children }: { name: string; you: boolean; done: boolean; children: ComponentChildren }) {
  return (
    <li class={`tb-seat${you ? ' you' : ''}${done ? ' done' : ''}`}>
      <PlayerMark name={name} you={you} />
      <span class="tb-seat-name">
        <bdi>{name}</bdi>
        {you && <em class="tb-you">You</em>}
      </span>
      {children}
    </li>
  );
}
