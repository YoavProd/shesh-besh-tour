import { describe, expect, it } from 'vitest';
import { choosePlay } from '../bots';
import { initialPosition, type Position } from '../engine/board';
import { legalPlays, type Play, uniquePlays } from '../engine/moves';
import { type CubeEntry, type MoveEntry, notate, type ReviewEntry } from '../review';
import { HOUSE_LEVEL, houseRng } from './daily';
import { buildReveal, firstSplit, shareText } from './reveal';
import type { DailyResult, TableIdentity, TableSeat } from './types';
import { splitSentence } from '../ui/table/poster';

const DAY = '2026-12-18';
const HUMAN: [number, number][] = [[3, 1], [6, 4], [5, 2], [4, 4], [6, 1]];
const HOUSE: [number, number][] = [[5, 3], [2, 1], [6, 6], [4, 3], [5, 5]];

const moveEntry = (start: Position, dice: [number, number], played: Play, best: Play, loss: number, alts?: MoveEntry['alts']): MoveEntry => ({
  kind: 'move',
  start,
  dice,
  played: played.moves,
  best: best.moves,
  loss,
  playedText: notate(played.moves),
  bestText: notate(best.moves),
  why: 'Makes a point.',
  bestWin: 0.55,
  alts,
});

/**
 * A real game against the House with the same dice: on turn i the player picks unique play choices[i]
 * (the engine's "best" is always play 0, and the loss is 0.02 per index). `reorder` replays that turn's moves backwards.
 */
function game(choices: number[], opts: { reorder?: number; dice?: [number, number][] } = {}): ReviewEntry[] {
  let pos = initialPosition();
  const out: ReviewEntry[] = [];
  choices.forEach((c, i) => {
    const dice = (opts.dice ?? HUMAN)[i];
    const plays = uniquePlays(legalPlays(pos, 0, dice));
    const pick = plays[Math.min(c, plays.length - 1)];
    const played = opts.reorder === i ? { ...pick, moves: [...pick.moves].reverse() } : pick;
    const alts = plays.slice(0, 3).map((p, k) => ({ moves: p.moves, equity: -0.02 * k, probs: [0.6 - 0.05 * k, 0, 0, 0, 0] as [number, number, number, number, number] }));
    out.push(moveEntry(pos, dice, played, plays[0], 0.02 * c, alts));
    pos = choosePlay(HOUSE_LEVEL, pick.result, 1, HOUSE[i], houseRng).result;
  });
  return out;
}

const result = (entries: ReviewEntry[], accuracy: number | null, points = 1, extra: Partial<DailyResult> = {}): DailyResult => ({
  v: 1, day: DAY, seed: 'abcdef012345', houseId: 'viktor', won: points > 0, points, accuracy, entries, at: 1, ...extra,
});
const id = (playerId: string, name: string): TableIdentity => ({ playerId, name });
const yoav = id('y', 'Yoav');
const abba = id('a', 'Abba');
const ima = id('i', 'Ima');
const seat = (who: TableIdentity, r: DailyResult | null, playedAt: number | null = r ? 1 : null): TableSeat => ({ ...who, playedAt, result: r });

const cube = (start: Position, action: CubeEntry['action'], loss: number, why = 'You should take.'): CubeEntry => ({
  kind: 'cube',
  start,
  cube: { value: 1, owner: null },
  doubler: 1,
  action,
  d: { nd: 0.5, dt: 0.8, dp: 1, proper: 'double, take', win: 0.7, takeLimit: 0.78, plies: 0 },
  loss,
  label: loss ? 'Wrong pass' : null,
  why,
});

describe('firstSplit', () => {
  it('finds nothing when the games are identical', () => {
    const g = game([0, 0, 0, 0]);
    expect(firstSplit({ id: yoav, result: result(g, 90) }, { id: abba, result: result(game([0, 0, 0, 0]), 90) })).toBeNull();
  });

  it('finds the split at the third decision, with the right sides', () => {
    const a = game([0, 0, 0, 0]);
    const b = game([0, 0, 1, 0]);
    const s = firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 80) })!;
    expect(s).not.toBeNull();
    expect(s.kind).toBe('move');
    expect(s.turn).toBe(3);
    expect(s.dice).toEqual(HUMAN[2]);
    expect(s.a.name).toBe('Yoav');
    expect(s.a.loss).toBe(0);
    expect(s.a.tone).toBe('best');
    expect(s.a.win).toBeCloseTo(0.6);
    expect(s.b.loss).toBeCloseTo(0.02);
    expect(s.b.win).toBeCloseTo(0.55);
    expect(s.b.playedText).toBe((b[2] as MoveEntry).playedText);
    expect(s.winner).toBe('a');
    expect(s.bestText).toBe((a[2] as MoveEntry).bestText);
    expect(s.why).toBe('Makes a point.');
  });

  it('calls a near-equal split even', () => {
    const a = game([0, 1]);
    const b = game([0, 0]);
    (a[1] as MoveEntry).loss = 0.003;
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 90) })!.winner).toBe('even');
    // A small equity gap (often only gammon value) is still a draw, so the verdict never contradicts near-equal win chances.
    (a[1] as MoveEntry).loss = 0.015;
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 90) })!.winner).toBe('even');
  });

  it('does not count the same moves in a different order as a split', () => {
    const a = game([0, 0, 0]);
    const b = game([0, 0, 0], { reorder: 0 });
    expect((b[0] as MoveEntry).played).not.toEqual((a[0] as MoveEntry).played);
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 90) })).toBeNull();
  });

  it('gives up when the dice differ', () => {
    const other: [number, number][] = [[3, 1], [5, 5], [5, 2], [4, 4], [6, 1]];
    const a = game([0, 0, 0]);
    const b = game([0, 1, 0], { dice: other });
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 90) })).toBeNull();
    // the same dice in the other order are the same roll
    const flipped = game([0, 1], { dice: [[1, 3], [4, 6]] });
    expect(firstSplit({ id: yoav, result: result(game([0, 0]), 90) }, { id: abba, result: result(flipped, 90) })!.turn).toBe(2);
  });

  it('stops when the positions or the kinds of decision diverge', () => {
    const a = game([0, 0]);
    const b = game([0, 0]);
    (b[1] as MoveEntry).start = (b[0] as MoveEntry).start;
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 90) })).toBeNull();
    const c = [a[0], cube((a[1] as MoveEntry).start, 'take', 0)];
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(c, 90) })).toBeNull();
  });

  it('finds a cube split', () => {
    const g = game([0, 0]);
    const start = (g[1] as MoveEntry).start;
    const a = [g[0], cube(start, 'take', 0)];
    const b = [g[0], cube(start, 'pass', 0.3)];
    const s = firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result(b, 60) })!;
    expect(s.kind).toBe('cube');
    expect(s.turn).toBe(2);
    expect(s.a.action).toBe('take');
    expect(s.a.playedText).toBe('take');
    expect(s.b.action).toBe('pass');
    expect(s.a.win).toBeCloseTo(0.3);
    expect(s.bestText).toBe('take');
    expect(s.winner).toBe('a');
    expect(firstSplit({ id: yoav, result: result(a, 90) }, { id: abba, result: result([g[0], cube(start, 'take', 0)], 90) })).toBeNull();
  });
});

describe('buildReveal', () => {
  const best = game([0, 0, 0, 0]);
  const third = game([0, 0, 1, 0]);
  const second = game([0, 2, 0, 0]);

  it('ranks by accuracy, then points, with no accuracy last', () => {
    const r = buildReveal(yoav, result(best, 80, 1), [
      seat(abba, result(third, 80, 2)),
      seat(ima, result(second, null, 3)),
      seat(id('d', 'Dod'), result(second, 95, -1)),
    ]);
    expect(r.ranking.map((x) => x.name)).toEqual(['Dod', 'Abba', 'Yoav', 'Ima']);
    expect(r.ranking.find((x) => x.you)!.name).toBe('Yoav');
    expect(r.day).toBe(DAY);
    expect(r.houseId).toBe('viktor');
  });

  it('dedupes seats, replaces the viewer with their own game, and lists the waiting', () => {
    const r = buildReveal(yoav, result(best, 90), [
      seat(yoav, null),
      seat(abba, result(third, 80)),
      seat(abba, result(third, 80)),
      seat(ima, null, null),
      seat(id('s', 'Sealed'), null, 5),
    ]);
    expect(r.ranking.map((x) => x.name)).toEqual(['Yoav', 'Abba']);
    expect(r.splits).toHaveLength(1);
    expect(r.splits[0].with).toBe('a');
    expect(r.splits[0].split!.turn).toBe(3);
    expect(r.waiting).toEqual(['Ima']);
    expect(r.sealed).toEqual(['Sealed']);
  });

  it('leads with the split against the player just above you, else the nearest split', () => {
    // Abba ranks just above Yoav, Ima just below; Dod is top.
    const seats = [seat(id('d', 'Dod'), result(second, 99)), seat(abba, result(third, 95)), seat(ima, result(second, 50))];
    const r = buildReveal(yoav, result(best, 90), seats);
    expect(r.headline).toBe(r.splits.find((s) => s.with === 'a')!.split);
    // Abba played Yoav's game exactly: fall back to Ima, just below.
    const r2 = buildReveal(yoav, result(best, 90), [seat(id('d', 'Dod'), result(second, 99)), seat(abba, result(best, 95)), seat(ima, result(third, 50))]);
    expect(r2.splits.find((s) => s.with === 'a')!.split).toBeNull();
    expect(r2.headline!.b.name).toBe('Ima');
    // alone at the table
    expect(buildReveal(yoav, result(best, 90), [seat(abba, null)]).headline).toBeNull();
  });

  it('picks the blunder of the day as the single biggest loss', () => {
    const big = game([0, 0, 0, 0]);
    (big[3] as MoveEntry).loss = 0.4;
    const g = game([0, 0]);
    const cubed = [g[0], cube((g[1] as MoveEntry).start, 'pass', 0.25)];
    const r = buildReveal(yoav, result(third, 90), [seat(abba, result(big, 70)), seat(ima, result(cubed, 60))]);
    expect(r.blunder!.name).toBe('Abba');
    expect(r.blunder!.loss).toBe(0.4);
    expect(r.blunder!.caption).toBe(`Played ${(big[3] as MoveEntry).playedText} — a blunder`);
    const r2 = buildReveal(yoav, result(best, 99), [seat(ima, result(cubed, 60))]);
    expect(r2.blunder!.caption).toBe('Passed a double that was a take');
    expect(buildReveal(yoav, result(best, 100), []).blunder).toBeNull();
  });

  it('numbers the blunder\'s move, like the split', () => {
    const big = game([0, 0, 0, 0]);
    (big[3] as MoveEntry).loss = 0.4;
    const r = buildReveal(yoav, result(third, 90), [seat(abba, result(big, 70))]);
    expect(r.blunder!.turn).toBe(4);
  });

  it('marks a blunder that repeats the headline split\'s play on another turn', () => {
    // Yoav and Abba split at move 3; later Yoav plays the same moves again, and that is the day's blunder.
    const mine = game([0, 0, 1, 0]);
    (mine[3] as MoveEntry).played = (mine[2] as MoveEntry).played;
    (mine[3] as MoveEntry).loss = 0.4;
    const r = buildReveal(yoav, result(mine, 80), [seat(abba, result(game([0, 0, 0, 0]), 90))]);
    expect(r.headline!.turn).toBe(3);
    expect(r.blunder!.turn).toBe(4);
    expect(r.blunder!.caption).toBe(`Played ${r.headline!.a.playedText} — a blunder (a later turn)`);
  });

  it('says "an earlier turn" when the repeat came before the split', () => {
    // Both play the same (fake) moves at move 2, Yoav blunders there, and his split choice at move 3 repeats them.
    const mine = game([0, 0, 1, 0]);
    const theirs = game([0, 0, 0, 0]);
    (mine[1] as MoveEntry).played = (mine[2] as MoveEntry).played;
    (theirs[1] as MoveEntry).played = (mine[2] as MoveEntry).played;
    (mine[1] as MoveEntry).loss = 0.4;
    const r = buildReveal(yoav, result(mine, 80), [seat(abba, result(theirs, 90))]);
    expect(r.headline!.turn).toBe(3);
    expect(r.blunder!.turn).toBe(2);
    expect(r.blunder!.caption).toMatch(/ \(an earlier turn\)$/);
  });

  it('leaves the caption alone when the blunder is the split itself, or someone else\'s play', () => {
    const mine = game([0, 0, 1, 0]);
    (mine[2] as MoveEntry).loss = 0.4;
    const r = buildReveal(yoav, result(mine, 80), [seat(abba, result(game([0, 0, 0, 0]), 90))]);
    expect(r.blunder!.turn).toBe(r.headline!.turn);
    expect(r.blunder!.caption).not.toContain('turn)');
    // Abba blunders later with the moves Yoav chose at the split: a different player, no note.
    const theirs = game([0, 0, 0, 0]);
    (theirs[3] as MoveEntry).played = (mine[2] as MoveEntry).played;
    (theirs[3] as MoveEntry).loss = 0.5;
    const r2 = buildReveal(yoav, result(mine, 80), [seat(abba, result(theirs, 90))]);
    expect(r2.blunder!.name).toBe('Abba');
    expect(r2.blunder!.caption).not.toContain('turn)');
  });
});

describe('the verdict reads the same everywhere', () => {
  it('an even split is "Both fine." in the share text and on the poster', () => {
    const a = game([0, 1]);
    (a[1] as MoveEntry).loss = 0.003;
    const r = buildReveal(yoav, result(a, 90), [seat(abba, result(game([0, 0]), 90))]);
    expect(r.headline!.winner).toBe('even');
    expect(shareText(r, 'Benazar family', 'https://x.test/')).toContain('. Both fine.');
    expect(splitSentence(r.headline!, 'y')).toMatch(/\. Both fine\.$/);
  });
});

describe('shareText', () => {
  const link = 'https://yoavprod.github.io/shesh-besh-tour/?table=ABCDefgh&tn=Benazar';

  it('lists the table and leads with the split', () => {
    const r = buildReveal(yoav, result(game([0, 0, 0, 0]), 87), [seat(abba, result(game([0, 0, 1, 0]), 92))]);
    const t = shareText(r, 'Benazar family', link);
    const lines = t.split('\n');
    expect(lines[0]).toBe('The Table · Benazar family · Fri 18 Dec');
    expect(lines[1]).toBe('1. Abba 92');
    expect(lines[2]).toBe('2. Yoav 87');
    expect(lines[3]).toMatch(/^Split at move 3: Yoav played .+ \(60%\), Abba played .+ \(55%\)\. Yoav was right\.$/);
    expect(lines.at(-1)).toBe(`Same dice for you: ${link}`);
  });

  it('while someone can still play: names and the split turn, no scores or moves', () => {
    const r = buildReveal(yoav, result(game([0, 0, 0, 0]), 87), [seat(abba, result(game([0, 0, 1, 0]), 92)), seat(ima, null)]);
    for (const status of ['ok', 'offline', 'unposted'] as const) {
      const t = shareText(r, 'Benazar family', link, status);
      expect(t).toContain('Abba and Yoav split at move 3.');
      expect(t).toContain('Ima: your turn.');
      expect(t.replace(link, '').replace('Fri 18 Dec', '').replace(/\d of \d played|at move \d/g, '')).not.toMatch(/\d|right|fine/);
    }
    expect(shareText(r, 'Benazar family', link, 'closed')).toContain('1. Abba 92'); // a closed day is over: nothing to spoil
  });

  it('a resigned game ranks below every finished one, however accurate', () => {
    const r = buildReveal(yoav, result(game([0, 0]), 40), [seat(abba, { ...result(game([0]), 100), resigned: true })]);
    expect(r.ranking.map((x) => x.name)).toEqual(['Yoav', 'Abba']);
    expect(r.ranking[1]).toMatchObject({ resigned: true, decisions: 1 });
  });

  it('alone: your accuracy and an invite', () => {
    const t = shareText(buildReveal(yoav, result(game([0]), 87), []), 'Benazar family', link);
    expect(t).toContain('87% accuracy');
    expect(t).toContain('Viktor');
    expect(t.endsWith(link)).toBe(true);
    expect(t.split('\n')).toHaveLength(3);
  });
});

describe('the reveal speaks notation', () => {
  // Real games store the review's sentence ("Move a checker from point 8 to point 5, then …."), not notation.
  const prose = (es: ReviewEntry[]) => es.map((e) => (e.kind === 'cube' ? e : { ...e, playedText: 'Move a checker somewhere.', bestText: 'Move another checker.' }));

  it('split sides, the engine line and the blunder caption come from the moves, not the stored sentence', () => {
    const mine = prose(game([0, 0, 3, 0]));
    const theirs = prose(game([0, 0, 1, 0]));
    const r = buildReveal(yoav, result(mine, 80), [seat(abba, result(theirs, 90))]);
    const s = r.headline!;
    expect(s.a.playedText).toBe(notate((mine[2] as MoveEntry).played));
    expect(s.b.playedText).toBe(notate((theirs[2] as MoveEntry).played));
    expect(s.bestText).toBe(notate((mine[2] as MoveEntry).best));
    expect(r.blunder!.caption).toBe(`Played ${notate((mine[2] as MoveEntry).played)} — a doubtful play`);
    expect(shareText(r, 'Benazar family', 'https://x.test/')).not.toContain('Move a checker');
  });
});

describe('shareText alone, at no table', () => {
  it('leaves out the missing table name and ends with the link', () => {
    const t = shareText(buildReveal({ playerId: 'me', name: 'You' }, result(game([0]), 87), []), '', 'https://x.test/');
    expect(t.split('\n')[0]).toBe('The Table · Fri 18 Dec');
    expect(t.endsWith('https://x.test/')).toBe(true);
  });
});
