import type { LogEntry } from './blunderLog';

/**
 * Spaced repetition for your own mistakes (TL-2). Each logged decision is a card; the scheduler is a small
 * FSRS-flavoured stand-in: a stability (days) that grows on success, shrinks on a lapse, and an ease per card.
 */
export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface Card {
  /** When it is next due (ms since epoch). */
  due: number;
  /** Days until the next review after the last one. */
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
}

export type Deck = Record<string, Card>;

export const DAY = 24 * 3600 * 1000;
const RETRY = 10 * 60 * 1000;

export const newCard = (now: number): Card => ({ due: now, interval: 0, ease: 2.3, reps: 0, lapses: 0 });

/** The next interval in days (0 = again in ten minutes) for a card and a grade. */
export function nextInterval(c: Card, g: Grade): number {
  if (g === 'again') return 0;
  if (c.reps === 0) return g === 'hard' ? 1 : g === 'good' ? 2 : 5;
  const base = Math.max(c.interval, 1);
  const f = g === 'hard' ? 1.2 : g === 'good' ? c.ease : c.ease * 1.5;
  return Math.round(base * f * 10) / 10;
}

export function grade(c: Card, g: Grade, now: number): Card {
  const interval = nextInterval(c, g);
  const ease = Math.min(3, Math.max(1.3, c.ease + (g === 'again' ? -0.2 : g === 'hard' ? -0.1 : g === 'easy' ? 0.1 : 0)));
  return {
    due: now + (g === 'again' ? RETRY : interval * DAY),
    interval,
    ease,
    reps: g === 'again' ? 0 : c.reps + 1,
    lapses: c.lapses + (g === 'again' ? 1 : 0),
  };
}

/** The drill stays locked until the log holds this many drillable mistakes. */
export const DRILL_MIN = 10;
const drillable = (l: LogEntry) => l.entry.loss >= 0.08;
export const drillCount = (log: LogEntry[]) => log.filter(drillable).length;

/** A training game yields about two drillable mistakes, so 5 games fill the drill. */
export const PER_GAME = 2;
export const gamesToUnlock = (count: number) => Math.max(1, Math.ceil((DRILL_MIN - count) / PER_GAME));
export const unlockText = (count: number) => {
  const n = gamesToUnlock(count);
  return `Play ${n} more training ${n === 1 ? 'game' : 'games'} to unlock`;
};

/** Cards to drill now: due ones (new cards count as due), most overdue first, then the worst mistake. */
export function dueNow(log: LogEntry[], deck: Deck, now: number, include: (l: LogEntry) => boolean = (l) => l.entry.loss >= 0.08): LogEntry[] {
  return log
    .filter((l) => include(l) && (deck[l.id]?.due ?? 0) <= now)
    .sort((a, b) => (deck[a.id]?.due ?? 0) - (deck[b.id]?.due ?? 0) || b.entry.loss - a.entry.loss);
}

/** UX-17 "Drill misses": every drillable mistake seen in these games, worst first, due or not. */
export const gameMisses = (log: LogEntry[], games: number[]): LogEntry[] =>
  log.filter((l) => drillable(l) && l.seenIn.some((g) => games.includes(g))).sort((a, b) => b.entry.loss - a.entry.loss);

/** When the next card is due, or null when nothing is scheduled. */
export function nextDue(log: LogEntry[], deck: Deck, include: (l: LogEntry) => boolean = (l) => l.entry.loss >= 0.08): number | null {
  const times = log.filter((l) => include(l) && deck[l.id]).map((l) => deck[l.id].due);
  return times.length ? Math.min(...times) : null;
}

/** "10 min", "2 days": how a scheduled interval reads on the grade buttons. */
export const intervalText = (days: number): string => (days === 0 ? '10 min' : days < 1 ? `${Math.round(days * 24)} h` : days === 1 ? '1 day' : days < 30 ? `${Math.round(days)} days` : `${Math.round(days / 30)} mo`);
