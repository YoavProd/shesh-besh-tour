import { Tween } from './Tween';
import { scaleMs, scaleReadMs, toSpeed, type GameSpeed } from '../gameSpeed';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { botDoubles, botTakes, choosePlay, Level } from '../bots';
import { applyStep, closedOut, initialPosition, Move, pipCount, Player, Position, positionKey } from '../engine/board';
import { afterGame, canDouble, cubeOff, gameResult, matchWinner, newCube, ruleTag, WinKind } from '../engine/game';
import { DiceSource } from '../engine/dice';
import { positionId } from '../engine/ids';
import type { RollEntry } from '../dice-stats';
import { destinations, diceToUse, forcedRest, legalPlays, makeStep, nextSteps, resumeTurn, startTurn, Turn, turnComplete, undoSteps } from '../engine/moves';
import type { RankedPlay } from '../engine/gnubg';
import type { CubeDecision } from '../engine/gnubg';
import { bestPlay, botPlayLoss, cubeAnalysis, playedEquity, positionProbs, rankedAlts, rollLuck as measureLuck, topAlts, winChance } from './hint';
import { canMeasure, summarizeLuck } from '../luck';
import { checkerLoss, missCount, prFrom, resultLine, worstMove } from '../resultCard';
import { ResultStats, ResultStatsView } from './ResultStats';
import { botAcceptsResign, botResignOffer, botValueOfPlayingOn, Probs, ResignCtx, ResignOffer, resignOffers } from '../resign';
import { WinBar } from './WinBar';
import { CubeAdvice, doublerAdvice, takerAdvice } from '../cubeHint';
import { CubeAdviceView } from './CubeAdviceView';
import {
  addCoins,
  botById,
  finishChampMatch,
  GameCtx,
  GameSave,
  hintPrice,
  LEVEL_NAMES,
  MatchTally,
  Profile,
  recordGame,
  TABLES,
  tierById,
  withLoggedReview,
} from '../economy';
import { pushHistory } from '../history';
import { gameSum, pushSum } from '../prStats';
import { LastReview, Alt, CubeEntry, ReviewEntry, cubeEntry, describe, MoveEntry, brief, pointsOf, Tone, toneOf } from '../review';
import { explain, Explanation, playResult, Side } from '../explain';
import { WhyCard } from './WhyCard';
import { HOUSE_LEVEL, houseRng } from '../table/daily';
import { dailyResultFrom } from '../table/result';
import type { DailyResult } from '../table/types';
import { sfx } from '../sound';
import { track } from '../analytics';
import { autoFinishable, maxBearOff } from '../autoFinish';
import { Board, DiceView, Flight, lift, topSpot } from './Board';
import {
  Glyph,
  IconBook,
  IconBulb,
  IconChart,
  IconCheck,
  IconCheckCircle,
  IconChevronLeft,
  IconCoin,
  IconDice,
  IconComponent,
  IconFlag,
  IconMedal,
  IconMinus,
  IconStar,
  IconTrophy,
  IconUndo,
  tierIcon,
  venueIcon,
} from './icons';

type Phase = 'busy' | 'roll' | 'move' | 'confirm' | 'tutor' | 'bot' | 'offer' | 'botResign' | 'card';

interface Card {
  icon: IconComponent;
  title: string;
  lines: string[];
  body?: ComponentChildren;
  actions: { label: string; primary?: boolean; run: () => void }[];
  /** How the result feels: a celebration for wins (bigger for gammons and titles), a calm card for losses. */
  tone?: 'win' | 'bigwin' | 'loss' | 'neutral';
  /** Coins won (positive) or lost (negative): counted up on the card. */
  reward?: number;
  /** A short chip beside the coins (e.g. the points for a gammon). */
  badge?: string;
  /** UX-17 result card: what was played (mode, opponent, length) above the headline. */
  kicker?: string;
  /** Your PR against the bot's, the luck meter and one sentence on why. */
  stats?: ResultStatsView;
  /** Quiet ways out under the buttons (lobby, same dice). */
  links?: { label: string; run: () => void }[];
}

export interface GameProps {
  profile: Profile;
  update: (fn: (p: Profile) => Profile) => Profile;
  onExit: (tab?: 'play' | 'tour') => void;
  /** `seed` (training only): start again with the same dice. */
  onAgain: (id: string | Level, seed?: string) => void;
  onReview: () => void;
  /** Same bot, mode and length again; returns why it can't start (e.g. not enough coins), or null. */
  onRematch: (ctx: GameCtx, botId: string, length: number) => string | null;
  /** Drill the mistakes of these games (blunder-log game ids). */
  onDrill: (games: number[]) => void;
  /** The Table: today's game is over and scored (fires once, before the card's button; record and post it here). */
  onDailyEnd?: (r: DailyResult) => void;
  /** The Table: the result card's "See how the table played". */
  onDailyDone?: (r: DailyResult) => void;
}

/** Speed-aware pause: GameScreen sets this from the profile so every wait follows the Game speed setting. */
let speed: GameSpeed = 'normal';
const wait = (ms: number) => new Promise((r) => setTimeout(r, scaleMs(ms, speed)));
/** A pause while a message is on screen: Relaxed lengthens it, Quick keeps it long enough to read. */
const waitRead = (ms: number) => new Promise((r) => setTimeout(r, scaleReadMs(ms, speed)));
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** A pip count that rolls to its new value, so each move reads as progress (no jump). */
function PipNum({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 450);
      const v = Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3)));
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown}</>;
}

/** The cube as a medal: the value it would be at, big, for doubling and the double offer. */
function CubeCrest({ value }: { value: number }) {
  return (
    <div class="card-icon crest cube-crest" aria-hidden="true">
      <span class="cube-value">{value}</span>
    </div>
  );
}

const signedCoins = (n: number) => {
  const r = Math.round(n);
  return (r < 0 ? '−' : r > 0 ? '+' : '') + fmt(Math.abs(r));
};

/** The coins won or lost at the end of a game: counts up from zero once the card has landed. */
function Reward({ value, badge }: { value: number; badge?: string }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) return;
    const t = window.setTimeout(() => setShown(value), 450);
    return () => window.clearTimeout(t);
  }, [value]);
  return (
    <div class="reward-row">
      <div class="reward">
        <IconCoin size={20} />
        <span class="reward-num">
          <Tween value={shown} format={signedCoins} />
        </span>
      </div>
      {badge && (
        <span class="result-badge" aria-label={`Worth ${badge.replace('×', '')} points`}>
          {badge}
        </span>
      )}
    </div>
  );
}

/** UX-17: the coins in small type under the result (counted up, except under reduced motion). */
function Coins({ value, badge }: { value: number; badge?: string }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still) return;
    const t = window.setTimeout(() => setShown(value), 450);
    return () => window.clearTimeout(t);
  }, [value]);
  return (
    <p class="rc-coins">
      <Tween value={shown} format={signedCoins} /> coins
      {badge && <span class="rc-badge"> · worth {badge.replace('×', '')} points</span>}
    </p>
  );
}

interface Coach {
  tone: Tone;
  title: string;
  /** Short lines under the title: what you played vs the best play, and one reason. */
  lines: [string, string][];
  /** Set when your play was not the best one: the position before it and the better play, for "Show me". */
  replay?: { start: Position; best: Move[] };
  /** The comparison behind the reason, shown by "Why?". */
  explain?: Explanation;
}

const GRADE_TITLE: Record<Tone, string> = { best: 'Best move', good: 'Good move', doubtful: 'Not ideal', error: 'Mistake', blunder: 'Big mistake' };
const short = (w: string) => w;

function grade(loss: number, played: Move[], best: Move[], reason: string): Coach {
  const tone = toneOf(loss);
  if (tone === 'best') return { tone, title: GRADE_TITLE.best, lines: [['', `${brief(played)} is the engine's top choice.`]] };
  return { tone, title: `${GRADE_TITLE[tone]} · −${loss.toFixed(2)}`, lines: [['You', brief(played)], ['Best', brief(best)], ['', short(reason)]] };
}

function diceView(owner: Player, d: [number, number], remaining: number[]): DiceView {
  const values = diceToUse(d);
  const usedLeft: Record<number, number> = {};
  for (const v of values) usedLeft[v] = (usedLeft[v] ?? 0) + 1;
  for (const r of remaining) usedLeft[r]--;
  const used = values.map((v) => (usedLeft[v] > 0 ? (usedLeft[v]--, true) : false));
  return { owner, values, used };
}

const sideOf = (a: Alt): Side => ({ moves: a.moves, equity: a.equity, probs: a.probs });

/**
 * Why `best` beats the play that ended in `played` (or, when you played the best, the runner-up).
 * Uses the ranked alternatives when they are there, else compares with your play without the engine's numbers.
 */
function explainPlay(start: Position, best: RankedPlay, alts: Alt[] | undefined, played: Position | null, madeMoves: Move[], opp: string, playedEquity?: number): Explanation {
  const top: Side = alts?.[0]
    ? sideOf(alts[0])
    : { moves: best.play.moves, result: best.play.result, equity: best.equity, probs: [best.win, best.winGammon, best.winBackgammon, best.loseGammon, best.loseBackgammon] };
  if (!played) return explain(start, top, alts?.[1] ? sideOf(alts[1]) : null, opp, 'the next best move');
  const mine = alts?.find((a) => positionKey(playResult(start, a.moves)) === positionKey(played));
  return explain(start, top, mine ? sideOf(mine) : { moves: madeMoves, result: played, equity: playedEquity }, opp, 'your move');
}

export function GameScreen({ profile, update, onExit, onAgain, onReview, onRematch, onDrill, onDailyEnd, onDailyDone }: GameProps) {
  speed = toSpeed(profile.gameSpeed);
  const g = useRef<GameSave>(profile.game!);
  const alive = useRef(true);
  const flightKey = useRef(0);
  const offerAnswer = useRef<((take: boolean) => void) | null>(null);
  // The bot's own resignation: what it offers, your answer, and the levels you refused this game.
  const [botOffer, setBotOffer] = useState<ResignOffer | null>(null);
  const botResignAnswer = useRef<((accept: boolean) => void) | null>(null);
  const botRefused = useRef<WinKind[]>([]);
  useEffect(() => () => void (alive.current = false), []);

  const ctx = g.current.ctx;
  const bot = botById(g.current.botId);
  const table = ctx.type === 'table' ? TABLES.find((t) => t.id === ctx.id)! : null;
  const training = ctx.type === 'train' ? ctx : null;
  /** The Table's daily game: a money game vs the day's House, no aids, no coins or stats. */
  const daily = ctx.type === 'daily' ? ctx : null;
  const tier = ctx.type === 'champ' && profile.champ ? tierById(profile.champ.tier) : null;

  const [pos, setPos] = useState(g.current.pos);
  const [cube, setCube] = useState(g.current.cube);
  const [match, setMatch] = useState(g.current.match);
  const [phase, setPhase] = useState<Phase>('busy');
  const [turn, setTurn] = useState<Turn | null>(null);
  const forcedTail = useRef(0); // steps the app auto-played after your last choice: Undo takes them back together with that choice
  const undoHeld = useRef<{ timer: number; fired: boolean }>({ timer: 0, fired: false });
  const [selected, setSelected] = useState<number | null>(null);
  const [dice, setDice] = useState<DiceView | null>(null);
  // The last two dice thrown by either side: they rest on the board until you roll again.
  const [lastRoll, setLastRoll] = useState<[number, number] | undefined>();
  const [flight, setFlight] = useState<Flight | null>(null);
  const [burst, setBurst] = useState<{ key: number; xy: [number, number] } | null>(null);
  const [note, setNote] = useState('');
  const [card, setCard] = useState<Card | null>(null);
  const [cardNote, setCardNote] = useState('');
  const [hint, setHint] = useState<RankedPlay | null>(null);
  /** Why the hint is the best play, once the runner-up has been searched; and the open "numbers" card. */
  const [hintWhy, setHintWhy] = useState<Explanation | null>(null);
  const [whyCard, setWhyCard] = useState<{ ex: Explanation; title: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  /** Tutor: the play just made loses `loss`; `best` is what the engine prefers. */
  const [tutorWarn, setTutorWarn] = useState<{ loss: number; best: RankedPlay; ex: Explanation } | null>(null);
  // Training: the live cube hint (shown before you roll, or when the bot doubles you), and the bot's cube analysis for its offer.
  const [cubeAdvice, setCubeAdvice] = useState<CubeAdvice | null>(null);
  const offerJob = useRef<Promise<CubeDecision | null> | null>(null);
  // Training: your win chance at the start of each of your turns, and what it was the turn before.
  const [win, setWin] = useState<{ now: number; prev: number | null; n: number } | null>(null);
  // GNU Backgammon's answer for the current roll, started in the background as soon as the dice land.
  const hintJob = useRef<Promise<RankedPlay | null> | null>(null);
  const [coach, setCoach] = useState<Coach | null>(null);
  const [askDouble, setAskDouble] = useState(false);
  // Resign dialog: the level picked, what the bot said to levels it refused (per position), and in training the bot's own estimate.
  const [askResign, setAskResign] = useState(false);
  // Auto-finish paused for this game: the dice and the bear-off are yours until you resume.
  const [autoPaused, setAutoPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = autoPaused;
  const [resignPick, setResignPick] = useState<WinKind>('single');
  const [resignRefused, setResignRefused] = useState<{ key: string; kinds: WinKind[]; said: string } | null>(null);
  const [resignProbs, setResignProbs] = useState<Probs | null>(null);
  const [resignBusy, setResignBusy] = useState(false);
  const [coachMarks, setCoachMarks] = useState<number[]>([]);
  // Ratings run one after another; the end-of-game score waits for the last one.
  const rating = useRef<Promise<void>>(Promise.resolve());
  const rateSeq = useRef(0);
  const price = hintPrice(ctx, profile.champ?.tier);
  /** Competition mode hides every aid while you play; the review afterwards shows it all. */
  const aids = !profile.competition && !daily;
  const showPips = aids || !!daily || !profile.hidePips;

  const persist = (patch: Partial<GameSave>) => {
    g.current = { ...g.current, ...patch };
    update((p) => ({ ...p, game: g.current }));
  };

  // Every die of the game, both sides and the opening roll, comes from this one seeded source (the bots' own play noise is a separate stream).
  const src = useRef<DiceSource>(null as unknown as DiceSource);
  if (!src.current) src.current = new DiceSource(g.current.seed, g.current.used);
  /** Log a roll and save how far the generator has advanced, together, so a resume continues the same sequence. */
  // Each roll also keeps the position and cube it was rolled into, so its luck can be measured (from PR #24, SH-2).
  const logRoll = (by: Player, d: [number, number], at: Position, extra: Partial<GameSave> = {}, open = false) => {
    const { value: cv, owner: co } = g.current.cube;
    const entry: RollEntry = { by, d, pid: positionId(at, by), cv, co, ...(open ? { open } : {}) };
    persist({ ...extra, used: src.current.used, rollLog: [...g.current.rollLog, entry] });
  };
  const rollFor = (by: Player, at: Position): [number, number] => {
    const d = src.current.roll();
    logRoll(by, d, at);
    return d;
  };

  const animateStep = async (before: Position, owner: Player, m: Move, ms: number): Promise<Position> => {
    const after = applyStep(before, owner, m.from, m.die).pos;
    if (ms > 0) {
      setPos(lift(before, owner, m.from));
      setFlight({ key: ++flightKey.current, owner, from: topSpot(before, owner, m.from), to: topSpot(after, owner, m.to), ms: scaleMs(ms, speed) });
      await wait(ms);
    }
    setFlight(null);
    setPos(after);
    sfx(m.hit ? 'hit' : 'move');
    if (m.hit && ms > 0) {
      setBurst({ key: ++flightKey.current, xy: topSpot(after, owner, m.to) });
      setTimeout(() => setBurst(null), 700);
    }
    return after;
  };

  // ---- game flow -------------------------------------------------------

  /** Hints, coach notes and cube advice belong to one position: nothing carries into the next game of a match. */
  const clearAdvice = () => {
    rateSeq.current++; // a rating still running for the last game's final play must not land on the new game
    hintJob.current = null;
    setHint(null);
    setHintWhy(null);
    setWhyCard(null);
    setCoach(null);
    setCoachMarks([]);
    setTutorWarn(null);
    setCubeAdvice(null);
  };

  const startGame = async () => {
    botRefused.current = [];
    clearAdvice();
    setTurn(null);
    setSelected(null);
    setNote('');
    const p0 = initialPosition();
    const c = newCube();
    setCard(null);
    setPos(p0);
    setCube(c);
    setCardNote('');
    persist({ pos: p0, cube: c, toAct: 0, dice: null, fresh: false, rollFrom: g.current.rollLog.length, botLoss: [] });
    setPhase('busy');
    const { first, dice: d } = src.current.opening();
    // Saved with the dice, so quitting during the pause resumes this very opening roll.
    logRoll(first, d, p0, first === 0 ? { toAct: 0, dice: d } : { toAct: 1, dice: [d[1], d[0]] }, true);
    sfx('roll');
    setNote(`Opening roll: you ${d[0]}, ${bot.name} ${d[1]}. ${first === 0 ? 'You start.' : `${bot.name} starts.`}`);
    await waitRead(1600);
    if (!alive.current) return;
    if (first === 0) beginHuman(p0, d);
    else botTurn(p0, [d[1], d[0]]);
  };

  const beginHuman = async (p: Position, d: [number, number], made: Move[] = []) => {
    persist({ pos: p, toAct: 0, dice: d, made });
    let t = resumeTurn(startTurn(p, 0, d), made);
    setPos(t.pos);
    setTurn(t);
    setSelected(null);
    setHint(null);
    setHintWhy(null);
    setWhyCard(null);
    setCoach(null);
    setCoachMarks([]);
    rateSeq.current++;
    setLastRoll(d);
    setDice(diceView(0, d, t.remaining));
    if (made.length > 0 && turnComplete(t)) {
      if (profile.commit !== 'confirm') return finishHuman(t, false);
      hintJob.current = null;
      setNote('');
      return setPhase('confirm'); // saved with a finished turn waiting for Confirm
    }
    if (t.maxLen === 0) {
      setPhase('busy');
      setNote('No legal moves. Your turn passes.');
      await waitRead(1600);
      return botTurn(p);
    }
    const race = profile.autoFinish && !pausedRef.current && made.length === 0 && autoFinishable(p);
    if ((t.targets.size === 1 && made.length === 0) || race) {
      setPhase('busy');
      setNote(race ? 'Race is decided. Bearing off for you.' : 'Only one way to play. Moving for you.');
      await wait(600);
      let cur = p;
      for (const m of (race ? maxBearOff(p, 0, d)! : legalPlays(p, 0, d)[0]).moves) {
        cur = await animateStep(cur, 0, m, 260);
        t = makeStep(t, m.from, m.die);
        setDice(diceView(0, d, t.remaining));
      }
      await wait(500);
      return finishHuman(t, false);
    }
    setNote('');
    setPhase('move');
    hintJob.current = bestPlay(p, 0, d, g.current.cube.owner);
  };

  /** Training: compare the play just made with GNU Backgammon's 2-ply best (started when the dice landed). */
  const rateMove = async (t: Turn, job: Promise<RankedPlay | null> | null) => {
    const seq = ++rateSeq.current;
    const stale = () => !alive.current || rateSeq.current !== seq;
    const cubeOwner = g.current.cube.owner;
    const best = await (job ?? bestPlay(t.start, 0, t.dice, cubeOwner));
    if (!best) return;
    const same = positionKey(best.play.result) === positionKey(t.pos);
    const eq = same ? best.equity : await playedEquity(t.start, 0, t.dice, cubeOwner, t.pos);
    if (eq === null) return;
    // A play the 0-ply filter skipped can score at or above the hint's pick at 2-ply: that's a best move too.
    const loss = Math.max(0, best.equity - eq);
    const playedBest = same || loss === 0;
    // shortcut: re-searches the position once more, merge with bestPlay/playedEquity if rating gets slow
    const alts = (await rankedAlts(t.start, 0, t.dice, cubeOwner, t.pos)) ?? undefined;
    const ex = explainPlay(t.start, best, alts, playedBest ? null : t.pos, t.made, bot.name);
    const entry: MoveEntry = {
      start: t.start,
      dice: t.dice,
      played: t.made,
      best: playedBest ? t.made : best.play.moves,
      loss,
      playedText: describe(t.made),
      bestText: describe(playedBest ? t.made : best.play.moves),
      why: ex.headline,
      more: ex.details,
      theme: ex.theme,
      bestWin: best.win,
      alts,
    };
    persist({ review: [...(g.current.review ?? []), entry] });
    if (stale()) return;
    if (!aids) return;
    setCoachMarks(playedBest ? [] : pointsOf(best.play.moves));
    const coachNow = { ...grade(playedBest ? 0 : loss, t.made, best.play.moves, entry.why), explain: ex };
    setCoach(playedBest ? coachNow : { ...coachNow, replay: { start: t.start, best: best.play.moves } });
  };

  /** "Show me": rewind to the position before your play, play the better one, then come back. Only on your own turn. */
  const showMe = async () => {
    const r = coach?.replay;
    if (!r || phase !== 'roll') return;
    const now = pos;
    setPhase('busy');
    setCoachMarks([]);
    let cur = r.start;
    setPos(cur);
    await wait(600);
    for (const m of r.best) {
      if (!alive.current) return;
      cur = await animateStep(cur, 0, m, 650);
      await wait(250);
    }
    await wait(1100);
    if (!alive.current) return;
    setPos(now);
    setCoachMarks(pointsOf(r.best));
    setPhase('roll');
  };

  /** Training: rate a cube decision (analysis started earlier as `job`) once the earlier ratings are done. */
  const rateCube = (job: Promise<CubeDecision | null> | null, doubler: Player, action: CubeEntry['action']) => {
    if (!job) return;
    const { pos: start, cube } = g.current;
    rating.current = rating.current
      .then(async () => {
        const d = await job;
        const e = d && cubeEntry(start, cube, doubler, action, d, doubler === 0 ? bot.name : 'you');
        if (e) persist({ review: [...(g.current.review ?? []), e] });
      })
      .catch(() => {});
  };

  // Training: analyse the cube while the human decides whether to double or just roll.
  const cubeJob = useRef<Promise<CubeDecision | null> | null>(null);
  useEffect(() => {
    cubeJob.current = phase === 'roll' && canDouble(cube, 0, match) ? cubeAnalysis(pos, 0, cube.owner) : null;
  }, [phase]);

  useEffect(() => setCubeAdvice(null), [phase]);

  // Training: re-read your win chance each time it's your turn to roll, so the bar shows how the game swings.
  useEffect(() => {
    if (!training || !aids || phase !== 'roll') return;
    let live = true;
    winChance(pos, 0).then((w) => live && w !== null && setWin((o) => (o && Math.abs(o.now - w) < 1e-9 ? o : { now: w, prev: o ? o.now : null, n: (o?.n ?? 0) + 1 })));
    return () => void (live = false);
  }, [phase, pos]);

  /** Training: show or hide gnubg's cube advice, before you roll (`offer` false) or when the bot has doubled you. */
  const toggleCubeHint = async (offer: boolean) => {
    if (cubeAdvice) return setCubeAdvice(null);
    if (thinking) return;
    setThinking(true);
    const job = offer ? offerJob.current : (cubeJob.current ??= cubeAnalysis(pos, 0, cube.owner));
    const d = await job;
    setThinking(false);
    if (!alive.current) return;
    if (!d) return setNote("The hint engine hasn't downloaded yet. Open the app once while online.");
    setCubeAdvice(offer ? takerAdvice(d, pos, bot.name) : doublerAdvice(d, bot.name, pos));
  };

  /** Your turn is complete: with the tutor on in training, check the play first and warn if it's a mistake. */
  const endTurn = async (t: Turn) => {
    const limit = profile.tutor;
    if (!training || !aids || !limit || t.made.length === 0) return finishHuman(t);
    setPhase('busy');
    setNote('Checking your play…');
    const job = hintJob.current ?? bestPlay(t.start, 0, t.dice, g.current.cube.owner);
    hintJob.current = job;
    const best = await job;
    const same = best && positionKey(best.play.result) === positionKey(t.pos);
    const eq = best && !same ? await playedEquity(t.start, 0, t.dice, g.current.cube.owner, t.pos) : best?.equity;
    if (!alive.current) return;
    setNote('');
    const loss = best && eq != null ? Math.max(0, best.equity - eq) : 0;
    if (!best || loss < limit) return finishHuman(t);
    sfx('lose');
    setTutorWarn({ loss, best, ex: explainPlay(t.start, best, undefined, t.pos, t.made, bot.name, eq ?? undefined) });
    setPhase('tutor');
  };

  const finishHuman = (t: Turn, rate = true) => {
    if (rate && t.made.length > 0) {
      const job = hintJob.current;
      rating.current = rating.current.then(() => rateMove(t, job)).catch(() => {});
    }
    setTurn(null);
    setSelected(null);
    setDice(null);
    setHint(null);
    setHintWhy(null);
    setNote('');
    const r = gameResult(t.pos);
    if (r) return endGame(r.winner, r.multiplier * g.current.cube.value, r.kind);
    persist({ pos: t.pos, toAct: 1, dice: null, made: [] });
    botTurn(t.pos);
  };

  const botTurn = async (p: Position, opening?: [number, number]) => {
    setPhase('bot');
    setTurn(null);
    setSelected(null);
    await wait(500);
    if (!alive.current) return;
    const cur = g.current;
    // A lost game: the bot may resign before it rolls, and you choose whether to accept.
    if (!opening) {
      const offer = botResignOffer(await positionProbs(p, 1), { cube: cur.cube, match: cur.match, met: profile.met }, botRefused.current);
      if (!alive.current) return;
      if (offer) {
        setBotOffer(offer);
        setPhase('botResign');
        const accept = await new Promise<boolean>((res) => (botResignAnswer.current = res));
        setBotOffer(null);
        if (accept) return endGame(0, offer.points, offer.kind, false, 'bot');
        botRefused.current = [...botRefused.current, offer.kind];
        setPhase('bot');
      }
    }
    if (!opening && canDouble(cur.cube, 1, cur.match) && botDoubles(bot.level, p, 1, { match: cur.match, cube: cur.cube, met: profile.met })) {
      sfx('coin');
      setPhase('offer');
      const job = cubeAnalysis(p, 1, cur.cube.owner);
      offerJob.current = job;
      const take = await new Promise<boolean>((res) => (offerAnswer.current = res));
      rateCube(job, 1, take ? 'take' : 'pass');
      if (!take) return endGame(1, cur.cube.value, 'single', true);
      const c = { value: cur.cube.value * 2, owner: 0 as Player };
      setCube(c);
      persist({ cube: c });
      setPhase('bot');
    }
    const d = opening ?? rollFor(1, p);
    persist({ pos: p, toAct: 1, dice: d }); // a resumed bot turn keeps these dice
    const remaining = diceToUse(d);
    sfx('roll');
    setNote('');
    setLastRoll(d);
    setDice(diceView(1, d, remaining));
    await wait(700);
    const play = daily ? choosePlay(HOUSE_LEVEL, p, 1, d, houseRng) : choosePlay(bot.level, p, 1, d); // the House answers identical positions identically
    if (play.moves.length) {
      // Rate the bot's play like yours, for its PR on the result card. Posted now so it runs while the checkers move.
      const job = botPlayLoss(p, d, g.current.cube.owner, play.result);
      rating.current = rating.current
        .then(async () => {
          const l = await job;
          if (l !== null) persist({ botLoss: [...(g.current.botLoss ?? []), l] });
        })
        .catch(() => {});
    }
    if (play.moves.length === 0) {
      setNote(`${bot.name} can't move.`);
      await waitRead(1200);
    }
    let now = p;
    for (const m of play.moves) {
      if (!alive.current) return;
      now = await animateStep(now, 1, m, 380);
      remaining.splice(remaining.indexOf(m.die), 1);
      setDice(diceView(1, d, remaining));
      await wait(90);
    }
    if (!alive.current) return;
    const r = gameResult(now);
    if (r) return endGame(r.winner, r.multiplier * g.current.cube.value, r.kind);
    await wait(350);
    setDice(null);
    setNote('');
    persist({ pos: now, toAct: 0, dice: null, made: [] });
    setPhase('roll');
  };

  const offerDouble = async () => {
    setPhase('busy');
    rateCube(cubeJob.current, 0, 'double');
    setNote(`You offer ${bot.name} a double…`);
    await wait(1000);
    const cur = g.current;
    if (botTakes(bot.level, cur.pos, 1, bot.takesAll, { match: cur.match, cube: cur.cube, met: profile.met })) {
      const c = { value: cur.cube.value * 2, owner: 1 as Player };
      setCube(c);
      persist({ cube: c });
      setNote(`${bot.name} takes! The game is now worth ${c.value}×.`);
      setPhase('roll');
    } else {
      endGame(0, cur.cube.value, 'single', true);
    }
  };

  const endGame = (winner: Player, points: number, kind: WinKind, dropped = false, resigned: false | true | 'bot' = false) => {
    const won = winner === 0;
    track('game_end', { mode: ctx.type, level: bot.level, won, kind, ...(resigned ? { resigned: true } : {}), ...(dropped ? { dropped: true } : {}) });
    sfx(won ? 'win' : 'lose');
    setPhase('card');
    setTurn(null);
    setDice(null);
    setNote('');
    const before = g.current.match;
    const m = afterGame(before, winner, points);
    setMatch(m);
    const how = resigned === 'bot'
      ? `${bot.name} resigned ${kind === 'single' ? 'a single game' : `a ${kind}`}.`
      : resigned
      ? `You resigned ${kind === 'single' ? 'a single game' : `a ${kind}`}.`
      : dropped
      ? won
        ? `${bot.name} dropped your double.`
        : 'You dropped the double.'
      : kind === 'gammon'
        ? 'Gammon! Worth double.'
        : kind === 'backgammon'
          ? 'Backgammon! Worth triple.'
          : '';
    const cubeLine = g.current.cube.value > 1 && !dropped && !resigned ? `Cube was at ${g.current.cube.value}×.` : '';

    // Every mode rates your moves: wait for the last rating, then keep the game for review and the blunder log.
    const saveReview = (clearGame: boolean) => {
      const entries = g.current.review ?? [];
      const done: LastReview | null = entries.length
        ? { botId: bot.id, won, entries, at: Date.now(), seed: g.current.seed, rollLog: g.current.rollLog.slice(g.current.rollFrom ?? 0), points: won ? points : -points }
        : null;
      update((p) =>
        withLoggedReview(
          {
            ...p,
            game: clearGame ? null : p.game && { ...p.game, review: [] },
            tutorialDone: true,
            lastReview: done ?? p.lastReview,
            history: done ? pushHistory(p.history, done) : p.history,
            prLog: done ? pushSum(p.prLog, gameSum(done, { mode: ctx.type, length: g.current.match.length })) : p.prLog,
          },
          entries.length ? undefined : null,
        ),
      );
      return { entries, at: done?.at };
    };
    const scoring = () => setCard({ icon: IconChart, title: 'Reviewing your game…', lines: ['Scoring each of your moves and measuring the dice.'], actions: [] });

    /** UX-17: this game's numbers for the card: rated checker loss per side, net luck, misses worth drilling. */
    const measure = async (entries: ReviewEntry[], at: number | undefined): Promise<MatchTally> => {
      const log = g.current.rollLog.slice(g.current.rollFrom ?? 0);
      const per = canMeasure(log) ? await measureLuck(log) : null;
      const bl = g.current.botLoss ?? [];
      return {
        me: checkerLoss(entries),
        bot: [bl.reduce((a, b) => a + b, 0), bl.length],
        luck: summarizeLuck(log, per ?? undefined)?.net ?? null,
        n: 1,
        games: at ? [at] : [],
        misses: missCount(entries),
      };
    };
    const statsOf = (t: MatchTally, worst: number | null): ResultStatsView => {
      const myPr = prFrom(...t.me);
      const botPr = prFrom(...t.bot);
      // Over a match the luck is read per game, so the words and the meter mean the same as after one game.
      const luck = t.luck === null ? null : t.luck / Math.max(1, t.n ?? 1);
      return { myPr, botPr, luck, bot: bot.name, line: resultLine({ won, myPr, botPr, luck, worstMove: worst }) };
    };
    /** The learning steps: Review, and a drill of this game's (or match's) misses when there were any. */
    const reviewAction = (entries: ReviewEntry[]) => (entries.length ? [{ label: 'Review', run: onReview }] : []);
    const drillAction = (t: MatchTally) => (t.misses > 0 && t.games.length ? [{ label: 'Drill misses', run: () => onDrill(t.games) }] : []);
    const rematch = (c: GameCtx) => ({
      label: 'Rematch',
      primary: true,
      run: () => {
        const err = onRematch(c, bot.id, g.current.match.length);
        if (err) setCardNote(err);
      },
    });
    const vs = `vs ${bot.name}`;

    if (training) {
      scoring();
      rating.current.then(async () => {
        const { entries, at } = saveReview(true); // practice: no coins, no stats; mistakes go to the blunder log
        const t = await measure(entries, at);
        if (!alive.current) return;
        setCard({
          icon: won ? IconStar : IconChart,
          tone: won ? 'win' : 'neutral',
          kicker: `Practice ${vs}${match.length ? ` · ${match.length}-point match` : ''}`,
          title: won ? (kind === 'single' ? 'You won' : kind === 'gammon' ? 'You won a gammon' : 'You won a backgammon') : `${bot.name} won`,
          lines: [how, entries.length ? '' : 'No moves to rate this game.'].filter(Boolean),
          stats: entries.length ? statsOf(t, worstMove(entries)) : undefined,
          actions: [...reviewAction(entries), rematch(training), ...drillAction(t)],
          links: [
            { label: 'Same dice again', run: () => onAgain(training.level, g.current.seed) },
            { label: 'Lobby', run: () => onExit('play') },
          ],
        });
      });
      return;
    }

    if (daily) {
      scoring();
      rating.current.then(async () => {
        const { entries, at } = saveReview(true); // like practice: no coins, no stats; the review, blunder log and PR log keep it
        const lr: LastReview = { botId: bot.id, won, entries, at: at ?? Date.now(), seed: g.current.seed, points: won ? points : -points };
        const r = dailyResultFrom(lr, daily.day, bot.id, resigned === true);
        onDailyEnd?.(r);
        if (!alive.current) return;
        // One scale only, the one the reveal uses: accuracy out of 100, higher is better (no PR or luck here).
        const score = r.accuracy === null ? 'No moves to rate this game.' : `Your accuracy today: ${r.accuracy}/100. Sealed until the table sees it.`;
        setCard({
          icon: won ? IconStar : IconChart,
          tone: won ? (kind === 'single' ? 'win' : 'bigwin') : 'neutral',
          kicker: `Today's dice ${vs}`,
          title: won ? (kind === 'single' ? 'You won' : kind === 'gammon' ? 'You won a gammon' : 'You won a backgammon') : `${bot.name} won`,
          lines: [how, cubeLine, score].filter(Boolean),
          actions: [{ label: 'See how the table played', primary: true, run: () => onDailyDone?.(r) }],
        });
      });
      return;
    }

    if (table) {
      // A table match settles each game as it ends: the points actually scored (capped at what the winner needed) times the stake.
      const inMatch = m.length > 0;
      const over = !inMatch || matchWinner(m) !== null;
      const scored = inMatch ? Math.min(points, m.length - before.score[winner]) : points;
      const delta = table.stake * scored * (won ? 1 : -1);
      const total = (g.current.matchCoins ?? 0) + delta;
      scoring();
      rating.current.then(async () => {
        const { entries, at } = saveReview(over);
        const t = await measure(entries, at);
        if (!over) {
          const next: GameSave = { ...g.current, match: m, cube: newCube(), pos: initialPosition(), toAct: 0, dice: null, fresh: true, review: [], botLoss: [], matchCoins: total };
          g.current = next;
          update((p) => ({ ...recordGame(addCoins({ ...p, game: next }, delta), bot.id, won, kind, won ? delta : 0), tutorialDone: true }));
        } else update((p) => ({ ...recordGame(addCoins({ ...p, game: null }, delta), bot.id, won, kind, won ? delta : 0), tutorialDone: true }));
        if (!alive.current) return;
        const matchWon = matchWinner(m) === 0;
        setCard({
          // A loss gets the chart icon: the game is reviewed next, not scolded.
          icon: won ? IconStar : IconChart,
          tone: won ? (kind === 'single' ? 'win' : 'bigwin') : 'loss',
          reward: delta,
          badge: won && scored > 1 ? `×${scored}` : undefined,
          kicker: inMatch ? `${table.name} · ${m.length}-point match ${vs} · score ${m.score[0]}–${m.score[1]}` : `${table.name} · single game ${vs}`,
          title: !inMatch
            ? won ? (kind === 'single' ? 'You won' : kind === 'gammon' ? 'Gammon!' : 'Backgammon!') : `${bot.name} won`
            : !over
              ? won ? `Game to you (+${scored})` : `Game to ${bot.name} (+${scored})`
              : matchWon ? `You won the match ${m.score[0]}–${m.score[1]}` : `${bot.name} won the match ${m.score[1]}–${m.score[0]}`,
          lines: [
            won && kind !== 'single' && !dropped && !resigned ? '' : how,
            cubeLine,
            inMatch ? `${over ? 'Match total' : 'Match so far'}: ${total > 0 ? '+' : total < 0 ? '−' : ''}${fmt(Math.abs(total))} coins` : '',
            !over && m.crawford ? 'Crawford game next: no doubling.' : '',
          ].filter(Boolean),
          stats: entries.length ? statsOf(t, worstMove(entries)) : undefined,
          actions: !over
            ? [...reviewAction(entries), { label: 'Next game', primary: true, run: startGame }, ...drillAction(t)]
            : [...reviewAction(entries), rematch({ type: 'table', id: table.id }), ...drillAction(t)],
          links: over ? [{ label: 'Lobby', run: () => onExit('play') }] : undefined,
        });
      });
      return;
    }

    // Championship match: each game adds to the match's running totals.
    const addUp = (a: MatchTally | undefined, b: MatchTally): MatchTally =>
      a
        ? {
            me: [a.me[0] + b.me[0], a.me[1] + b.me[1]],
            bot: [a.bot[0] + b.bot[0], a.bot[1] + b.bot[1]],
            luck: a.luck === null || b.luck === null ? null : a.luck + b.luck,
            n: (a.n ?? 1) + (b.n ?? 1),
            games: [...a.games, ...b.games],
            misses: a.misses + b.misses,
          }
        : b;
    const kicker = `${m.length}-point match ${vs}`;
    if (matchWinner(m) === null) {
      scoring();
      rating.current.then(async () => {
        const { entries, at } = saveReview(false); // the next game of the match starts with a fresh list
        const t = await measure(entries, at);
        const next: GameSave = { ...g.current, match: m, cube: newCube(), pos: initialPosition(), toAct: 0, dice: null, fresh: true, review: [], botLoss: [], tally: addUp(g.current.tally, t) };
        g.current = next;
        update((p) => ({ ...recordGame({ ...p, game: next }, bot.id, won, kind, 0), tutorialDone: true }));
        if (!alive.current) return;
        setCard({
          icon: won ? IconCheck : IconMinus,
          tone: won ? (kind === 'single' ? 'win' : 'bigwin') : 'neutral',
          kicker: `${kicker} · score ${m.score[0]}–${m.score[1]}`,
          title: won ? `Game to you (+${points})` : `Game to ${bot.name} (+${points})`,
          lines: [how, m.crawford ? 'Crawford game next: no doubling.' : ''].filter(Boolean),
          stats: entries.length ? statsOf(t, worstMove(entries)) : undefined,
          actions: [...reviewAction(entries), { label: 'Next game', primary: true, run: startGame }, ...drillAction(t)],
        });
      });
      return;
    }
    scoring();
    rating.current.then(async () => {
      const { entries, at } = saveReview(true);
      const t = addUp(g.current.tally, await measure(entries, at));
      let prize = 0;
      const after = update((p) => {
        const r = finishChampMatch(recordGame({ ...p, game: null, tutorialDone: true }, bot.id, won, kind, 0), won);
        prize = r.prize;
        return r.profile;
      });
      const result = after.champ?.result;
      if (prize > 0) setTimeout(() => sfx('coin'), 600);
      if (!alive.current) return;
      setCard({
        icon: result === 'champion' ? IconTrophy : result === 'runnerUp' ? IconMedal : won ? IconCheckCircle : IconChart,
        tone: result === 'champion' ? 'bigwin' : won ? 'win' : 'neutral',
        reward: prize > 0 ? prize : undefined,
        kicker,
        title: won ? `You won ${m.score[0]}–${m.score[1]}` : `You lost ${m.score[0]}–${m.score[1]}`,
        lines: [result === 'champion' ? 'Champion!' : result === 'runnerUp' ? 'Runner-up.' : won ? 'On to the next round.' : `${bot.name} knocks you out.`],
        stats: t.me[1] || t.bot[1] ? statsOf(t, null) : undefined,
        actions: [...reviewAction(entries), { label: 'Bracket', primary: true, run: () => onExit('tour') }, ...drillAction(t)],
      });
    });
  };

  // Start or resume.
  useEffect(() => {
    const s = g.current;
    console.info(`[dice] seed ${s.seed} v${s.diceVersion} used ${s.used}`); // the seed is for logs only, never shown in the UI
    if (s.fresh) startGame();
    else if (s.toAct === 1) botTurn(s.pos, s.dice ?? undefined);
    else if (s.dice) beginHuman(s.pos, s.dice, s.made);
    else setPhase('roll');
  }, []);

  // ---- human input ----------------------------------------------------

  const movable = useMemo(() => (turn && phase === 'move' ? [...new Set(nextSteps(turn).map((m) => m.from))] : []), [turn, phase]);
  const dests = useMemo(
    () => (turn && phase === 'move' && selected !== null ? destinations(turn, selected) : new Map<number, Move[]>()),
    [turn, phase, selected],
  );

  const playPath = async (path: Move[], animate: boolean, base = turn, forced = false) => {
    if (!base) return;
    if (!forced) forcedTail.current = 0;
    setPhase('busy');
    setSelected(null);
    let u = base;
    let cur = base.pos;
    for (const m of path) {
      cur = await animateStep(cur, 0, m, animate ? 180 : 0);
      u = makeStep(u, m.from, m.die);
      setDice(diceView(0, u.dice, u.remaining));
      persist({ made: u.made });
    }
    setTurn(u);
    // Default: no Done button, a finished turn ends by itself, and a forced remainder is played for you. With commit 'confirm' it waits for Confirm.
    if (turnComplete(u)) {
      if (profile.commit === 'confirm') return setPhase('confirm'); // you chose these moves: wait for Confirm, Undo still works
      await wait(350);
      return endTurn(u);
    }
    const rest = forcedRest(u);
    if (rest && rest.length) {
      setNote('Only one way to finish. Moving for you.');
      await wait(300);
      setNote('');
      forcedTail.current += rest.length;
      return playPath(rest, true, u, true);
    }
    setPhase('move');
  };

  const onTap = (pip: number | null) => {
    if (phase !== 'move' || !turn) return;
    if (pip !== null && selected !== null && dests.has(pip)) return playPath(dests.get(pip)!, true);
    if (pip !== null && movable.includes(pip)) {
      const d = destinations(turn, pip);
      if (d.size === 1) return playPath([...d.values()][0], true);
      return setSelected(pip === selected ? null : pip);
    }
    setSelected(null);
  };

  const onDrop = (from: number, to: number | null) => {
    if (phase !== 'move' || !turn) return;
    const d = destinations(turn, from);
    if (to !== null && d.has(to)) return playPath(d.get(to)!, false);
    setSelected(from); // show where it can go instead
  };

  /** Take back the last choice (with any forced steps played after it), or the whole turn when `all`. */
  const undo = (all = false) => {
    if (!turn || turn.made.length === 0 || (phase !== 'move' && phase !== 'confirm' && phase !== 'tutor')) return;
    setTutorWarn(null);
    const u = undoSteps(turn, all ? turn.made.length : forcedTail.current + 1);
    forcedTail.current = 0;
    persist({ made: u.made });
    setTurn(u);
    setPos(u.pos);
    setDice(diceView(0, u.dice, u.remaining));
    setSelected(null);
    setPhase('move');
  };

  // Undo button: a tap steps back; holding it takes back the whole turn.
  const undoProps = {
    onPointerDown: () => {
      undoHeld.current.fired = false;
      undoHeld.current.timer = window.setTimeout(() => {
        undoHeld.current.fired = true;
        undo(true);
      }, 500);
    },
    onPointerUp: () => window.clearTimeout(undoHeld.current.timer),
    onPointerLeave: () => window.clearTimeout(undoHeld.current.timer),
    onClick: () => {
      if (undoHeld.current.fired) undoHeld.current.fired = false;
      else undo();
    },
  };

  const confirmTurn = () => {
    if (phase === 'confirm' && turn) endTurn(turn);
  };

  /** Pay for GNU Backgammon's best play for this roll (charged once per turn). */
  const askHint = async () => {
    if (!turn || hint || thinking || phase !== 'move') return;
    if (profile.coins < price) return setNote(`A hint costs ${fmt(price)} coins.`);
    setThinking(true);
    const start = turn.start;
    hintJob.current ??= bestPlay(start, 0, turn.dice, g.current.cube.owner);
    const best = await hintJob.current;
    setThinking(false);
    if (!best) {
      hintJob.current = null;
      return setNote("The hint engine hasn't downloaded yet. Open the app once while online.");
    }
    if (!alive.current || g.current.pos !== start) return; // turn moved on while thinking: don't charge
    if (price > 0) {
      update((p) => addCoins(p, -price)); // charged only once an answer is ready
      sfx('coin');
    }
    track('hint_used', { mode: ctx.type });
    setHint(best);
    setHintWhy(null);
    // The comparison with the runner-up takes a second search: the suggestion shows first, the reason follows.
    topAlts(start, 0, turn.dice, g.current.cube.owner).then((alts) => {
      if (!alive.current || g.current.pos !== start) return;
      setHintWhy(explainPlay(start, best, alts ?? undefined, null, [], bot.name));
    });
  };

  /** Tutor's "Play better": rewind to the start of the turn and play the engine's choice. */
  const playHint2 = (best: RankedPlay) => {
    if (!turn) return;
    const fresh = startTurn(turn.start, 0, turn.dice);
    setPos(fresh.pos);
    playPath(best.play.moves, true, fresh);
  };

  /** The race is decided: offer to play it out (and keep doing so) instead of the Settings toggle. */
  const raceNow = phase === 'move' && !profile.autoFinish && !!turn && turn.made.length === 0 && autoFinishable(turn.start);
  const autoFinishNow = () => {
    if (!turn) return;
    update((p) => ({ ...p, autoFinish: true }));
    const fresh = startTurn(turn.start, 0, turn.dice);
    setPos(fresh.pos);
    playPath(maxBearOff(turn.start, 0, turn.dice)!.moves, true, fresh);
  };

  const playHint = () => {
    if (!turn || !hint) return;
    const fresh = startTurn(turn.start, 0, turn.dice);
    setPos(fresh.pos);
    playPath(hint.play.moves, true, fresh);
  };

  // The hint's play, drawn as arrows while the board is still at the start of the turn (Board resolves the coordinates).
  const plays = hint && turn && turn.made.length === 0 ? [{ start: turn.start, moves: hint.play.moves }] : [];

  // Closed out from the bar: no roll can move, so skip the throw (and the wait) and pass the turn.
  useEffect(() => {
    if (phase !== 'roll' || !closedOut(pos, 0)) return;
    setPhase('busy');
    setNote("Closed out: no way to enter. Your turn passes.");
    waitRead(1200).then(() => {
      if (alive.current) botTurn(pos);
    });
  }, [phase, pos]);

  const roll = () => {
    if (phase !== 'roll') return;
    rateCube(cubeJob.current, 0, 'no double');
    sfx('roll');
    beginHuman(pos, rollFor(0, pos));
  };

  // Auto-finish: once the race is decided, the dice roll themselves; only the bear-off is left to watch.
  useEffect(() => {
    if (phase !== 'roll' || !profile.autoFinish || autoPaused || !autoFinishable(pos) || askDouble || askResign) return;
    const t = window.setTimeout(roll, scaleMs(700, speed));
    return () => window.clearTimeout(t);
  }, [phase, pos, profile.autoFinish, autoPaused, askDouble, askResign]);

  // Pause takes you off auto: you roll, double and move yourself. Resume hands the race back.
  const autoLive = profile.autoFinish && autoFinishable(pos);

  // ---- resign ----------------------------------------------------------

  const resignCtx: ResignCtx = { cube, match, met: profile.met };
  const resignOpts = resignOffers(resignCtx);
  const posKey = positionKey(pos);
  const refusedKinds = resignRefused?.key === posKey ? resignRefused.kinds : [];

  const openResign = () => {
    if (phase !== 'roll') return;
    setResignRefused(null);
    setResignProbs(null);
    setResignPick(resignOpts[0].kind);
    setAskResign(true);
    if (training) positionProbs(pos, 0).then((p) => alive.current && setResignProbs(p));
  };

  const submitResign = async () => {
    const offer = resignOpts.find((o) => o.kind === resignPick);
    if (!offer || resignBusy) return;
    setResignBusy(true);
    const probs = bot.takesAll ? null : await positionProbs(pos, 0);
    setResignBusy(false);
    if (!alive.current) return;
    if (!probs && !bot.takesAll) {
      setAskResign(false);
      return setNote("The hint engine hasn't downloaded yet. Open the app once while online.");
    }
    if (bot.takesAll || botAcceptsResign(daily ? HOUSE_LEVEL : bot.level, probs!, offer, resignCtx, daily ? houseRng : undefined)) {
      setAskResign(false);
      return endGame(1, offer.points, offer.kind, false, true);
    }
    const kinds = [...refusedKinds, offer.kind];
    setResignRefused({ key: posKey, kinds, said: `${bot.name}: “Let's play on.”` });
    const next = resignOpts.find((o) => !kinds.includes(o.kind));
    if (next) setResignPick(next.kind);
  };

  const resignPrice = (points: number) => (table ? `${fmt(table.stake * points)} coins` : `${points} ${points === 1 ? 'point' : 'points'}`);
  const kindName = (k: WinKind) => (k === 'single' ? 'Single' : k === 'gammon' ? 'Gammon' : 'Backgammon');

  // ---- render ---------------------------------------------------------

  const canOffer = phase === 'roll' && canDouble(cube, 0, match);
  // Nobody can double any more: the Crawford game, a dead cube, or a cube at 64.
  const off = cubeOff(cube, match);
  const tag = ruleTag(match);
  let status = note;
  if (!status) {
    if (phase === 'roll') status = canOffer ? 'Your turn. Roll the dice, or double the stakes first.' : match.crawford ? 'Crawford game: no doubling. Roll the dice.' : 'Your turn. Roll the dice.';
    else if (phase === 'move') {
      if (selected !== null) status = 'Tap a glowing spot to move there.';
      else if (!profile.tutorialDone) status = 'Your light checkers travel counter-clockwise to your home (bottom right). Drag one, or tap it.';
      else status = 'Drag a checker, or tap it to see its moves.';
    } else if (phase === 'confirm') status = 'Tap ✓ next to your dice to end your turn, or Undo to change it.';
    else if (phase === 'tutor' && tutorWarn) status = `Tutor: this play loses ${tutorWarn.loss.toFixed(2)}. Better: ${brief([...tutorWarn.best.play.moves].sort((a, b) => b.from - a.from || b.to - a.to))}.`;
    else if (phase === 'bot') status = `${bot.name} is thinking…`;
  }

  const label = training
    ? `Training · ${LEVEL_NAMES[training.level]}`
    : daily
      ? `Today's dice · ${bot.name}`
      : table
      ? `${table.name} · ${fmt(table.stake)}/pt`
      : tier
        ? `${tier.name} · first to ${match.length}`
        : '';
  const labelIcon = training ? IconBook : daily ? IconDice : table ? venueIcon(table.id) : tier ? tierIcon(tier.id) : null;
  const stakeNow = table ? table.stake * cube.value : cube.value;

  return (
    <div class="game">
      <header class="topbar">
        <button class="icon" aria-label="Back to lobby" onClick={() => onExit(ctx.type === 'champ' ? 'tour' : 'play')}>
          <IconChevronLeft size={22} />
        </button>
        <div class="ctx">
          {labelIcon && <Glyph icon={labelIcon} size={18} />}
          <span class="ctx-label">{label}</span>
          {tag && <span class="rule-tag">{tag}</span>}
          {match.length > 0 && (
            <span class="ctx-score">
              <span class="ctx-dot"> · </span>
              {match.score[0]}–{match.score[1]}
            </span>
          )}
        </div>
        {phase === 'roll' && (
          <button class="icon" aria-label="Resign" onClick={openResign}>
            <IconFlag size={20} />
          </button>
        )}
        <div class="coins">
          <IconCoin size={18} />
          <Tween value={profile.coins} />
        </div>
      </header>

      <div class={`player${phase === 'bot' ? ' active' : ''}`}>
        <div class={`avatar${phase === 'bot' ? ' thinking' : ''}`} aria-hidden="true">{bot.initial}</div>
        <div class="who">
          <strong>
            {bot.name} <span class="tag">{LEVEL_NAMES[bot.level]}</span>
          </strong>
          <span class="line">“{bot.line}”</span>
        </div>
        <div class="stats">
          {match.length > 0 && (
            <div class="score" title={`Match to ${match.length}`}>
              {match.score[1]}
              <small>/{match.length}</small>
            </div>
          )}
          {showPips && (
            <div class="pip">
              <PipNum value={pipCount(pos, 1)} />
              <small>pips</small>
            </div>
          )}
        </div>
      </div>

      <div class="boardwrap">
        {training && aids && win && <WinBar now={win.now} prev={win.prev} n={win.n} />}
      <Board
        mirror={profile.bearOff === 'left'}
        pos={pos}
        movable={movable}
        selected={selected}
        dests={[...dests.keys()]}
        dice={dice}
        cube={cube}
        flight={flight}
        burst={burst}
        rollable={phase === 'roll'}
        idleDice={lastRoll}
        onDiceTap={roll}
        onConfirm={phase === 'confirm' ? confirmTurn : undefined}
        canDouble={canOffer}
        cubeOff={off}
        onCubeTap={() => setAskDouble(true)}
        plays={phase === 'move' ? plays : []}
        marks={phase === 'move' ? (hint ? pointsOf(hint.play.moves) : []) : coach ? coachMarks : []}
        onTap={onTap}
        onDragStart={(pip) => phase === 'move' && setSelected(pip)}
        onDrop={onDrop}
      />
      </div>

      <div class="slot">
        {cubeAdvice && (phase === 'roll') && <CubeAdviceView a={cubeAdvice} />}
        {status && (phase === 'confirm' || (!hint && !coach && !cubeAdvice)) && !(phase === 'tutor' && tutorWarn) && <p class="side-status" key={status}>{status}</p>}
        {phase === 'tutor' && tutorWarn && !note && (
          <div class="advice tutor">
            <b>Tutor:</b> this play loses {tutorWarn.loss.toFixed(2)}. Better: <span class="mv">{brief([...tutorWarn.best.play.moves].sort((a, b) => b.from - a.from || b.to - a.to))}</span>.{' '}
            <span class="why-line">{tutorWarn.ex.headline}</span>
            <button class="why-btn" type="button" onClick={() => setWhyCard({ ex: tutorWarn.ex, title: 'Why your play loses' })}>
              Show the numbers
            </button>
          </div>
        )}
        {hint && phase === 'move' && turn && (
          <div class="advice">
            <b>Suggested:</b> <span class="mv">{brief(hint.play.moves)}</span>{' '}
            <span class="why-line">{hintWhy ? hintWhy.headline : 'Working out why…'}</span>
            {hintWhy && (
              <button class="why-btn" type="button" onClick={() => setWhyCard({ ex: hintWhy, title: 'Why this play?' })}>
                Show the numbers
              </button>
            )}
          </div>
        )}
        {coach && phase !== 'move' && phase !== 'card' && (
          <div class={`coach ${coach.tone}`}>
            <span class="coach-mark">{coach.tone === 'best' || coach.tone === 'good' ? <IconCheck size={14} /> : '!'}</span>
            <div class="coach-body">
              <div class="coach-title">{coach.title}</div>
              <div class="coach-sub">
                {coach.lines.map(([k, v]) => (
                  <span>{k && <b>{k} </b>}{k ? <span class="mv">{v}</span> : v}{' '}</span>
                ))}
                {coach.explain && (
                  <button class="why-btn" type="button" onClick={() => setWhyCard({ ex: coach.explain!, title: coach.tone === 'best' ? 'Why this was best' : 'Why the best play is better' })}>
                    Why?
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div class={`player you${phase === 'roll' || phase === 'move' || phase === 'confirm' || phase === 'tutor' ? ' active' : ''}`}>
        <div class="avatar me" aria-hidden="true" />
        <div class="who">
          <strong>You</strong>
          <span class="coins-line">
            <IconCoin size={14} />
            <Tween value={profile.coins} />
          </span>
          <span class="line status" key={status}>{status}</span>
        </div>
        <div class="stats">
          {match.length > 0 && (
            <div class="score" title={`Match to ${match.length}`}>
              {match.score[0]}
              <small>/{match.length}</small>
            </div>
          )}
          {training && aids && win && (
            <div class="pip winpct" title="Your chance to win">
              {Math.round(win.now * 100)}%<small>win</small>
            </div>
          )}
          {showPips && (
            <div class="pip">
              <PipNum value={pipCount(pos, 0)} />
              <small>pips</small>
            </div>
          )}
        </div>
      </div>

      <div class="actions">
        {phase === 'roll' && (
          <>
            {coach?.replay && (
              <button class="secondary" onClick={showMe}>
                Show me
              </button>
            )}
            {autoLive && (
              <button class="secondary" onClick={() => setAutoPaused((v) => !v)} aria-pressed={autoPaused}>
                {autoPaused ? 'Resume auto' : 'Pause auto'}
              </button>
            )}
            {training && aids && canOffer && (
              <button class="secondary hint" onClick={() => toggleCubeHint(false)} disabled={thinking} aria-pressed={!!cubeAdvice} aria-label="Cube hint">
                <IconBulb size={18} />
                {thinking ? '…' : <span class="hint-word">Hint</span>}
              </button>
            )}
            {canOffer && (
              <button class="secondary" onClick={() => setAskDouble(true)}>
                Double
              </button>
            )}
            <button class="primary roll" onClick={roll}>
              Roll
            </button>
          </>
        )}
        {phase === 'move' && (
          <>
            {turn && turn.made.length > 0 && (
              <button class="secondary" {...undoProps}>
                <IconUndo size={18} />
                Undo
              </button>
            )}
            {raceNow && (
              <button class="secondary" onClick={autoFinishNow}>
                Auto-finish
              </button>
            )}
            {autoLive && (
              <button class="secondary" onClick={() => setAutoPaused((v) => !v)} aria-pressed={autoPaused}>
                {autoPaused ? 'Resume auto' : 'Pause auto'}
              </button>
            )}
            {aids && <button class="secondary hint" onClick={askHint} disabled={!!hint || thinking || profile.coins < price} aria-label={`Best move hint, ${price} coins`}>
              {thinking ? (
                '…'
              ) : (
                <>
                  <IconBulb size={18} />
                  <span class="hint-word">Hint · </span>
                  {price ? fmt(price) : 'Free'}
                </>
              )}
            </button>}
            {hint && (
              <button class="primary big" onClick={playHint}>
                Play it
              </button>
            )}
          </>
        )}
        {phase === 'tutor' && tutorWarn && turn && (
          <>
            <button class="secondary" onClick={() => undo(true)}>
              <IconUndo size={18} />
              Rethink
            </button>
            <button class="secondary" onClick={() => (setTutorWarn(null), finishHuman(turn))}>
              Play anyway
            </button>
            <button class="primary big" onClick={() => (setTutorWarn(null), playHint2(tutorWarn.best))}>
              Play better
            </button>
          </>
        )}
        {/* Confirm itself is on the board, where the dice were. */}
        {phase === 'confirm' && (
          <button class="secondary" {...undoProps}>
            <IconUndo size={18} />
            Undo
          </button>
        )}
        {phase === 'busy' && turn && turn.targets.size > 1 && (
          <button class="secondary" disabled>
            <IconUndo size={18} />
            Undo
          </button>
        )}
        {(phase === 'busy' || phase === 'bot') && <div class="waiting">…</div>}
      </div>

      {askDouble && phase === 'roll' && (
        <div class="overlay">
          <div class="card result tone-cube">
            <CubeCrest value={cube.value * 2} />
            <h2>Double the stakes?</h2>
            <p>
              {bot.name} can accept (the game is then worth {cube.value * 2}×) or give up the game.
            </p>
            <div class="row">
              <button class="secondary" onClick={() => setAskDouble(false)}>
                Cancel
              </button>
              <button
                class="primary"
                onClick={() => {
                  setAskDouble(false);
                  offerDouble();
                }}
              >
                Double ×{cube.value * 2}
              </button>
            </div>
          </div>
        </div>
      )}

      {whyCard && <WhyCard ex={whyCard.ex} title={whyCard.title} onClose={() => setWhyCard(null)} />}

      {askResign && phase === 'roll' && (
        <div class="overlay">
          <div class="card">
            <h2>Resign this game?</h2>
            <p>{bot.name} decides whether to accept. Pick what you offer to lose.</p>
            <div class="resign-options" role="radiogroup" aria-label="Resign as">
              {resignOpts.map((o) => (
                <label class="toggle" key={o.kind}>
                  <span>
                    <span class="ro-kind">{kindName(o.kind)}</span>
                    <span class="ro-dot"> · </span>
                    <span class="ro-pts">{resignPrice(o.points)}</span>
                  </span>
                  <input
                    type="radio"
                    name="resign"
                    checked={resignPick === o.kind}
                    disabled={refusedKinds.includes(o.kind)}
                    onChange={() => setResignPick(o.kind)}
                  />
                </label>
              ))}
            </div>
            {resignRefused?.key === posKey && <p class="fine">{resignRefused.said}</p>}
            {training && resignProbs && (
              <p class="fine">
                {match.length > 0
                  ? `Playing on, ${bot.name} wins the match ${Math.round(botValueOfPlayingOn(resignProbs, resignCtx) * 100)}% of the time.`
                  : `Playing on is worth ${botValueOfPlayingOn(resignProbs, resignCtx).toFixed(2)} points to ${bot.name}.`}
              </p>
            )}
            <div class="row">
              <button class="secondary" onClick={() => setAskResign(false)}>
                Cancel
              </button>
              <button class="primary" onClick={submitResign} disabled={resignBusy || refusedKinds.includes(resignPick)}>
                {resignBusy ? '…' : 'Resign'}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'botResign' && botOffer && (
        <div class="overlay">
          <div class="card result tone-cube">
            <h2>{bot.name} resigns</h2>
            <p>
              {bot.name} offers you {botOffer.kind === 'single' ? 'a single game' : `a ${botOffer.kind}`}: {resignPrice(botOffer.points)}. Accept, or play on for more.
            </p>
            <div class="row">
              <button class="secondary" onClick={() => botResignAnswer.current?.(false)}>
                Play on
              </button>
              <button class="primary" onClick={() => botResignAnswer.current?.(true)}>
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'offer' && (
        <div class="overlay">
          <div class="card result tone-cube">
            <CubeCrest value={cube.value * 2} />
            <h2>
              {bot.name} doubles to {cube.value * 2}
            </h2>
            <p>
              {table
                ? `Take to keep playing for ${fmt(stakeNow * 2)} coins per point, or drop and lose ${fmt(stakeNow)} now.`
                : `Take to play this game for ${cube.value * 2} points, or drop and give up ${cube.value} now.`}
            </p>
            {training &&
              aids &&
              (cubeAdvice ? (
                <CubeAdviceView a={cubeAdvice} />
              ) : (
                <button class="secondary hint" onClick={() => toggleCubeHint(true)} disabled={thinking}>
                  <IconBulb size={18} /> {thinking ? '…' : 'Hint'}
                </button>
              ))}
            <div class="row">
              <button class="secondary" onClick={() => offerAnswer.current?.(false)}>
                Drop
              </button>
              <button class="primary" onClick={() => offerAnswer.current?.(true)}>
                Take
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'card' && card && (
        <div class="overlay">
          <div key={card.title} class={`card result tone-${card.tone ?? 'neutral'}`}>
            <div class="card-icon crest">
              <span class="halo" aria-hidden="true" />
              <card.icon size={44} />
              {(card.tone === 'win' || card.tone === 'bigwin') && (
                <span class={`sparks${card.tone === 'bigwin' ? ' many' : ''}`} aria-hidden="true">
                  {Array.from({ length: card.tone === 'bigwin' ? 20 : 12 }, (_, i) => (
                    <i style={{ '--i': i }} />
                  ))}
                </span>
              )}
            </div>
            {card.kicker && <p class="rc-kicker">{card.kicker}</p>}
            <h2>{card.title}</h2>
            {card.reward !== undefined && card.reward !== 0 && (card.kicker ? <Coins value={card.reward} badge={card.badge} /> : <Reward value={card.reward} badge={card.badge} />)}
            {card.lines.map((l) => (
              <p>{l}</p>
            ))}
            {card.stats && <ResultStats {...card.stats} />}
            {card.body}
            {cardNote && <p class="rc-note" role="alert">{cardNote}</p>}
            <div class="rc-foot">
              <div class={`row${card.kicker ? ' rc-actions' : ''}`}>
                {card.actions.map((a) => (
                  <button class={a.primary ? 'primary' : 'secondary'} onClick={a.run}>
                    {a.label}
                  </button>
                ))}
              </div>
              {card.links && (
                <div class="rc-links">
                  {card.links.map((a) => (
                    <button class="link" onClick={a.run}>
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
