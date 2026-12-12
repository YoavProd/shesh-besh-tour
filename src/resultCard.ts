import type { ReviewEntry } from './review';

/**
 * UX-17: the end-of-game card answers "was it me or the dice?" with your PR against the bot's, the net luck,
 * and one plain sentence. Everything here is pure, so the wording is unit-tested.
 */

/** PRs closer than this read as "about the same play". */
export const PR_MARGIN = 1.5;
/** Net luck (points) beyond this reads as lucky or unlucky; matches luckWord's "about even" band. */
export const LUCK_MARGIN = 0.3;
/** A miss worth naming on the card (and drilling): gnubg's "error" and worse. */
export const MISS = 0.08;

export interface ResultFacts {
  won: boolean;
  /** Your PR (lower is better); null when nothing was rated. */
  myPr: number | null;
  /** The bot's PR; null when not measured. */
  botPr: number | null;
  /** Your luck minus the bot's, in points; null when it couldn't be measured. */
  luck: number | null;
  /** Your move number (1-based checker plays) of the biggest miss, or null when there was none worth naming. */
  worstMove: number | null;
}

type Play = 'better' | 'worse' | 'even' | 'unknown';
type Dice = 'lucky' | 'unlucky' | 'even' | 'unknown';

const playOf = (my: number | null, bot: number | null): Play =>
  my === null || bot === null ? 'unknown' : my < bot - PR_MARGIN ? 'better' : my > bot + PR_MARGIN ? 'worse' : 'even';
const diceOf = (l: number | null): Dice => (l === null ? 'unknown' : l >= LUCK_MARGIN ? 'lucky' : l <= -LUCK_MARGIN ? 'unlucky' : 'even');

/** One sentence (two with the biggest miss) on why the game went the way it did. */
export function resultLine({ won, myPr, botPr, luck, worstMove }: ResultFacts): string {
  const play = playOf(myPr, botPr);
  const dice = diceOf(luck);
  let s: string;
  if (won) {
    if (play === 'better') s = dice === 'unlucky' ? 'You played better and won despite rough dice.' : dice === 'lucky' ? 'You played better, and the dice helped too.' : 'You played better and earned the win.';
    else if (dice === 'lucky') s = play === 'worse' ? 'You won thanks to the dice: the bot played the cleaner game.' : 'The dice decided a close game in your favour.';
    else if (play === 'worse') s = 'You won, though the bot played the cleaner game.';
    else if (dice === 'unlucky') s = 'You won against the dice: well held.';
    else s = 'A close game, and you came out on top.';
  } else {
    if (play === 'better') s = dice === 'unlucky' ? 'You played better but were out-rolled.' : 'You played better, but it didn’t go your way this time.';
    else if (dice === 'lucky') s = 'The dice were on your side; the mistakes cost the game.';
    else if (play === 'worse') s = dice === 'unlucky' ? 'Rough dice, and the bot played the cleaner game.' : 'The bot played the cleaner game.';
    else if (dice === 'unlucky') s = 'You lost a close one to the dice.';
    else s = 'You lost a close one.';
  }
  return worstMove ? `${s} Your biggest miss was on move ${worstMove}.` : s;
}

/** Your move number (counting checker plays) of the costliest checker-play miss of at least MISS, or null. */
export function worstMove(entries: ReviewEntry[]): number | null {
  let n = 0;
  let worst: { n: number; loss: number } | null = null;
  for (const e of entries) {
    if (e.kind === 'cube') continue;
    n++;
    if (e.loss >= MISS && (!worst || e.loss > worst.loss)) worst = { n, loss: e.loss };
  }
  return worst?.n ?? null;
}

/** Number of decisions worth drilling (the drill's threshold). */
export const missCount = (entries: ReviewEntry[]) => entries.filter((e) => e.loss >= MISS).length;

/** Summed loss and count of your rated checker plays (forced plays don't count, as in errorRates). */
export function checkerLoss(entries: ReviewEntry[]): [number, number] {
  const r = entries.filter((e) => e.kind !== 'cube' && (!e.alts || e.alts.length > 1));
  return [r.reduce((t, e) => t + e.loss, 0), r.length];
}

/** PR from summed equity loss and decision count (500 × mean loss), as errorRates does. */
export const prFrom = (sum: number, n: number): number | null => (n ? (500 * sum) / n : null);

/** Where the luck marker sits on a meter from 0 (very unlucky) to 1 (very lucky), clamped at ±`span` points. */
export const luckPos = (luck: number, span = 2) => 0.5 + Math.max(-1, Math.min(1, luck / span)) / 2;

/** "+0.21", "−0.21", "0.00". */
export const signed2 = (n: number) => {
  const t = Math.abs(n).toFixed(2);
  return t === '0.00' ? t : `${n > 0 ? '+' : '−'}${t}`;
};

/**
 * Net luck in points as winning chances, e.g. "+11%". One point of cubeless money equity is about 50 percentage points
 * of winning chances (equity ≈ 2 × win − 1, ignoring gammons), so this is a plain-language reading, not an exact figure.
 */
export const luckChances = (luck: number) => {
  const n = Math.round(luck * 50);
  return n === 0 ? '0%' : `${n > 0 ? '+' : '−'}${Math.abs(n)}%`;
};

/** A word for a PR (lower is better), on the usual gnubg-style scale. */
export const prWord = (pr: number) => (pr < 5 ? 'expert' : pr < 10 ? 'strong' : pr < 15 ? 'good' : pr < 25 ? 'fair' : 'learning');
