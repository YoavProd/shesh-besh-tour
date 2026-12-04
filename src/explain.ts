/**
 * Plain-language explanations for "why is this play better?" (AE-18).
 *
 * The engine decides which play is best; this module only reports *what is different* between two plays,
 * in numbers a player can check: how often you can be hit, which points are made or given up, the win and
 * gammon chances. It compares the best play with another one (your play, or the runner-up) instead of
 * praising the best play on its own.
 */
import { applyStep, Move, other, own, Player, pipCount, Position } from './engine/board';
import { legalPlays } from './engine/moves';

/** [win, win gammon, win backgammon, lose gammon, lose backgammon] for the mover. */
export type Probs = [number, number, number, number, number];

export interface Side {
  moves: Move[];
  /** Cubeful equity, when known. */
  equity?: number;
  probs?: Probs;
  /** Position after the play; worked out from `moves` when left out. */
  result?: Position;
}

export interface Explanation {
  /** One or two plain sentences: the main reason. */
  headline: string;
  /** Numbers and structure behind the headline, one fact per line. */
  details: string[];
  /** The kind of position: Opening, Race, Blitz, Bear-off with contact, Holding game, Middle game. */
  theme: string;
}

/** The position after `moves` are played from `start`. */
export function playResult(start: Position, moves: Move[], me: Player = 0): Position {
  return moves.reduce((pos, m) => applyStep(pos, me, m.from, m.die).pos, start);
}

export interface Features {
  /** Rolls (of 36) on which the opponent can hit a blot that would cost you 8+ pips. */
  hitRolls: number;
  /** Your costly lone checkers (pip -> rolls that hit it). */
  blots: Map<number, number>;
  /** Opponent checkers on the bar. */
  oppBar: number;
  /** Pip counts: you, opponent. */
  pips: [number, number];
  /** Points you hold (two or more checkers), by your pip. */
  made: number[];
  /** Longest run of neighbouring points you hold. */
  prime: number;
  /** Points you hold in the opponent's home board (pips 19-24). */
  anchors: number[];
  /** Your checkers still behind the opponent's: on the bar or on pips 19-24. */
  back: number;
  /** Whether the two sides still have to pass each other. */
  contact: boolean;
  /** Your checkers on your 1 and 2 points (wasted pips in a race). */
  deep: number;
  /** Spare checkers on pips 7-12 that aim at your key points. */
  builders: number;
  /** Your lone checkers deep in the opponent's side (pips 18-24; cheap in pips, but they can be attacked): pip -> rolls that hit it. */
  backBlots: Map<number, number>;
  /** Rolls (of 36) that hit at least one of those back blots. */
  backHit: number;
  /** Rolls (of 36) on which the opponent fails to enter from the bar (0 when none is on the bar). */
  dance: number;
  /** Checkers you have borne off. */
  off: number;
  /** Empty points in your home board below your highest occupied one, once everything is home (smooth bear-offs waste less). */
  gaps: number;
}

/** A blot on this pip or lower loses at least 8 pips when hit. */
const COSTLY = 17;
const ROLLS: [number, number][] = [];
for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push([a, b]);

/** Rolls (of 36) that let the opponent hit, in total and for each of your blots; back blots (pips 18-24) are counted apart. */
function shots(pos: Position, me: Player): { total: number; byBlot: Map<number, number>; backTotal: number; backBlots: Map<number, number> } {
  const byBlot = new Map<number, number>();
  const backBlots = new Map<number, number>();
  // Only blots whose loss would hurt count as shots (a checker hit on your 24 or 23 point loses 1-2 pips); those sit in `backBlots`.
  for (let q = 1; q <= 24; q++) if (own(pos, me, q) === 1) (q <= COSTLY ? byBlot : backBlots).set(q, 0);
  let total = 0;
  let backTotal = 0;
  if (!byBlot.size && !backBlots.size) return { total, byBlot, backTotal, backBlots };
  const opp = other(me);
  for (const [a, b] of ROLLS) {
    const w = a === b ? 1 : 2;
    const hit = new Set<number>();
    for (const pl of legalPlays(pos, opp, [a, b])) for (const m of pl.moves) if (m.hit) hit.add(m.to);
    let any = false;
    for (const q of byBlot.keys()) if (hit.has(25 - q)) (byBlot.set(q, byBlot.get(q)! + w), (any = true));
    if (any) total += w;
    any = false;
    for (const q of backBlots.keys()) if (hit.has(25 - q)) (backBlots.set(q, backBlots.get(q)! + w), (any = true));
    if (any) backTotal += w;
  }
  return { total, byBlot, backTotal, backBlots };
}

/** Set `withShots` to false when the hit counts aren't needed (they cost a move search per roll). */
export function features(pos: Position, me: Player = 0, withShots = true): Features {
  const { total, byBlot, backTotal, backBlots } = withShots ? shots(pos, me) : { total: 0, byBlot: new Map<number, number>(), backTotal: 0, backBlots: new Map<number, number>() };
  const made: number[] = [];
  let prime = 0;
  let run = 0;
  let deep = own(pos, me, 1) + own(pos, me, 2);
  let builders = 0;
  for (let q = 1; q <= 24; q++) {
    // A wall only blocks when it sits on your side of the board: points deep in their home are anchors, not a prime.
    if (own(pos, me, q) >= 2) (made.push(q), q <= 18 ? (prime = Math.max(prime, ++run)) : (run = 0));
    else run = 0;
    if (q >= 7 && q <= 12) builders += own(pos, me, q) === 1 ? 1 : Math.max(0, own(pos, me, q) - 2);
  }
  // The opponent enters on a die that lands on an open point of your home board: both dice on closed points is a dance.
  let closed = 0;
  for (let q = 1; q <= 6; q++) if (own(pos, me, q) >= 2) closed++;
  let top = 0;
  for (let q = 24; q >= 1; q--) if (own(pos, me, q) > 0) (top = q, (q = 0));
  let gaps = 0;
  if (!pos.bar[me] && top <= 6) for (let q = 1; q < top; q++) if (own(pos, me, q) === 0) gaps++;
  let back = pos.bar[me];
  for (let q = 19; q <= 24; q++) back += own(pos, me, q);
  // Contact: one of your checkers is still on the far side of one of theirs. Index 24 = your bar, -1 = theirs.
  let myTop = pos.bar[me] ? 24 : -1;
  let oppBottom = pos.bar[other(me)] ? -1 : 24;
  for (let q = 1; q <= 24; q++) {
    if (own(pos, me, q) > 0) myTop = Math.max(myTop, q - 1);
    if (own(pos, other(me), q) > 0) oppBottom = Math.min(oppBottom, 24 - q);
  }
  return {
    hitRolls: total,
    blots: byBlot,
    oppBar: pos.bar[other(me)],
    pips: [pipCount(pos, me), pipCount(pos, other(me))],
    made,
    prime,
    anchors: made.filter((q) => q >= 19),
    back,
    contact: myTop > oppBottom,
    deep,
    builders,
    backBlots,
    backHit: backTotal,
    dance: pos.bar[other(me)] ? closed * closed : 0,
    off: pos.off[me],
    gaps,
  };
}

const pct = (x: number) => Math.round(x * 100);
const rollsPct = (n: number) => pct(n / 36);

/** A point's name, the way players say it. */
export function pointName(q: number): string {
  if (q === 7) return 'bar point (7)';
  if (q === 5) return '5-point (the golden point)';
  if (q >= 19) return `${q}-point (their ${25 - q}-point)`;
  if (q === 18) return '18-point (their bar point)';
  return `${q}-point`;
}

/** Rough worth of holding a point, in equity, for ranking reasons. */
function pointValue(q: number): number {
  if (q === 5) return 0.14;
  if (q === 7) return 0.11;
  if (q === 4 || q === 20) return 0.1;
  if (q === 6) return 0.09;
  if (q === 21 || q === 8) return 0.07;
  if (q === 3 || q === 22) return 0.05;
  if (q <= 2) return 0.02;
  return 0.03;
}

interface Reason {
  w: number;
  /** A verb phrase for the headline: "makes your 5-point". */
  short: string;
  /** A full sentence for the details. */
  detail: string;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export function themeOf(start: Position, f: Features, me: Player): string {
  if (!f.contact) return 'Race';
  // The first few rolls of a game: nobody has moved much (167 pips at the start).
  if (pipCount(start, me) >= 148 && pipCount(start, other(me)) >= 148 && !start.bar[0] && !start.bar[1]) return 'Opening';
  if (f.oppBar > 0) return 'Attack (blitz)';
  if (f.pips[0] < 40 && f.back === 0) return 'Bear-off with contact';
  if (f.anchors.length) return 'Holding game';
  if (f.prime >= 4) return 'Priming game';
  return 'Middle game';
}

/**
 * Explain why `best` is better than `alt` (your play, or the runner-up). With `alt` left out the best play is
 * described on its own, against the position before the move.
 * `label` names the other play in the text, e.g. "your move" or "the runner-up".
 */
export function explain(start: Position, best: Side, alt: Side | null, opp: string, label = 'your move', me: Player = 0, ctx: { gammons?: boolean } = {}): Explanation {
  const gammons = ctx.gammons !== false;
  const bRes = best.result ?? playResult(start, best.moves, me);
  const fb = features(bRes, me);
  const fs = features(start, me, false);
  const theme = themeOf(start, fb, me);
  const aRes = alt ? (alt.result ?? playResult(start, alt.moves, me)) : null;
  const fa = aRes ? features(aRes, me) : null;

  const reasons: Reason[] = [];
  const details: string[] = [];
  let risk: { best: number; alt: number } | null = null;

  // ---- hitting ----
  const hitsBest = fb.oppBar - fs.oppBar;
  const hitsAlt = fa ? fa.oppBar - fs.oppBar : 0;
  if (hitsBest > hitsAlt) {
    const lost = fb.pips[1] - fs.pips[1];
    reasons.push({
      w: 0.22 + lost / 200,
      short: `hits ${opp}'s ${hitsBest > 1 ? 'checkers' : 'checker'} (${lost} pips lost)`,
      detail: `Hitting costs ${opp} ${lost} pips, and ${opp} has to enter from the bar before doing anything else.`,
    });
  }

  if (fb.oppBar > 0 && fa && fa.oppBar > 0 && fb.dance - fa.dance >= 4) {
    reasons.push({
      w: ((fb.dance - fa.dance) / 36) * 0.5,
      short: `closes more of your board, so ${opp} fails to enter on ${rollsPct(fb.dance)}% of rolls`,
      detail: `${opp} fails to enter from the bar on ${fb.dance} of 36 rolls (${rollsPct(fb.dance)}%) instead of ${fa.dance} (${rollsPct(fa.dance)}%).`,
    });
  } else if (fb.oppBar > 0) {
    details.push(`${opp} is on the bar and fails to enter on ${fb.dance} of 36 rolls (${rollsPct(fb.dance)}%).`);
  }

  // ---- being hit ----
  const pb = rollsPct(fb.hitRolls);
  const blotText = (f: Features) =>
    [...f.blots].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([q, n]) => `${q}-point ${rollsPct(n)}%`).join(', ');
  if (fa) {
    const pa = rollsPct(fa.hitRolls);
    risk = { best: pb, alt: pa };
    const dRolls = fa.hitRolls - fb.hitRolls;
    if (dRolls >= 3 && hitsAlt > hitsBest) {
      // The other play hits, but pays for it: say so instead of just calling this one safer.
      reasons.push({
        w: (dRolls / 36) * 0.5 + 0.02,
        short: `skips the hit: ${label} would hit, but leave you exposed on ${pa}% of rolls instead of ${pb}%`,
        detail: `Not hitting is right here: the hit would send a checker back, but ${opp} could hit back on ${fa.hitRolls} of 36 rolls (${pa}%) instead of ${fb.hitRolls} (${pb}%).`,
      });
    } else if (dRolls >= 3) {
      reasons.push({
        w: (dRolls / 36) * 0.5,
        short: pb === 0 ? `leaves nothing costly exposed (${label} leaves you hit on ${pa}% of rolls)` : `leaves you hit on only ${pb}% of rolls instead of ${pa}%`,
        detail: `Safer: ${opp} can hit a checker that costs you 8+ pips on ${fb.hitRolls} of 36 rolls (${pb}%) instead of ${fa.hitRolls} (${pa}%).`,
      });
    }
    if (fb.contact && (fb.hitRolls || fa.hitRolls)) {
      details.push(`Chance of being hit: ${pb}% (${fb.hitRolls} of 36 rolls) vs ${pa}% (${fa.hitRolls} of 36) with ${label}.`);
      if (fb.hitRolls) details.push(`Checkers exposed with this play: ${blotText(fb)}.`);
      if (fa.hitRolls) details.push(`Checkers exposed with ${label}: ${blotText(fa)}.`);
    } else if (fb.contact) details.push(`Chance of being hit: 0% with either play (no costly checker is left alone).`);
  } else {
    details.push(pb === 0 ? `Chance of being hit: 0% (no checker left alone).` : `Chance of being hit: ${pb}% (${fb.hitRolls} of 36 rolls), via ${blotText(fb)}.`);
  }

  // Back checkers split in the opponent's home board: cheap in pips, but they can be attacked.
  const backText = (f: Features) => [...f.backBlots].filter(([, n]) => n > 0).map(([q, n]) => `${q}-point ${rollsPct(n)}%`).join(', ');
  if (fb.contact && (fb.backHit > 0 || (fa?.backHit ?? 0) > 0)) {
    if (fa && fa.backHit !== fb.backHit) details.push(`Back checkers: attackable on ${rollsPct(fb.backHit)}% of rolls with this play vs ${rollsPct(fa.backHit)}% with ${label}${fb.backHit ? ` (${backText(fb)})` : ''}. Cheap in pips, but ${opp} gains a tempo.`);
    else if (!fa && fb.backHit) details.push(`A lone back checker can be attacked on ${rollsPct(fb.backHit)}% of rolls (${backText(fb)}): cheap in pips, but ${opp} gains a tempo.`);
  }

  // ---- points made and given up ----
  const madeBestOnly = fb.made.filter((q) => !(fa ? fa.made : fs.made).includes(q));
  const madeAltOnly = fa ? fa.made.filter((q) => !fb.made.includes(q)) : [];
  const newBest = madeBestOnly.filter((q) => !fs.made.includes(q));
  if (fb.contact && newBest.length) {
    const home = newBest.filter((q) => q <= 6);
    const w = newBest.reduce((t, q) => t + pointValue(q), 0);
    reasons.push({
      w,
      short: `makes your ${list(newBest.map(pointName))}`,
      detail: `Makes your ${list(newBest.map(pointName))}: ${opp} can no longer land there${home.length ? ' and your home board gets harder to enter' : ''}.`,
    });
  }
  const keptBest = madeBestOnly.filter((q) => fs.made.includes(q));
  if (fa && fb.contact && keptBest.length) {
    const w = keptBest.reduce((t, q) => t + pointValue(q) * 0.6, 0);
    reasons.push({ w, short: `keeps your ${list(keptBest.map(pointName))}`, detail: `Keeps your ${list(keptBest.map(pointName))}, which the other play breaks up.` });
  }
  if (fb.contact && madeAltOnly.length) details.push(`${cap(label)} would make the ${list(madeAltOnly.map(pointName))} instead.`);
  const brokenBest = fs.made.filter((q) => !fb.made.includes(q));
  if (fb.contact && brokenBest.length) {
    const split = brokenBest.filter((q) => q >= 19);
    const gone = brokenBest.filter((q) => q < 19);
    if (gone.length) details.push(`This play gives up your ${list(gone.map(pointName))}.`);
    if (split.length) details.push(`This play splits your back checkers (${list(split.map((q) => `${q}-point`))}): more flexible, but they are easier to attack.`);
  }

  // ---- structure ----
  if (fa && fb.contact && fb.prime >= 3 && fb.prime > fa.prime) {
    reasons.push({ w: 0.04 * (fb.prime - fa.prime) + 0.04, short: `builds a longer wall of ${fb.prime} points in a row`, detail: `Builds a wall of ${fb.prime} points in a row (the other play has ${fa.prime}), which is hard for ${opp} to escape.` });
  }
  if (fa && fb.contact && fb.anchors.length > fa.anchors.length) {
    const q = fb.anchors.find((x) => !fa.anchors.includes(x)) ?? fb.anchors[0];
    const had = fs.made.includes(q);
    reasons.push({
      w: had ? 0.05 : 0.09,
      short: `${had ? 'keeps' : 'makes'} your anchor on the ${pointName(q)}`,
      detail: `${had ? 'Keeps' : 'Makes'} your anchor on the ${pointName(q)}: ${opp} cannot attack your back checkers there.`,
    });
  }
  if (fa && fb.back < fa.back && fb.contact) {
    reasons.push({ w: 0.05 * (fa.back - fb.back), short: 'gets a back checker moving to safety', detail: `Gets ${fa.back - fb.back} back checker${fa.back - fb.back > 1 ? 's' : ''} out from behind ${opp}'s points.` });
  }
  if (fa && fb.contact && fb.builders > fa.builders) {
    reasons.push({ w: 0.04 * (fb.builders - fa.builders), short: 'brings an extra builder into play to make your key points next turn', detail: `Brings a spare checker within reach of your key points (${fb.builders} against ${fa.builders}), so you can make a point next turn.` });
  }
  if (fa && !fb.contact && fb.deep < fa.deep) {
    reasons.push({ w: 0.04 * (fa.deep - fb.deep), short: 'wastes fewer pips on the lowest points', detail: `Race: checkers stacked on your 1 and 2 points waste pips when you bear off. This play has ${fb.deep}, the other ${fa.deep}.` });
  }
  if (fa && fb.off > fa.off) {
    reasons.push({ w: 0.05 * (fb.off - fa.off), short: `bears off ${fb.off - fa.off} more checker${fb.off - fa.off > 1 ? 's' : ''}`, detail: `Bears off ${fb.off - fa.off} more checker${fb.off - fa.off > 1 ? 's' : ''} this turn (${fb.off} off against ${fa.off}).` });
  }
  if (fa && !fb.contact && fb.gaps < fa.gaps && fb.off === fa.off) {
    reasons.push({ w: 0.03 * (fa.gaps - fb.gaps) + 0.02, short: 'keeps your home board smooth, with fewer gaps', detail: `Smoother bear-off: ${fb.gaps} empty point${fb.gaps === 1 ? '' : 's'} among your checkers instead of ${fa.gaps}, so fewer rolls are wasted.` });
  }
  if (!fb.contact) details.push(`This is a pure race: you ${fb.pips[0] <= fb.pips[1] ? 'lead' : 'trail'} by ${Math.abs(fb.pips[1] - fb.pips[0])} pips, so efficiency decides it.`);

  // ---- engine probabilities ----
  let winDiff = 0;
  if (best.probs && alt?.probs) {
    const [bw, bwg, , blg] = best.probs;
    const [aw, awg, , alg] = alt.probs;
    winDiff = pct(bw) - pct(aw);
    const dec = (x: number) => (x * 100).toFixed(1);
    details.push(`Win chance: ${dec(bw)}% vs ${dec(aw)}% (${signed(Math.round((bw - aw) * 1000) / 10)} points).`);
    if (gammons && (Math.abs(bwg - awg) >= 0.01 || Math.abs(blg - alg) >= 0.01)) {
      details.push(`Gammons won: ${pct(bwg)}% vs ${pct(awg)}%. Gammons lost: ${pct(blg)}% vs ${pct(alg)}%.`);
    }
    if (gammons && bwg - awg >= 0.03) reasons.push({ w: (bwg - awg) * 0.8, short: `raises your gammon wins to ${pct(bwg)}% from ${pct(awg)}%`, detail: `More gammons: ${pct(bwg)}% instead of ${pct(awg)}%, and a gammon is worth more than a normal win.` });
    if (gammons && alg - blg >= 0.03) reasons.push({ w: (alg - blg) * 0.8, short: `cuts the chance you lose a gammon to ${pct(blg)}% from ${pct(alg)}%`, detail: `Fewer gammon losses: ${pct(blg)}% instead of ${pct(alg)}%.` });
  }
  const gap = best.equity !== undefined && alt?.equity !== undefined ? best.equity - alt.equity : null;
  if (gap !== null) details.push(`Equity: ${gap.toFixed(3)} better${gap < 0.01 ? ' (a very close call)' : gap >= 0.1 ? ' (a clear difference)' : ''}.`);

  // ---- headline ----
  reasons.sort((a, b) => b.w - a.w);
  const top = reasons.slice(0, 2);
  const reasonDetails = reasons.filter((r, i) => i < 2 || r.w >= 0.03).map((r) => r.detail);
  const riskier = fa && risk && risk.best - risk.alt >= 8 && (gap === null || gap >= 0.015);
  const close = gap !== null && gap < 0.015;

  let headline: string;
  if (riskier) {
    const why = top.length ? `it ${list(top.map((r) => r.short))}` : winDiff > 0 ? `its extra winning chances (+${winDiff} points) are worth it` : 'the engine rates the position it creates higher';
    headline = `It takes a risk: ${opp} can hit you on ${risk!.best}% of rolls instead of ${risk!.alt}%, but ${why}.`;
  } else if (close && !top.length) {
    headline = `Too close to call: it is only ${gap!.toFixed(3)} better than ${label}, so either play is fine.`;
  } else if (top.length) {
    headline = `It ${list(top.map((r) => r.short))}.`;
  } else if (alt?.probs && best.probs && winDiff >= 1) {
    headline = `No single feature stands out; it wins slightly more often (${pct(best.probs[0])}% vs ${pct(alt.probs[0])}%).`;
  } else if (!alt) {
    headline = pb === 0 ? 'It develops your position without leaving a checker alone.' : `It develops your position; the only risk is being hit on ${pb}% of rolls.`;
  } else {
    headline = `A small edge${gap !== null ? ` (${gap.toFixed(3)})` : ''} from where the checkers end up; no single rule explains it, and ${label} is also playable.`;
  }
  if (close && top.length && gap !== null) headline += ` It is a close call (${gap.toFixed(3)}), so ${label} is also fine.`;

  return { headline, details: [...reasonDetails, ...details].filter((d, i, a) => a.indexOf(d) === i), theme };
}
