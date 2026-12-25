/**
 * The Table (השולחן): a small group plays the same dice each day against the same House bot,
 * then the reveal shows where their games split. Shared types for the whole feature.
 */
import type { Move, Position } from '../engine/board';
import type { ReviewEntry, Tone } from '../review';

/** A day of the daily deal, 'YYYY-MM-DD' in Israel time (everyone at a table shares it, wherever they are). */
export type DayKey = string;

/** Who you are at your tables: a random id kept on this device and the name the table sees. */
export interface TableIdentity {
  playerId: string;
  name: string;
}

/** A table you belong to. The code is the whole secret: whoever has the link can sit down. */
export interface TableRef {
  code: string;
  /** A label the creator gave it ("Benazar family"); travels in the link, display only. */
  name: string;
  joinedAt: number;
}

/** What a player posts after finishing the day's game. */
export interface DailyResult {
  v: 1;
  day: DayKey;
  seed: string;
  houseId: string;
  won: boolean;
  /** Points won (+) or lost (−) against the House, cube and gammons included. */
  points: number;
  /** 0–100 (review.ts accuracy), null when no decision was rated. */
  accuracy: number | null;
  /** You resigned: ranked below every finished game. */
  resigned?: boolean;
  /** Every rated decision, in order (the same entries the review uses). */
  entries: ReviewEntry[];
  at: number;
}

/** One member of a table on a given day, as the server returns it (members who joined but haven't played have playedAt null). */
export interface TableSeat {
  playerId: string;
  name: string;
  /** When they posted today's game; null = still to play. */
  playedAt: number | null;
  /** null = still to play, or sealed: you only see others' games once you have posted your own. */
  result: DailyResult | null;
}

/** Everything a table keeps on this device. */
export interface TableState {
  identity: TableIdentity | null;
  tables: TableRef[];
  /** Code of the table shown on the home screen. */
  current: string | null;
  /** Your own finished daily games by day (one per day). */
  played: Record<DayKey, DailyResult>;
  /** Codes a result still has to be posted to (offline when the game ended), by day. */
  pending: Record<DayKey, string[]>;
  /** Public ids of the others whose games you had seen in a reveal, by 'day|code'. */
  seen?: Record<string, string[]>;
}

/** How complete a reveal is: at no table, up to date, table unreachable, your game not sent yet, or the day is over. */
export type RevealStatus = 'solo' | 'ok' | 'offline' | 'unposted' | 'closed';

// ---- the reveal --------------------------------------------------------

export interface SplitSide {
  playerId: string;
  name: string;
  /** For a checker play: the moves and their text ("13/7 8/7"). For a cube decision: the action. */
  played: Move[];
  playedText: string;
  action?: 'double' | 'no double' | 'take' | 'pass';
  /** Equity given up against the best choice. */
  loss: number;
  tone: Tone;
  /** Chance to win after this choice, 0–1, when the review has it. */
  win: number | null;
}

/** The first decision where two players faced the same position (and dice) and chose differently. */
export interface Split {
  kind: 'move' | 'cube';
  /** 1-based count of the player's decisions up to the split. */
  turn: number;
  start: Position;
  dice?: [number, number];
  a: SplitSide;
  b: SplitSide;
  /** The engine's choice, as text. */
  bestText: string;
  /** Which side chose better ('even' when the losses are within 0.02). */
  winner: 'a' | 'b' | 'even';
  /** The engine's one-line reason for the best choice (review.ts `why`). */
  why: string;
}

export interface RankRow {
  playerId: string;
  name: string;
  accuracy: number | null;
  won: boolean;
  points: number;
  resigned?: boolean;
  /** Rated decisions in the game. */
  decisions: number;
  /** This row is the viewer. */
  you: boolean;
}

export interface BlunderOfDay {
  playerId: string;
  name: string;
  entry: ReviewEntry;
  loss: number;
  /** Short stamped caption, e.g. "Left a blot facing 20 shots". */
  caption: string;
  /** 1-based count of the player's decisions up to this one (as Split.turn); absent in older reveals. */
  turn?: number;
}

export interface Reveal {
  day: DayKey;
  houseId: string;
  /** Best accuracy first; ties broken by points against the House. */
  ranking: RankRow[];
  /** The viewer's split against each other player (null split = you played identical games, or the game diverged only by the cube). */
  splits: { with: string; name: string; split: Split | null }[];
  /** The split the show leads with: the viewer's split with the closest-ranked other player; when alone, null. */
  headline: Split | null;
  /** The worst single decision anyone at the table made today. */
  blunder: BlunderOfDay | null;
  /** Members of the table who haven't played yet today (names). */
  waiting: string[];
  /** Members who played but whose games are still closed to you (yours hasn't reached the table). */
  sealed: string[];
}
