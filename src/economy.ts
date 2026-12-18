import type { GameSpeed } from './gameSpeed';
import type { Deck } from './drill';
import type { Level } from './bots';
import { initialPosition, Move, Player, Position } from './engine/board';
import { DEFAULT_MET, MetId } from './engine/met';
import { DICE_VERSION, makeSeed } from './engine/dice';
import type { RollEntry } from './dice-stats';
import { Cube, MatchState, newCube, newMatch } from './engine/game';
import type { LastReview, ReviewEntry } from './review';
import { migrateHistory, withoutHistory } from './history';
import { seedPrLog, type GameSum } from './prStats';
import { LogEntry, logGame } from './blunderLog';
import type { LessonProgress } from './lessons/types';
import type { Daily } from './puzzles/daily';
import type { DayKey } from './table/types';

// ---- catalogue ---------------------------------------------------------

export interface Bot {
  id: string;
  name: string;
  /** Monogram for the avatar: first letter of the last word ("The Ghost" -> "G"). */
  initial: string;
  level: Level;
  line: string;
  takesAll?: boolean;
}

const bot = (level: Level, name: string, line: string, takesAll = false): Bot => ({
  id: name.toLowerCase().replace(/\W+/g, '-'),
  name,
  initial: name.split(' ').pop()![0],
  level,
  line,
  takesAll,
});

export const BOTS: Bot[] = [
  bot(1, 'Rosa', 'I just like the clicky sound of the dice.'),
  bot(1, 'Benny', "Is it my turn? It's always my turn."),
  bot(1, 'Noa', 'I count pips on my fingers.'),
  bot(1, 'Gil', 'Doubles are lucky, right?'),
  bot(2, 'Moshe', 'Moshe never drops a double.', true),
  bot(2, 'Dana', 'I play the café circuit on Fridays.'),
  bot(2, 'Omar', "Three coffees in. Let's go."),
  bot(2, 'Yael', 'I read a book about this once.'),
  bot(3, 'Viktor', 'Blots are just invitations.'),
  bot(3, 'Leila', "I don't bluff. I just double."),
  bot(3, 'Marco', 'The dice owe me.'),
  bot(3, 'Tamar', 'Cold math, warm coffee.'),
  bot(4, 'Sensei Hiro', 'Every checker has a purpose.'),
  bot(4, 'The Professor', "I've computed your next three moves."),
  bot(4, 'Zohar', 'Undefeated in Jaffa since 1987.'),
  bot(4, 'Ada', 'Probability is my love language.'),
  bot(4, 'Old Nissim', 'I learned on a board my grandfather carved.'),
  bot(4, 'Mira', 'Chess was too easy.'),
  bot(4, 'The Ghost', 'You never see my moves coming.'),
  bot(4, 'Lady Luck', 'Skill? Never heard of her.'),
];

export const botById = (id: string) => BOTS.find((b) => b.id === id)!;
export const LEVEL_NAMES = ['', 'Rookie', 'Regular', 'Shark', 'Grandmaster'];

export interface Table {
  id: string;
  name: string;
  stake: number;
  level: Level;
  unlock: number;
}

export const TABLES: Table[] = [
  { id: 'cafe', name: 'Café', stake: 10, level: 1, unlock: 0 },
  { id: 'club', name: 'Club', stake: 50, level: 2, unlock: 2000 },
  { id: 'casino', name: 'Casino', stake: 250, level: 3, unlock: 10000 },
  { id: 'high', name: 'High Roller', stake: 1000, level: 4, unlock: 50000 },
];

export interface Tier {
  id: string;
  name: string;
  fee: number;
  length: number;
  levels: Level[];
}

export const TIERS: Tier[] = [
  { id: 'local', name: 'Local Cup', fee: 100, length: 3, levels: [1, 2] },
  { id: 'national', name: 'National', fee: 1000, length: 5, levels: [2, 3] },
  { id: 'world', name: 'World Open', fee: 10000, length: 7, levels: [3, 4] },
  { id: 'legends', name: 'Legends', fee: 50000, length: 7, levels: [4] },
];

/** Pool = 8 entry fees. Winner takes 70%, runner-up 30%. */
export const prizes = (t: Tier) => ({ first: t.fee * 8 * 0.7, second: t.fee * 8 * 0.3 });

export type ItemKind = 'board' | 'checkers' | 'dice';
export interface Item {
  id: string;
  kind: ItemKind;
  name: string;
  price: number;
}

// Ids stay as first shipped (saved profiles own and equip them by id); names can change.
export const ITEMS: Item[] = [
  { id: 'board-classic', kind: 'board', name: 'Cedar', price: 0 },
  { id: 'board-night', kind: 'board', name: 'Midnight', price: 1500 },
  { id: 'board-marble', kind: 'board', name: 'Marble', price: 4000 },
  { id: 'board-ocean', kind: 'board', name: 'Walnut', price: 8000 },
  { id: 'board-royal', kind: 'board', name: 'Oxblood', price: 25000 },
  { id: 'checkers-classic', kind: 'checkers', name: 'Ivory & Ebony', price: 0 },
  { id: 'checkers-gold', kind: 'checkers', name: 'Gold & Onyx', price: 3000 },
  { id: 'checkers-ruby', kind: 'checkers', name: 'Pearl & Ruby', price: 6000 },
  { id: 'checkers-neon', kind: 'checkers', name: 'Lapis & Bone', price: 12000 },
  { id: 'dice-classic', kind: 'dice', name: 'Bone', price: 0 },
  { id: 'dice-red', kind: 'dice', name: 'Casino Red', price: 800 },
  { id: 'dice-black', kind: 'dice', name: 'Obsidian', price: 2000 },
  { id: 'dice-gold', kind: 'dice', name: 'Gilded', price: 10000 },
];

// ---- profile -----------------------------------------------------------

/**
 * 'train' = practice vs a bot level: no coins or stats, free hints, move feedback.
 * 'daily' = The Table's game of the day: everyone plays the same dice vs the same House; no aids, no coins or stats.
 */
export type GameCtx = { type: 'table'; id: string } | { type: 'champ' } | { type: 'train'; level: Level } | { type: 'daily'; day: DayKey };

export interface GameSave {
  ctx: GameCtx;
  botId: string;
  match: MatchState;
  cube: Cube;
  pos: Position;
  toAct: Player;
  /** Dice rolled for the human turn in progress. */
  dice: [number, number] | null;
  /** Steps already made in the human turn in progress (`pos` is the turn's start position). */
  made?: Move[];
  /** A game that hasn't had its opening roll yet. */
  fresh: boolean;
  /** Training: every rated turn so far, for the end-of-game review. */
  review?: ReviewEntry[];
  /** Seed of this game's dice (see engine/dice.ts). */
  seed: string;
  diceVersion: number;
  /** rng() calls consumed so far: a resumed game fast-forwards the generator by this. */
  used: number;
  /** Every roll of the game, in order. */
  rollLog: RollEntry[];
  /** UX-17: equity the bot gave up on each of its rated (unforced) checker plays this game. */
  botLoss?: number[];
  /** In a table match: coins won (positive) or lost so far, settled game by game. */
  matchCoins?: number;
  /** Index in `rollLog` where the current game began (a match keeps one log across its games). */
  rollFrom?: number;
  /** A match's running totals over its finished games, for the final result card. */
  tally?: MatchTally;
}

export interface MatchTally {
  /** Your rated checker loss: [sum, count]. */
  me: [number, number];
  bot: [number, number];
  /** Net luck in points (yours minus the bot's); null once any game couldn't be measured. */
  luck: number | null;
  /** End times of the finished games (their blunder-log ids). */
  games: number[];
  /** Drillable misses so far. */
  misses: number;
  /** Games added up so far (1 when missing). */
  n?: number;
}

/** `seed` is passed to replay an earlier game's dice; otherwise a fresh one is drawn. */
export const newGame = (ctx: GameCtx, botId: string, length: number, seed: string = makeSeed()): GameSave => ({
  ctx,
  botId,
  match: newMatch(length),
  cube: newCube(),
  pos: initialPosition(),
  toAct: 0,
  dice: null,
  fresh: true,
  seed,
  diceVersion: DICE_VERSION,
  used: 0,
  rollLog: [],
});

/** Saves from before verifiable dice have no seed: give them a fresh one (their dice so far can't be reproduced). */
export const withSeed = (g: GameSave | null): GameSave | null =>
  g && typeof g.seed !== 'string' ? { ...g, seed: makeSeed(), diceVersion: DICE_VERSION, used: 0, rollLog: [] } : g;

export interface Champ {
  tier: string;
  /** rounds[0] = the 8 entrants in bracket order ('you' or a bot id); rounds[r+1] = winners of round r. */
  rounds: string[][];
  result: 'playing' | 'out' | 'runnerUp' | 'champion';
}

export interface Stats {
  games: number;
  wins: number;
  gammons: number;
  biggestWin: number;
  /** Lifetime coins won at tables plus championship prizes (not net of stakes or entry fees). Missing in saves from before it was tracked. */
  coinsEarned?: number;
  vsBot: Record<string, [number, number]>;
  titles: Record<string, number>;
}

export interface Profile {
  v: 1;
  coins: number;
  unlocked: string[];
  owned: string[];
  equip: Record<ItemKind, string>;
  stats: Stats;
  lastLoan: number;
  sound: boolean;
  /** How your turn ends: 'auto' plays on once the last die is used; 'confirm' waits for a Confirm tap (Undo until then). */
  commit: 'auto' | 'confirm';
  /** Competition mode: hides every in-game aid (hints, live ratings, tutor, win chance); the review still shows everything after the game. */
  competition: boolean;
  /** With competition mode on, also hide the pip counts (default). */
  hidePips: boolean;
  /** Training match length: 0 = a money game, otherwise first to this many points (1-25). */
  trainLength: number;
  /** Competitive table length: 0 = a single game, otherwise a match to this many points, settled per game at the stake. */
  tableLength?: number;
  /** The last game set up from the lobby, repeated by its Play again button. Missing until the first one. */
  lastSetup?: { kind: 'train'; level: 1 | 2 | 3 | 4 } | { kind: 'table'; id: string };
  /** Training tutor: warn before a play that loses at least this much equity (0 = off); on from doubtful plays by default. */
  tutor: number;
  /** Which side the bear-off tray is on. */
  bearOff: 'right' | 'left';
  /** Text size for the whole app, as a percentage of normal. */
  textSize: 100 | 118 | 136;
  /** Pace of the bot's turn and the dice and checker animations. Missing in older saves (read as normal). */
  gameSpeed: GameSpeed;
  /** Play a finished race (no contact, cube dead) for you, taking the most checkers off each turn. */
  autoFinish: boolean;
  /** Set once auto-finish has been switched on by default for a save that predates it being the default. */
  autoFinishDefaulted?: boolean;
  /** Match equity table the bots use for cube decisions in championship matches. */
  met: MetId;
  tutorialDone: boolean;
  game: GameSave | null;
  champ: Champ | null;
  /** The most recent finished game with rated moves (any mode), kept for review. */
  lastReview: LastReview | null;
  /** The last 10 finished, reviewable games, newest first. Device-local: not part of the cloud copy or backup codes. */
  history: LastReview[];
  /** SH-8: a small error-rate record of every finished game, newest first. Travels with backups and the cloud copy. */
  prLog: GameSum[];
  /** Every mistake from every reviewed game (the blunder log). */
  blunders: LogEntry[];
  /** Spaced-repetition schedule of the blunder log, by log entry id. */
  drill: Deck;
  /** Lesson progress by lesson id. Missing in saves from before the lessons existed. */
  lessons: Record<string, LessonProgress>;
  /** Puzzle of the day: the first attempt's result by local date ("YYYY-MM-DD"). Missing in saves from before it existed. */
  daily: Daily;
}

export const newProfile = (): Profile => ({
  v: 1,
  coins: 1000,
  unlocked: ['cafe', 'local'],
  owned: ITEMS.filter((i) => i.price === 0).map((i) => i.id),
  equip: { board: 'board-classic', checkers: 'checkers-classic', dice: 'dice-classic' },
  stats: { games: 0, wins: 0, gammons: 0, biggestWin: 0, coinsEarned: 0, vsBot: {}, titles: {} },
  lastLoan: 0,
  sound: true,
  commit: 'auto',
  competition: false,
  hidePips: true,
  trainLength: 0,
  tutor: 0.04,
  bearOff: 'right',
  textSize: 100,
  gameSpeed: 'normal',
  autoFinish: true,
  autoFinishDefaulted: true,
  met: DEFAULT_MET,
  tutorialDone: false,
  game: null,
  champ: null,
  lastReview: null,
  history: [],
  prLog: [],
  blunders: [],
  drill: {},
  lessons: {},
  daily: {},
});

/** Change coins (never below 0) and unlock any table the new bankroll reaches. */
export function addCoins(p: Profile, delta: number): Profile {
  const coins = Math.max(0, Math.round(p.coins + delta));
  const unlocked = [...p.unlocked];
  for (const t of TABLES) if (coins >= t.unlock && !unlocked.includes(t.id)) unlocked.push(t.id);
  return { ...p, coins, unlocked };
}

export const LOAN = 500;

/** Coins you need to sit down: one point's stake for a single game; a match can cost at most its length in points. */
export const tableBuyIn = (stake: number, length: number) => stake * Math.max(1, length);

/** Table match lengths offered in the setup sheet (0 = a single game). */
export const TABLE_LENGTHS = [0, 3, 5, 7];
export const canLoan = (p: Profile, now = Date.now()) => p.coins < 50 && !p.game && now - p.lastLoan > 24 * 3600 * 1000;
export const takeLoan = (p: Profile, now = Date.now()): Profile => ({ ...addCoins(p, LOAN), lastLoan: now });

/** Record one finished game (table or championship) in the stats. */
export function recordGame(p: Profile, botId: string, won: boolean, kind: 'single' | 'gammon' | 'backgammon', coinsWon: number): Profile {
  const s = p.stats;
  const vs = s.vsBot[botId] ?? [0, 0];
  return {
    ...p,
    stats: {
      ...s,
      games: s.games + 1,
      wins: s.wins + (won ? 1 : 0),
      gammons: s.gammons + (won && kind !== 'single' ? 1 : 0),
      biggestWin: Math.max(s.biggestWin, coinsWon),
      coinsEarned: (s.coinsEarned ?? 0) + coinsWon,
      vsBot: { ...s.vsBot, [botId]: won ? [vs[0] + 1, vs[1]] : [vs[0], vs[1] + 1] },
    },
  };
}

// ---- championships -----------------------------------------------------

export function enterChamp(p: Profile, tier: Tier, rng = Math.random): Profile {
  const pool = BOTS.filter((b) => tier.levels.includes(b.level)).map((b) => b.id);
  const entrants = ['you'];
  while (entrants.length < 8) {
    const id = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    entrants.push(id);
  }
  // Shuffle so "you" can land anywhere in the bracket.
  for (let i = entrants.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
  }
  return { ...addCoins(p, -tier.fee), champ: { tier: tier.id, rounds: [entrants], result: 'playing' } };
}

export const tierById = (id: string) => TIERS.find((t) => t.id === id)!;

/** Price of one best-move hint: 1× the table stake, or 10% of the championship entry fee. Training is always free. */
export function hintPrice(ctx: GameCtx, champTier: string | undefined): number {
  if (ctx.type === 'train' || ctx.type === 'daily') return 0;
  if (ctx.type === 'table') return TABLES.find((t) => t.id === ctx.id)!.stake;
  return champTier ? tierById(champTier).fee * 0.1 : 0;
}

/** Your opponent in the current round. */
export function champOpponent(c: Champ): string {
  const r = c.rounds[c.rounds.length - 1];
  const i = r.indexOf('you');
  return r[i % 2 ? i - 1 : i + 1];
}

/** Settle your match in the current round; simulates the other matches. */
export function finishChampMatch(p: Profile, won: boolean, rng = Math.random): { profile: Profile; prize: number } {
  const c = p.champ!;
  const tier = tierById(c.tier);
  const round = c.rounds[c.rounds.length - 1];
  const winners: string[] = [];
  for (let i = 0; i < round.length; i += 2) {
    const [a, b] = [round[i], round[i + 1]];
    if (a === 'you' || b === 'you') winners.push(won ? 'you' : a === 'you' ? b : a);
    else {
      const edge = (botById(a).level - botById(b).level) * 0.12;
      winners.push(rng() < 0.5 + edge ? a : b);
    }
  }
  const rounds = [...c.rounds, winners];
  const final = round.length === 2;
  let result: Champ['result'] = 'playing';
  let prize = 0;
  if (final) {
    result = won ? 'champion' : 'runnerUp';
    prize = won ? prizes(tier).first : prizes(tier).second;
  } else if (!won) result = 'out';

  let profile: Profile = { ...addCoins(p, prize), champ: { ...c, rounds, result }, stats: { ...p.stats, coinsEarned: (p.stats.coinsEarned ?? 0) + prize } };
  if (result === 'champion') {
    const next = TIERS[TIERS.indexOf(tier) + 1];
    const titles = { ...profile.stats.titles, [tier.id]: (profile.stats.titles[tier.id] ?? 0) + 1 };
    profile = {
      ...profile,
      unlocked: next && !profile.unlocked.includes(next.id) ? [...profile.unlocked, next.id] : profile.unlocked,
      stats: { ...profile.stats, titles },
    };
  }
  return { profile, prize };
}

// ---- storage -----------------------------------------------------------

const KEY = 'sbt.profile.v1';

/** Log a finished review into the blunder log; running it twice on the same game changes nothing. */
export function withLoggedReview(p: Profile, lr: LastReview | null = p.lastReview): Profile {
  return lr ? { ...p, blunders: logGame(p.blunders, lr, BOTS.find((b) => b.id === lr.botId)?.level ?? 0) } : p;
}

const withSeedIn = (p: Profile): Profile => ({ ...p, game: withSeed(p.game) });

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const migrated = saved.autoFinishDefaulted ? saved : { ...saved, autoFinish: true, autoFinishDefaulted: true }; // auto-finish is now on by default: switch it on once, it can still be turned off
      const history = migrateHistory(saved.history, saved.lastReview);
      return withLoggedReview(withSeedIn({ ...newProfile(), ...migrated, history, prLog: seedPrLog(saved.prLog, history) })); // saves from before the log: pick up the last review
    }
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  return newProfile();
}

export function saveProfile(p: Profile) {
  // Out of space (quota): shed the past games, oldest first, rather than lose the save.
  for (const keep of [p.history.length, 3, 1, 0]) {
    if (keep > p.history.length) continue;
    try {
      localStorage.setItem(KEY, JSON.stringify(keep === p.history.length ? p : { ...p, history: p.history.slice(0, keep) }));
      return;
    } catch {
      /* quota or unavailable storage: try smaller, else keep playing in memory */
    }
  }
}

export const exportCode = (p: Profile) => btoa(unescape(encodeURIComponent(JSON.stringify(withoutHistory(p)))));

/** Parse a backup code; null if it isn't a valid save. */
export function importCode(code: string): Profile | null {
  try {
    return fromSave(JSON.parse(decodeURIComponent(escape(atob(code.trim())))));
  } catch {
    return null;
  }
}

/** A profile from saved JSON (a backup code, a backup file, the cloud copy); null if it isn't a valid save. */
export function fromSave(data: unknown): Profile | null {
  const d = data as Partial<Profile> | null;
  if (!d || d.v !== 1 || typeof d.coins !== 'number' || !Array.isArray(d.owned)) return null;
  return withLoggedReview(withSeedIn({ ...newProfile(), ...d, history: [], prLog: seedPrLog(d.prLog, []) })); // a backup or cloud copy carries no past games (the caller keeps this device's)
}
