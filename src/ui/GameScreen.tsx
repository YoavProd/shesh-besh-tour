import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { botDoubles, botTakes, choosePlay, Level } from '../bots';
import { applyStep, BAR, clonePosition, initialPosition, Move, own, pipCount, Player, Position, positionKey, toIndex } from '../engine/board';
import { afterGame, canDouble, gameResult, matchWinner, newCube, openingRoll, rollDice, WinKind } from '../engine/game';
import { destinations, diceToUse, forcedRest, legalPlays, makeStep, nextSteps, startTurn, Turn, turnComplete, undoLast } from '../engine/moves';
import type { RankedPlay } from '../engine/gnubg';
import { bestPlay, playedEquity } from './hint';
import {
  addCoins,
  botById,
  finishChampMatch,
  GameSave,
  hintPrice,
  LEVEL_NAMES,
  Profile,
  recordGame,
  TABLES,
  tierById,
} from '../economy';
import { sfx } from '../sound';
import { Board, DiceView, Flight, topSpot } from './Board';

type Phase = 'busy' | 'roll' | 'move' | 'bot' | 'offer' | 'card';

interface Card {
  emoji: string;
  title: string;
  lines: string[];
  actions: { label: string; primary?: boolean; run: () => void }[];
}

export interface GameProps {
  profile: Profile;
  update: (fn: (p: Profile) => Profile) => Profile;
  onExit: (tab?: 'play' | 'tour') => void;
  onAgain: (id: string | Level) => void;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** The position with one checker picked up from `pip` (it is in the air while animating). */
function lift(s: Position, owner: Player, pip: number): Position {
  const n = clonePosition(s);
  if (pip === BAR) n.bar[owner]--;
  else n.points[toIndex(owner, pip)] -= owner === 0 ? 1 : -1;
  return n;
}


interface Coach {
  title: string;
  text: string;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const NUM = ['', 'a', 'two', 'three', 'four'];

function sentence(m: Move, n: number) {
  const c = n > 1 ? `${NUM[n]} checkers` : 'a checker';
  if (m.from === BAR) return `bring ${c} in from the bar onto point ${m.to}`;
  if (m.to === 0) return `bear ${c} off from point ${m.from}`;
  return `move ${c} from point ${m.from} to point ${m.to}${m.hit ? ', hitting the opponent' : ''}`;
}

/** Collapse identical consecutive moves (doubles) into one phrase. */
function sentences(moves: Move[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < moves.length; ) {
    let n = 1;
    while (moves[i + n] && moves[i + n].from === moves[i].from && moves[i + n].to === moves[i].to) n++;
    out.push(sentence(moves[i], n));
    i += n;
  }
  return out;
}

/** Plain-English description of a play and why it is strong (point numbers are printed on the board). */
function explain(start: Position, best: RankedPlay, played: Position | null, bot: string): string {
  const res = best.play.result;
  const how = sentences(best.play.moves).join(', then ');
  const why: string[] = [];
  const hits = best.play.moves.filter((m) => m.hit).length;
  if (hits) why.push(`it hits ${bot}'s ${hits > 1 ? 'checkers and sends them' : 'checker and sends it'} back to the start`);
  const made: number[] = [];
  for (let p = 1; p <= 24; p++) if (own(res, 0, p) >= 2 && own(start, 0, p) < 2) made.push(p);
  if (made.length) why.push(`it builds ${made.length > 1 ? 'safe points' : 'a safe point'} on ${made.join(' and ')} that ${bot} can't land on`);
  const blots = (q: Position) => Array.from({ length: 24 }, (_, i) => own(q, 0, i + 1)).filter((n) => n === 1).length;
  if (played && blots(res) < blots(played)) why.push('it leaves fewer of your checkers alone where they could be hit');
  if (best.play.moves.some((m) => m.to === 0)) why.push('it gets checkers off the board');
  return `${cap(how || 'Pass')}.${why.length ? ` Why: ${why.join('; ')}.` : ' Overall it gives you the strongest position.'}`;
}

function grade(loss: number, text: string): Coach {
  const lead = loss < 0.04 ? 'Good move, but there was a slightly better one:' : loss < 0.08 ? 'Not ideal. A better move was:' : loss < 0.16 ? 'That was a mistake. A better move was:' : 'That was a big mistake. A much better move was:';
  return { title: lead, text };
}

function diceView(owner: Player, d: [number, number], remaining: number[]): DiceView {
  const values = diceToUse(d);
  const usedLeft: Record<number, number> = {};
  for (const v of values) usedLeft[v] = (usedLeft[v] ?? 0) + 1;
  for (const r of remaining) usedLeft[r]--;
  const used = values.map((v) => (usedLeft[v] > 0 ? (usedLeft[v]--, true) : false));
  return { owner, values, used };
}

export function GameScreen({ profile, update, onExit, onAgain }: GameProps) {
  const g = useRef<GameSave>(profile.game!);
  const alive = useRef(true);
  const flightKey = useRef(0);
  const offerAnswer = useRef<((take: boolean) => void) | null>(null);
  useEffect(() => () => void (alive.current = false), []);

  const ctx = g.current.ctx;
  const bot = botById(g.current.botId);
  const table = ctx.type === 'table' ? TABLES.find((t) => t.id === ctx.id)! : null;
  const training = ctx.type === 'train' ? ctx : null;
  const tier = ctx.type === 'champ' && profile.champ ? tierById(profile.champ.tier) : null;

  const [pos, setPos] = useState(g.current.pos);
  const [cube, setCube] = useState(g.current.cube);
  const [match, setMatch] = useState(g.current.match);
  const [phase, setPhase] = useState<Phase>('busy');
  const [turn, setTurn] = useState<Turn | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [dice, setDice] = useState<DiceView | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [note, setNote] = useState('');
  const [card, setCard] = useState<Card | null>(null);
  const [hint, setHint] = useState<RankedPlay | null>(null);
  const [thinking, setThinking] = useState(false);
  // GNU Backgammon's answer for the current roll, started in the background as soon as the dice land.
  const hintJob = useRef<Promise<RankedPlay | null> | null>(null);
  const [coach, setCoach] = useState<Coach | null>(null);
  const [askDouble, setAskDouble] = useState(false);
  const rateSeq = useRef(0);
  const price = hintPrice(ctx, profile.champ?.tier);

  const persist = (patch: Partial<GameSave>) => {
    g.current = { ...g.current, ...patch };
    update((p) => ({ ...p, game: g.current }));
  };

  const animateStep = async (before: Position, owner: Player, m: Move, ms: number): Promise<Position> => {
    const after = applyStep(before, owner, m.from, m.die).pos;
    if (ms > 0) {
      setPos(lift(before, owner, m.from));
      setFlight({ key: ++flightKey.current, owner, from: topSpot(before, owner, m.from), to: topSpot(after, owner, m.to), ms });
      await wait(ms);
    }
    setFlight(null);
    setPos(after);
    sfx(m.hit ? 'hit' : 'move');
    return after;
  };

  // ---- game flow -------------------------------------------------------

  const startGame = async () => {
    const p0 = initialPosition();
    const c = newCube();
    setCard(null);
    setPos(p0);
    setCube(c);
    persist({ pos: p0, cube: c, toAct: 0, dice: null, fresh: false });
    setPhase('busy');
    const { first, dice: d } = openingRoll();
    sfx('roll');
    setNote(`Opening roll: you ${d[0]}, ${bot.name} ${d[1]}. ${first === 0 ? 'You start!' : `${bot.name} starts.`}`);
    await wait(1600);
    if (!alive.current) return;
    if (first === 0) beginHuman(p0, d);
    else botTurn(p0, [d[1], d[0]]);
  };

  const beginHuman = async (p: Position, d: [number, number]) => {
    persist({ pos: p, toAct: 0, dice: d });
    let t = startTurn(p, 0, d);
    setTurn(t);
    setSelected(null);
    setHint(null);
    setCoach(null);
    rateSeq.current++;
    setDice(diceView(0, d, t.remaining));
    if (t.maxLen === 0) {
      setPhase('busy');
      setNote('No legal moves. Your turn passes.');
      await wait(1600);
      return botTurn(p);
    }
    if (t.targets.size === 1) {
      setPhase('busy');
      setNote('Only one way to play. Moving for you.');
      await wait(600);
      let cur = p;
      for (const m of legalPlays(p, 0, d)[0].moves) {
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
  const rateMove = async (t: Turn) => {
    const seq = ++rateSeq.current;
    const stale = () => !alive.current || rateSeq.current !== seq;
    const cubeOwner = g.current.cube.owner;
    const best = await (hintJob.current ?? bestPlay(t.start, 0, t.dice, cubeOwner));
    if (!best || stale()) return;
    if (positionKey(best.play.result) === positionKey(t.pos))
      return setCoach({ title: 'Great move!', text: 'That is exactly what the engine would play.' });
    const eq = await playedEquity(t.start, 0, t.dice, cubeOwner, t.pos);
    if (eq === null || stale()) return;
    // A play the 0-ply filter skipped can score at or above the hint's pick at 2-ply: that's a best move too.
    if (eq >= best.equity) return setCoach({ title: 'Great move!', text: 'That is as good as the engine\'s best play.' });
    setCoach(grade(best.equity - eq, explain(t.start, best, t.pos, bot.name)));
  };

  const finishHuman = (t: Turn, rate = true) => {
    if (training && rate && t.made.length > 0) rateMove(t);
    setTurn(null);
    setSelected(null);
    setDice(null);
    setHint(null);
    setNote('');
    const r = gameResult(t.pos);
    if (r) return endGame(r.winner, r.multiplier * g.current.cube.value, r.kind);
    persist({ pos: t.pos, toAct: 1, dice: null });
    botTurn(t.pos);
  };

  const botTurn = async (p: Position, opening?: [number, number]) => {
    setPhase('bot');
    setTurn(null);
    setSelected(null);
    await wait(500);
    if (!alive.current) return;
    const cur = g.current;
    if (!opening && canDouble(cur.cube, 1, cur.match) && botDoubles(bot.level, p, 1)) {
      sfx('coin');
      setPhase('offer');
      const take = await new Promise<boolean>((res) => (offerAnswer.current = res));
      if (!take) return endGame(1, cur.cube.value, 'single', true);
      const c = { value: cur.cube.value * 2, owner: 0 as Player };
      setCube(c);
      persist({ cube: c });
      setPhase('bot');
    }
    const d = opening ?? rollDice();
    const remaining = diceToUse(d);
    sfx('roll');
    setNote('');
    setDice(diceView(1, d, remaining));
    await wait(700);
    const play = choosePlay(bot.level, p, 1, d);
    if (play.moves.length === 0) {
      setNote(`${bot.name} can't move.`);
      await wait(1200);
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
    persist({ pos: now, toAct: 0, dice: null });
    setPhase('roll');
  };

  const offerDouble = async () => {
    setPhase('busy');
    setNote(`You offer ${bot.name} a double…`);
    await wait(1000);
    const cur = g.current;
    if (botTakes(bot.level, cur.pos, 1, bot.takesAll)) {
      const c = { value: cur.cube.value * 2, owner: 1 as Player };
      setCube(c);
      persist({ cube: c });
      setNote(`${bot.name} takes! The game is now worth ${c.value}×.`);
      setPhase('roll');
    } else {
      endGame(0, cur.cube.value, 'single', true);
    }
  };

  const endGame = (winner: Player, points: number, kind: WinKind, dropped = false) => {
    const won = winner === 0;
    sfx(won ? 'win' : 'lose');
    setPhase('card');
    setTurn(null);
    setDice(null);
    setNote('');
    const m = afterGame(g.current.match, winner, points);
    setMatch(m);
    const how = dropped
      ? won
        ? `${bot.name} dropped your double.`
        : 'You dropped the double.'
      : kind === 'gammon'
        ? 'Gammon! Worth double.'
        : kind === 'backgammon'
          ? 'Backgammon! Worth triple.'
          : '';
    const cubeLine = g.current.cube.value > 1 && !dropped ? `Cube was at ${g.current.cube.value}×.` : '';

    if (training) {
      update((p) => ({ ...p, game: null, tutorialDone: true })); // practice: no coins, no stats
      setCard({
        emoji: won ? '🎉' : '📚',
        title: won ? 'You win (practice)' : `${bot.name} wins (practice)`,
        lines: [how, cubeLine].filter(Boolean),
        actions: [
          { label: 'Lobby', run: () => onExit('play') },
          { label: 'Train again', primary: true, run: () => onAgain(training.level) },
        ],
      });
      return;
    }

    if (table) {
      const delta = table.stake * points * (won ? 1 : -1);
      update((p) => ({ ...recordGame(addCoins({ ...p, game: null }, delta), bot.id, won, kind, won ? delta : 0), tutorialDone: true }));
      setCard({
        emoji: won ? '🎉' : '😬',
        title: won ? `You win ${fmt(delta)} coins` : `You lose ${fmt(-delta)} coins`,
        lines: [how, cubeLine].filter(Boolean),
        actions: [
          { label: 'Lobby', run: () => onExit('play') },
          { label: 'Play again', primary: true, run: () => onAgain(table.id) },
        ],
      });
      return;
    }

    // Championship match.
    if (matchWinner(m) === null) {
      const next: GameSave = { ...g.current, match: m, cube: newCube(), pos: initialPosition(), toAct: 0, dice: null, fresh: true };
      g.current = next;
      update((p) => ({ ...recordGame({ ...p, game: next }, bot.id, won, kind, 0), tutorialDone: true }));
      setCard({
        emoji: won ? '👍' : '🫤',
        title: won ? `Game to you (+${points})` : `Game to ${bot.name} (+${points})`,
        lines: [how, `Score ${m.score[0]}–${m.score[1]} · first to ${m.length}`, m.crawford ? 'Crawford game next: no doubling.' : ''].filter(Boolean),
        actions: [{ label: 'Next game', primary: true, run: startGame }],
      });
      return;
    }
    let prize = 0;
    const after = update((p) => {
      const r = finishChampMatch(recordGame({ ...p, game: null, tutorialDone: true }, bot.id, won, kind, 0), won);
      prize = r.prize;
      return r.profile;
    });
    const result = after.champ?.result;
    if (prize > 0) setTimeout(() => sfx('coin'), 600);
    setCard({
      emoji: result === 'champion' ? '🏆' : result === 'runnerUp' ? '🥈' : won ? '✅' : '❌',
      title:
        result === 'champion' ? 'Champion!' : result === 'runnerUp' ? 'Runner-up' : won ? `You beat ${bot.name}!` : `${bot.name} knocks you out`,
      lines: [`Match ${m.score[0]}–${m.score[1]}`, prize > 0 ? `Prize: ${fmt(prize)} coins` : '', won && !result?.match(/champion|runnerUp/) ? 'On to the next round.' : ''].filter(Boolean),
      actions: [{ label: 'Back to bracket', primary: true, run: () => onExit('tour') }],
    });
  };

  // Start or resume.
  useEffect(() => {
    const s = g.current;
    if (s.fresh) startGame();
    else if (s.toAct === 1) botTurn(s.pos);
    else if (s.dice) beginHuman(s.pos, s.dice);
    else setPhase('roll');
  }, []);

  // ---- human input ----------------------------------------------------

  const movable = useMemo(() => (turn && phase === 'move' ? [...new Set(nextSteps(turn).map((m) => m.from))] : []), [turn, phase]);
  const dests = useMemo(
    () => (turn && phase === 'move' && selected !== null ? destinations(turn, selected) : new Map<number, Move[]>()),
    [turn, phase, selected],
  );

  const playPath = async (path: Move[], animate: boolean, base = turn) => {
    if (!base) return;
    setPhase('busy');
    setSelected(null);
    let u = base;
    let cur = base.pos;
    for (const m of path) {
      cur = await animateStep(cur, 0, m, animate ? 180 : 0);
      u = makeStep(u, m.from, m.die);
      setDice(diceView(0, u.dice, u.remaining));
    }
    setTurn(u);
    // No Done button: a finished turn ends by itself, and a forced remainder is played for you.
    if (turnComplete(u)) {
      await wait(350);
      return finishHuman(u);
    }
    const rest = forcedRest(u);
    if (rest && rest.length) {
      setNote('Only one way to finish. Moving for you.');
      await wait(300);
      setNote('');
      return playPath(rest, true, u);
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

  const undo = () => {
    if (!turn || turn.made.length === 0) return;
    const u = undoLast(turn);
    setTurn(u);
    setPos(u.pos);
    setDice(diceView(0, u.dice, u.remaining));
    setSelected(null);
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
    setHint(best);
  };

  const playHint = () => {
    if (!turn || !hint) return;
    const fresh = startTurn(turn.start, 0, turn.dice);
    setPos(fresh.pos);
    playPath(hint.play.moves, true, fresh);
  };

  // Arrows for the hint, drawn while the board is still at the start of the turn.
  const arrows = useMemo(() => {
    if (!hint || !turn || turn.made.length > 0) return [];
    let s = turn.start;
    return hint.play.moves.map((m) => {
      const after = applyStep(s, 0, m.from, m.die).pos;
      const a = { from: topSpot(s, 0, m.from), to: topSpot(after, 0, m.to) };
      s = after;
      return a;
    });
  }, [hint, turn]);

  const roll = () => {
    if (phase !== 'roll') return;
    sfx('roll');
    beginHuman(pos, rollDice());
  };

  // ---- render ---------------------------------------------------------

  const canOffer = phase === 'roll' && canDouble(cube, 0, match);
  let status = note;
  if (!status) {
    if (phase === 'roll') status = 'Your turn: tap the dice to roll.';
    else if (phase === 'move') {
      if (selected !== null) status = 'Tap a glowing spot to move there.';
      else if (!profile.tutorialDone) status = 'Your light checkers travel counter-clockwise to your home (bottom right). Drag one, or tap it.';
      else status = 'Drag a checker, or tap it to see its moves.';
    } else if (phase === 'bot') status = `${bot.name} is thinking…`;
  }

  const label = training
    ? `🎓 Training · ${LEVEL_NAMES[training.level]}`
    : table
      ? `${table.emoji} ${table.name} · ${fmt(table.stake)}/pt`
      : tier
        ? `${tier.emoji} ${tier.name} · first to ${match.length}`
        : '';
  const stakeNow = table ? table.stake * cube.value : cube.value;

  return (
    <div class="game">
      <header class="topbar">
        <button class="icon" aria-label="Back to lobby" onClick={() => onExit(ctx.type === 'champ' ? 'tour' : 'play')}>
          ‹
        </button>
        <div class="ctx">{label}</div>
        <div class="coins">🪙 {fmt(profile.coins)}</div>
      </header>

      <div class="player">
        <div class="avatar">{bot.emoji}</div>
        <div class="who">
          <strong>
            {bot.name} <span class="tag">{LEVEL_NAMES[bot.level]}</span>
          </strong>
          <span class="line">“{bot.line}”</span>
        </div>
        {match.length > 0 && <div class="score">{match.score[1]}</div>}
        <div class="pip">
          {pipCount(pos, 1)}
          <small>pips</small>
        </div>
      </div>

      <Board
        pos={pos}
        movable={movable}
        selected={selected}
        dests={[...dests.keys()]}
        dice={dice}
        cube={cube}
        flight={flight}
        rollable={phase === 'roll'}
        onDiceTap={() => (canOffer ? setAskDouble(true) : roll())}
        arrows={phase === 'move' ? arrows : []}
        onTap={onTap}
        onDragStart={(pip) => phase === 'move' && setSelected(pip)}
        onDrop={onDrop}
      />

      <div class="slot">
        {hint && phase === 'move' && turn && (
          <p class="advice">
            <b>Suggested:</b> {explain(turn.start, hint, null, bot.name)}
          </p>
        )}
        {coach && phase !== 'move' && phase !== 'card' && (
          <p class="advice">
            <b>{coach.title}</b> {coach.text}
          </p>
        )}
      </div>

      <div class="player you">
        <div class="avatar me">🙂</div>
        <div class="who">
          <strong>You</strong>
          <span class="line status">{status}</span>
        </div>
        {match.length > 0 && <div class="score">{match.score[0]}</div>}
        <div class="pip">
          {pipCount(pos, 0)}
          <small>pips</small>
        </div>
      </div>

      <div class="actions">
        {phase === 'roll' && <div class="waiting small">Tap the dice to roll</div>}
        {phase === 'move' && (
          <>
            <button class="secondary" onClick={undo} disabled={!turn || turn.made.length === 0}>
              ↶ Undo
            </button>
            <button class="secondary hint" onClick={askHint} disabled={!!hint || thinking || profile.coins < price} aria-label={`Best move hint, ${price} coins`}>
              {thinking ? '🤔 …' : price ? `💡 ${fmt(price)}` : '💡 Free'}
            </button>
            {hint && (
              <button class="primary big" onClick={playHint}>
                Play it
              </button>
            )}
          </>
        )}
        {(phase === 'busy' || phase === 'bot') && <div class="waiting">…</div>}
      </div>

      {askDouble && phase === 'roll' && (
        <div class="overlay">
          <div class="card">
            <h2>Double the stakes?</h2>
            <p>
              {bot.name} can accept (the game is then worth {cube.value * 2}×) or give up the game.
            </p>
            <div class="row">
              <button
                class="secondary"
                onClick={() => {
                  setAskDouble(false);
                  roll();
                }}
              >
                Just roll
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

      {phase === 'offer' && (
        <div class="overlay">
          <div class="card">
            <div class="card-emoji">{bot.emoji}</div>
            <h2>
              {bot.name} doubles to {cube.value * 2}
            </h2>
            <p>
              {table
                ? `Take to keep playing for ${fmt(stakeNow * 2)} coins per point, or drop and lose ${fmt(stakeNow)} now.`
                : `Take to play this game for ${cube.value * 2} points, or drop and give up ${cube.value} now.`}
            </p>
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
          <div class="card">
            <div class="card-emoji">{card.emoji}</div>
            <h2>{card.title}</h2>
            {card.lines.map((l) => (
              <p>{l}</p>
            ))}
            <div class="row">
              {card.actions.map((a) => (
                <button class={a.primary ? 'primary' : 'secondary'} onClick={a.run}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
