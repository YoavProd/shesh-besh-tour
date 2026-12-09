import { useEffect, useRef, useState } from 'preact/hooks';
import { applyStep, BAR, clonePosition, Move, Player, Position, toIndex } from '../engine/board';
import { sfx } from '../sound';
import { Flight, topSpot } from './Board';

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The position with one checker picked up from `pip` (it is in the air while animating). */
export function lift(s: Position, owner: Player, pip: number): Position {
  const n = clonePosition(s);
  if (pip === BAR) n.bar[owner]--;
  else n.points[toIndex(owner, pip)] -= owner === 0 ? 1 : -1;
  return n;
}

const STEP_MS = 650;
const PAUSE_MS = 250;
const END_MS = 1100;

/**
 * "Play it out": animate a play on a board, checker by checker like in a game, then go back to the starting view.
 * While `active`, show `pos` and `flight` instead of the screen's own position; `done` counts the steps already played.
 */
export function usePlayOut() {
  const [pos, setPos] = useState<Position | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [done, setDone] = useState(0);
  const [id, setId] = useState<string | null>(null);
  const run = useRef(0); // bumped to cancel whatever is playing
  const key = useRef(0);

  const stop = () => {
    run.current++;
    setPos(null);
    setFlight(null);
    setDone(0);
    setId(null);
  };
  useEffect(() => () => void run.current++, []);

  /** Play `moves` from `start`; `what` names it so its button can show it is playing (tapping it again stops). */
  const play = async (start: Position, moves: Move[], what: string) => {
    if (id === what) return stop();
    const me = ++run.current;
    const live = () => run.current === me;
    setId(what);
    setDone(0);
    setFlight(null);
    let cur = start;
    setPos(cur);
    await wait(500);
    for (let k = 0; k < moves.length; k++) {
      if (!live()) return;
      const m = moves[k];
      const after = applyStep(cur, 0, m.from, m.die).pos;
      setPos(lift(cur, 0, m.from));
      setFlight({ key: ++key.current, owner: 0, from: topSpot(cur, 0, m.from), to: topSpot(after, 0, m.to), ms: STEP_MS });
      await wait(STEP_MS);
      if (!live()) return;
      setFlight(null);
      setPos(after);
      setDone(k + 1);
      sfx(m.hit ? 'hit' : 'move');
      cur = after;
      await wait(PAUSE_MS);
    }
    await wait(END_MS);
    if (live()) stop();
  };

  return { active: id !== null, id, pos, flight, done, play, stop };
}
