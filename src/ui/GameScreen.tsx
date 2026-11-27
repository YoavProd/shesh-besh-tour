import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { botDoubles, botTakes, choosePlay, Level } from '../bots';
import { applyStep, BAR, clonePosition, initialPosition, Move, pipCount, Player, Position, positionKey, toIndex } from '../engine/board';
import { afterGame, canDouble, gameResult, matchWinner, newCube, openingRoll, rollDice, WinKind } from '../engine/game';
import { destinations, diceToUse, legalPlays, makeStep, nextSteps, startTurn, Turn, turnComplete, undoLast } from '../engine/moves';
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

const moveText = (m: Move) => `${m.from === BAR ? 'bar' : m.from}/${m.to === 0 ? 'off' : m.to}${m.hit ? '*' : ''}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

interface Coach {
  tone: 'best' | 'good' | 'doubtful' | 'error' | 'blunder';
  title: string;
  /** What GNU Backgammon would play (when different), and the equity given up. */
  move?: string;
  note?: string;
  cost?: string;
}

/** GNU Backgammon's own skill thresholds (equity lost vs the best play). */
function grade(loss: number, best: RankedPlay): Coach {
  const move = best.play.moves.map(moveText).join('  ');
  const cost = `−${loss.toFixed(2)}`;
  if (loss < 0.04) return { tone: 'good', title: 'Good move', move, cost };
  if (loss < 0.08) return { tone: 'doubtful', title: 'Doubtful', move, cost };
  if (loss < 0.16) return { tone: 'error', title: 'Error', move, cost };
  return { tone: 'blunder', title: 'Blunder', move, cost };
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
      return setCoach({ tone: 'best', title: 'Best move', note: `${pct(best.win)} to win` });
    const eq = await playedEquity(t.start, 0, t.dice, cubeOwner, t.pos);
    if (eq === null || stale()) return;
    // A play the 0-ply filter skipped can score at or above the hint's pick at 2-ply: that's a best move too.
    if (eq >= best.equity) return setCoach({ tone: 'best', title: 'Best move', note: 'Equal to the engine\'s pick' });
    setCoach(grade(best.equity - eq, best));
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
    if (turnComplete(u) && gameResult(u.pos)) return finishHuman(u);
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

  const complete = turn !== null && phase === 'move' && turnComplete(turn);
  const canOffer = phase === 'roll' && canDouble(cube, 0, match);
  let status = note;
  if (!status) {
    if (phase === 'roll') status = canOffer ? 'Your turn: roll, or double the stakes first.' : 'Your turn: roll the dice.';
    else if (phase === 'move') {
      if (complete) status = 'All dice used. Tap Done, or Undo to change.';
      else if (selected !== null) status = 'Tap a glowing spot to move there.';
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
        hint={phase === 'roll' && !dice ? 'YOUR TURN' : undefined}
        arrows={phase === 'move' ? arrows : []}
        onTap={onTap}
        onDragStart={(pip) => phase === 'move' && setSelected(pip)}
        onDrop={onDrop}
      />

      <div class="slot">
      {coach && phase !== 'move' && phase !== 'card' && (
        <div class={`coach ${coach.tone}`} role="status">
          <span class="coach-mark">{coach.tone === 'best' || coach.tone === 'good' ? '✓' : '!'}</span>
          <div class="coach-body">
            <div class="coach-title">{coach.title}</div>
            <div class="coach-sub">
              {coach.move ? (
                <>
                  Best was <b class="mv">{coach.move}</b>
                </>
              ) : (
                coach.note
              )}
            </div>
          </div>
          {coach.cost && <span class="coach-cost">{coach.cost}</span>}
        </div>
      )}

      {hint && phase === 'move' && (
        <div class="hint-panel">
          <div class="what">
            <span class="hint-label">Suggested</span>
            <strong class="mv">{hint.play.moves.map(moveText).join('  ')}</strong>
            <small>
              {pct(hint.win)} to win
              {hint.winGammon >= 0.01 ? ` · ${pct(hint.winGammon)} gammon` : ''}
            </small>
          </div>
          <button class="primary small" onClick={playHint}>
            Play it
          </button>
        </div>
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
        {phase === 'roll' && (
          <>
            {canOffer && (
              <button class="secondary" onClick={offerDouble}>
                Double ×{cube.value * 2}
              </button>
            )}
            <button class="primary big" onClick={roll}>
              🎲 Roll
            </button>
          </>
        )}
        {phase === 'move' && (
          <>
            <button class="secondary" onClick={undo} disabled={!turn || turn.made.length === 0}>
              ↶ Undo
            </button>
            <button class="secondary hint" onClick={askHint} disabled={!!hint || thinking || profile.coins < price} aria-label={`Best move hint, ${price} coins`}>
              {thinking ? '🤔 …' : price ? `💡 ${fmt(price)}` : '💡 Free'}
            </button>
            <button class={`primary big${complete ? ' pulse' : ''}`} onClick={() => complete && finishHuman(turn!)} disabled={!complete}>
              ✓ Done
            </button>
          </>
        )}
        {(phase === 'busy' || phase === 'bot') && <div class="waiting">…</div>}
      </div>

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
