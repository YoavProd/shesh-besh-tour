import { allHome, own, Position } from './engine/board';
import { features, playResult } from './explain';
import { hasContact, type LogEntry } from './blunderLog';
import { PER_GAME } from './drill';

/**
 * Coach's notes (TL-13): the blunder log turned into the player's costliest habits, in plain words.
 *
 * Every logged mistake maps to exactly one habit, worked out from the stored position and the two plays (no English
 * text is parsed). Habits are then counted over the player's last games, with a trend against the games before.
 */
export type HabitId =
  | 'missed-hit'
  | 'loose-hit-home'
  | 'risky-hit'
  | 'broke-point'
  | 'missed-point'
  | 'extra-blot'
  | 'race-waste'
  | 'bearoff-contact'
  | 'missed-double'
  | 'wrong-double'
  | 'wrong-take'
  | 'wrong-pass'
  | 'other';

export interface Habit {
  id: HabitId;
  /** Short plain name, e.g. "Passing up a loose hit at home". */
  name: string;
  /** One line of plain English: what the habit is and why it costs. */
  meaning: string;
  /** A lesson that teaches the fix, if one exists. */
  lesson?: { id: string; name: string };
  /** How the "getting better" row names it: "Missing hits is down ...". */
  short: string;
}

export const HABITS: Record<HabitId, Habit> = {
  'missed-hit': {
    id: 'missed-hit',
    name: 'Missing a hit',
    meaning: 'A hit was there and you passed it up. Sending a checker back costs them pips and a whole turn.',
    lesson: { id: 'blitz', name: 'The blitz' },
    short: 'Missing hits',
  },
  'loose-hit-home': {
    id: 'loose-hit-home',
    name: 'Passing up a loose hit at home',
    meaning: 'You played safe when hitting in your home board would have taken half their next roll.',
    lesson: { id: 'adv-return-shots', name: 'Loose hits' },
    short: 'Passing up loose hits',
  },
  'risky-hit': {
    id: 'risky-hit',
    name: 'Hitting when it costs too much',
    meaning: 'The hit looked strong, but it left you open to too many return shots. Sometimes the quiet play is better.',
    lesson: { id: 'adv-return-shots', name: 'Return shots' },
    short: 'Risky hits',
  },
  'broke-point': {
    id: 'broke-point',
    name: 'Giving up a key point',
    meaning: 'Your 4, 5, 6 and bar points (and an anchor in their board) are your best blocks. Keeping them usually beats a flashy move.',
    lesson: { id: 'priming', name: 'Priming' },
    short: 'Giving up key points',
  },
  'missed-point': {
    id: 'missed-point',
    name: 'Missing a point-making play',
    meaning: 'You could have made a new point and did something else. Points block them and keep your checkers safe.',
    lesson: { id: 'priming', name: 'Priming' },
    short: 'Missing points',
  },
  'extra-blot': {
    id: 'extra-blot',
    name: 'Leaving an extra blot',
    meaning: 'Your play left more lone checkers where they can be hit than the better one did.',
    lesson: { id: 'safe-plays', name: 'Safe plays' },
    short: 'Extra blots',
  },
  'race-waste': {
    id: 'race-waste',
    name: 'Wasting pips in the race',
    meaning: 'Once nobody can hit, every pip counts. Stacking deep or leaving gaps makes you miss later. Fill the gaps first.',
    lesson: { id: 'race-pip-count', name: 'Race' },
    short: 'Wasting pips in the race',
  },
  'bearoff-contact': {
    id: 'bearoff-contact',
    name: 'Bearing off into a shot',
    meaning: 'Bearing off while they still hold a point: clear from the back and avoid leaving a blot they can hit.',
    lesson: { id: 'bear-off-safe', name: 'Bearing off' },
    short: 'Bear-off slips',
  },
  'missed-double': {
    id: 'missed-double',
    name: 'Holding the cube too long',
    meaning: 'You were strong enough to double and did not. Waiting can lose your market: next turn they would pass.',
    lesson: { id: 'cube-doubling', name: 'When to double' },
    short: 'Missed doubles',
  },
  'wrong-double': {
    id: 'wrong-double',
    name: 'Doubling too early',
    meaning: 'You doubled before your lead was big enough, which handed them the cube for nothing.',
    lesson: { id: 'cube-doubling', name: 'When to double' },
    short: 'Early doubles',
  },
  'wrong-take': {
    id: 'wrong-take',
    name: 'Taking a double you should pass',
    meaning: 'You took with less than about a 25% chance. Passing would have cost less.',
    lesson: { id: 'cube-take-point', name: 'Take point' },
    short: 'Wrong takes',
  },
  'wrong-pass': {
    id: 'wrong-pass',
    name: 'Passing a double you could take',
    meaning: 'You gave up the game when you had enough chances to play on for double the stake.',
    lesson: { id: 'cube-take-point', name: 'Take point' },
    short: 'Wrong passes',
  },
  other: {
    id: 'other',
    name: 'Other slips',
    meaning: 'Mistakes with no single clear pattern: the engine prefers where the checkers end up.',
    short: 'Other slips',
  },
};

/** Points that block best: your 4, 5, 6 and bar points, and the anchors on their 4 and 5 points. */
const KEY_POINTS = [4, 5, 6, 7, 20, 21];

/** Your lone checkers on pip 17 or lower (losing one costs 8+ pips). */
const costlyBlots = (p: Position) => {
  let n = 0;
  for (let q = 1; q <= 17; q++) if (own(p, 0, q) === 1) n++;
  return n;
};
const hits = (moves: { hit: boolean }[]) => moves.filter((m) => m.hit).length;

/** The one habit a logged mistake shows. Checker plays are judged from player 0's side, on the stored position. */
export function habitOf(l: LogEntry): HabitId {
  const e = l.entry;
  if (e.kind === 'cube') {
    switch (e.label) {
      case 'Missed double':
        return 'missed-double';
      case 'Wrong double':
        return 'wrong-double';
      case 'Wrong take':
        return 'wrong-take';
      case 'Wrong pass':
        return 'wrong-pass';
    }
    return e.action === 'no double' ? 'missed-double' : e.action === 'double' ? 'wrong-double' : e.action === 'take' ? 'wrong-take' : 'wrong-pass';
  }
  if (!e.played?.length || !e.best?.length) return 'other';
  const start = e.start;
  const contact = hasContact(start);
  if (allHome(start, 0)) return contact ? 'bearoff-contact' : 'race-waste';
  if (!contact) return 'race-waste';

  let played: Position, best: Position;
  try {
    played = playResult(start, e.played);
    best = playResult(start, e.best);
  } catch {
    return 'other';
  }
  const fs = features(start, 0, false);
  const fp = features(played, 0, false);
  const fb = features(best, 0, false);

  const hb = hits(e.best);
  const hp = hits(e.played);
  if (hb > hp) {
    // A loose hit at home: the better play hits inside your board and leaves the hitter alone there.
    const loose = e.best.some((m) => m.hit && m.to >= 1 && m.to <= 6 && own(best, 0, m.to) === 1);
    return loose ? 'loose-hit-home' : 'missed-hit';
  }
  if (hp > hb) return 'risky-hit';
  if (KEY_POINTS.some((q) => fs.made.includes(q) && fb.made.includes(q) && !fp.made.includes(q))) return 'broke-point';
  if (fb.made.some((q) => !fs.made.includes(q) && !fp.made.includes(q))) return 'missed-point';
  if (costlyBlots(played) > costlyBlots(best)) return 'extra-blot';
  return 'other';
}

/** Games in a window. */
export const WINDOW = 30;
/** Below this many logged mistakes the notes would be guesswork. */
export const COACH_MIN = 20;
/** A trend needs this many occurrences in the earlier window to mean anything. */
const TREND_MIN = 3;

export interface HabitStat {
  habit: Habit;
  /** Occurrences in the current window (a decision seen in 3 games counts 3). */
  count: number;
  /** Equity lost to it in the current window. */
  loss: number;
  /** Distinct logged decisions behind it, worst first: what "Drill these N" plays. */
  ids: string[];
  /** Occurrences per 10 games, now and in the window before (null without one). */
  now: number;
  before: number | null;
  /** 'down' = fewer than before (improving). */
  trend: 'down' | 'up' | 'flat' | null;
}

export interface CoachNotes {
  /** Games in the current window. */
  games: number;
  /** Games in the window before it (0 = no trend yet). */
  earlier: number;
  /** Habits by equity lost, costliest first ('other' left out). */
  habits: HabitStat[];
  /** The habit that dropped the most against the earlier window, if any did. */
  better: { stat: HabitStat; pct: number } | null;
}

/**
 * Count habits over the last `window` games (all of them when there are fewer). `extraGames` are game ids known
 * to have been played (e.g. past games with no logged mistake) so clean games count in the rate too.
 */
export function coachNotes(log: LogEntry[], extraGames: number[] = [], window = WINDOW): CoachNotes {
  const all = new Set<number>(extraGames);
  for (const l of log) for (const g of l.seenIn) all.add(g);
  const ordered = [...all].sort((a, b) => b - a);
  const cur = new Set(ordered.slice(0, window));
  const prev = new Set(ordered.slice(window, window * 2));
  const games = cur.size;
  const earlier = prev.size;

  const acc = new Map<HabitId, { count: number; loss: number; before: number; entries: LogEntry[] }>();
  for (const l of log) {
    const n = l.seenIn.filter((g) => cur.has(g)).length;
    const p = l.seenIn.filter((g) => prev.has(g)).length;
    if (!n && !p) continue;
    const id = habitOf(l);
    const a = acc.get(id) ?? { count: 0, loss: 0, before: 0, entries: [] };
    a.count += n;
    a.loss += n * l.entry.loss;
    a.before += p;
    if (n) a.entries.push(l);
    acc.set(id, a);
  }

  const per10 = (n: number, g: number) => (g ? (n * 10) / g : 0);
  const stats: HabitStat[] = [...acc]
    .filter(([id]) => id !== 'other')
    .map(([id, a]) => {
      const now = per10(a.count, games);
      const before = earlier ? per10(a.before, earlier) : null;
      const trend = before === null || a.before < TREND_MIN ? null : now < before * 0.85 ? 'down' : now > before * 1.15 ? 'up' : 'flat';
      return {
        habit: HABITS[id],
        count: a.count,
        loss: a.loss,
        ids: a.entries.sort((x, y) => y.entry.loss - x.entry.loss).map((x) => x.id),
        now,
        before,
        trend,
      } as HabitStat;
    });

  const habits = stats.filter((s) => s.count > 0).sort((a, b) => b.loss - a.loss || b.count - a.count);
  let better: CoachNotes['better'] = null;
  for (const s of stats) {
    if (s.trend !== 'down' || !s.before) continue;
    const pct = Math.round((100 * (s.before - s.now)) / s.before);
    if (!better || pct > better.pct) better = { stat: s, pct };
  }
  return { games, earlier, habits, better };
}

/** How many more games (about PER_GAME mistakes each) until the notes open. */
export const gamesToNotes = (mistakes: number) => Math.max(1, Math.ceil((COACH_MIN - mistakes) / PER_GAME));
