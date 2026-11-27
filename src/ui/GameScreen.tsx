import { useEffect, useMemo, useState } from 'preact/hooks';
import { applyStep, BAR, initialPosition, OFF, pipCount, Player, Position } from '../engine/board';
import { GameResult, gameResult, openingRoll, rollDice } from '../engine/game';
import { diceToUse, makeStep, nextSteps, startTurn, Turn, turnComplete, undoTurn } from '../engine/moves';
import { rookiePlay } from '../bots/rookie';
import { Board } from './Board';

const BOT = { name: 'Rosa', title: 'the Rookie', line: '"I just like the clicky sound of the dice."' };
const SAVE_KEY = 'sbt.game.v1';

type Phase = 'roll' | 'move' | 'nomove' | 'bot' | 'over';

interface Saved {
  pos: Position;
  toAct: Player;
  /** Dice already rolled for a human turn in progress. */
  dice: [number, number] | null;
}

function load(): Saved | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function save(s: Saved | null) {
  try {
    if (s) localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage unavailable: play on without saving */
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function GameScreen() {
  const [pos, setPos] = useState<Position>(initialPosition);
  const [phase, setPhase] = useState<Phase>('roll');
  const [turn, setTurn] = useState<Turn | null>(null);
  const [botDice, setBotDice] = useState<[number, number] | null>(null);
  const [botRemaining, setBotRemaining] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [note, setNote] = useState('');

  // ---- turn flow -------------------------------------------------------

  const finishIfOver = (p: Position): boolean => {
    const r = gameResult(p);
    if (!r) return false;
    setResult(r);
    setPhase('over');
    setTurn(null);
    save(null);
    return true;
  };

  const beginHumanTurn = (p: Position, dice: [number, number]) => {
    const t = startTurn(p, 0, dice);
    setTurn(t);
    setSelected(null);
    save({ pos: p, toAct: 0, dice });
    if (t.maxLen === 0) {
      setPhase('nomove');
      setNote('No legal moves. Your turn passes.');
      wait(1400).then(() => runBot(p));
      return;
    }
    setPhase('move');
    setNote('');
  };

  const runBot = async (start: Position, openingDice?: [number, number]) => {
    setPhase('bot');
    setTurn(null);
    setSelected(null);
    save({ pos: start, toAct: 1, dice: null });
    await wait(500);
    const dice = openingDice ?? rollDice();
    setBotDice(dice);
    setBotRemaining(diceToUse(dice));
    setNote(`${BOT.name} rolled ${dice[0]}-${dice[1]}`);
    await wait(650);
    const play = rookiePlay(start, 1, dice);
    if (play.moves.length === 0) setNote(`${BOT.name} can't move.`);
    let p = start;
    const left = diceToUse(dice);
    for (const m of play.moves) {
      p = applyStep(p, 1, m.from, m.die).pos;
      left.splice(left.indexOf(m.die), 1);
      setPos(p);
      setBotRemaining(left.slice());
      await wait(420);
    }
    if (finishIfOver(p)) return;
    await wait(350);
    setBotDice(null);
    setNote('');
    setPhase('roll');
    save({ pos: p, toAct: 0, dice: null });
  };

  const newGame = () => {
    const p = initialPosition();
    setPos(p);
    setResult(null);
    setBotDice(null);
    const { first, dice } = openingRoll();
    if (first === 0) {
      setNote(`Opening roll: you ${dice[0]}, ${BOT.name} ${dice[1]}. You start.`);
      beginHumanTurn(p, dice);
    } else {
      setNote(`Opening roll: you ${dice[0]}, ${BOT.name} ${dice[1]}. ${BOT.name} starts.`);
      runBot(p, [dice[1], dice[0]]);
    }
  };

  // Resume a saved game, or start fresh.
  useEffect(() => {
    const s = load();
    if (!s) return newGame();
    setPos(s.pos);
    if (s.toAct === 1) runBot(s.pos);
    else if (s.dice) beginHumanTurn(s.pos, s.dice);
    else setPhase('roll');
  }, []);

  // ---- human input ----------------------------------------------------

  const steps = useMemo(() => (turn && phase === 'move' ? nextSteps(turn) : []), [turn, phase]);
  const movable = [...new Set(steps.map((m) => m.from))];
  const targets = selected === null ? [] : steps.filter((m) => m.from === selected).map((m) => m.to);

  const doStep = (from: number, die: number) => {
    if (!turn) return;
    const t = makeStep(turn, from, die);
    setTurn(t);
    setPos(t.pos);
    const more = nextSteps(t);
    // Keep the same checker selected if it can keep moving.
    setSelected(more.some((m) => m.from === t.made[t.made.length - 1].to) ? t.made[t.made.length - 1].to : null);
    if (more.length === 0 && gameResult(t.pos)) finishIfOver(t.pos);
  };

  const onPip = (pip: number) => {
    if (phase !== 'move' || !turn) return;
    if (selected !== null) {
      const hit = steps.find((m) => m.from === selected && m.to === pip);
      if (hit) return doStep(hit.from, hit.die);
      if (pip === selected) {
        // Tap the selected checker again: move it with the larger available die.
        const own = steps.filter((m) => m.from === selected).sort((a, b) => b.die - a.die);
        if (own[0]) return doStep(own[0].from, own[0].die);
      }
    }
    setSelected(movable.includes(pip) ? pip : null);
  };

  const onOff = () => {
    if (phase !== 'move' || selected === null) return;
    // Prefer the smallest die that bears this checker off.
    const opts = steps.filter((m) => m.from === selected && m.to === OFF).sort((a, b) => a.die - b.die);
    if (opts[0]) doStep(opts[0].from, opts[0].die);
  };

  const roll = () => {
    if (phase !== 'roll') return;
    beginHumanTurn(pos, rollDice());
  };

  const done = () => {
    if (!turn || !turnComplete(turn)) return;
    if (finishIfOver(turn.pos)) return;
    runBot(turn.pos);
  };

  const undo = () => {
    if (!turn) return;
    const t = undoTurn(turn);
    setTurn(t);
    setPos(t.pos);
    setSelected(null);
  };

  // Auto-select the bar checker: it is the only piece that may move.
  useEffect(() => {
    if (phase === 'move' && selected === null && movable.length === 1 && movable[0] === BAR) setSelected(BAR);
  }, [phase, steps]);

  // ---- render ---------------------------------------------------------

  const humanDice = turn ? (turn.dice[0] === turn.dice[1] ? diceToUse(turn.dice) : turn.dice.slice()) : null;
  const botDiceShown = botDice ? (botDice[0] === botDice[1] ? diceToUse(botDice) : botDice.slice()) : null;
  const complete = turn !== null && phase === 'move' && turnComplete(turn);

  let banner = note;
  if (phase === 'move' && !banner) banner = complete ? 'Done? Tap Done to end your turn.' : selected === null ? 'Tap a glowing checker.' : 'Tap a highlighted point.';
  if (phase === 'roll' && !banner) banner = 'Your turn. Roll the dice.';

  return (
    <div class="game">
      <header class="opponent">
        <div class="avatar">R</div>
        <div class="who">
          <strong>
            {BOT.name} <span class="muted">{BOT.title}</span>
          </strong>
          <span class="muted small">{BOT.line}</span>
        </div>
        <div class="pips">{pipCount(pos, 1)}</div>
      </header>

      <Board
        pos={pos}
        movable={movable}
        selected={selected}
        targets={targets}
        dice={phase === 'bot' ? botDiceShown : humanDice}
        remaining={phase === 'bot' ? botRemaining : turn?.remaining ?? []}
        diceOwner={phase === 'bot' ? (botDice ? 1 : null) : turn ? 0 : null}
        onPip={onPip}
        onOff={onOff}
      />

      <div class="banner">{banner}</div>

      <footer class="controls">
        <div class="pips you">
          You <strong>{pipCount(pos, 0)}</strong>
        </div>
        {phase === 'roll' && (
          <button class="primary" onClick={roll}>
            Roll
          </button>
        )}
        {phase === 'move' && (
          <>
            <button onClick={undo} disabled={!turn || turn.made.length === 0}>
              Undo
            </button>
            <button class="primary" onClick={done} disabled={!complete}>
              Done
            </button>
          </>
        )}
      </footer>

      {phase === 'over' && result && (
        <div class="overlay">
          <div class="card">
            <h2>{result.winner === 0 ? 'You win!' : `${BOT.name} wins`}</h2>
            <p>
              {result.kind === 'single' ? 'A single game' : result.kind === 'gammon' ? 'Gammon! (×2)' : 'Backgammon!! (×3)'}
            </p>
            <button class="primary" onClick={newGame}>
              Play again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
