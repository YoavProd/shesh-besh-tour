import { Move } from '../engine/board';
import { destinations, Turn } from '../engine/moves';

/**
 * Tap and drag on a board with a turn in progress. A tap on a glowing spot moves there; a tap on a checker with a
 * single destination plays it at once, otherwise it selects it. `play` gets `tapped` so drags can skip the animation.
 */
export function moveInput(o: {
  turn: Turn | null;
  active: boolean;
  selected: number | null;
  setSelected: (pip: number | null) => void;
  movable: number[];
  dests: Map<number, Move[]>;
  play: (path: Move[], tapped: boolean) => unknown;
}) {
  const { turn, active, selected, setSelected, movable, dests, play } = o;
  return {
    onTap: (pip: number | null) => {
      if (!turn || !active) return;
      if (pip !== null && selected !== null && dests.has(pip)) return void play(dests.get(pip)!, true);
      if (pip !== null && movable.includes(pip)) {
        const d = destinations(turn, pip);
        if (d.size === 1) return void play([...d.values()][0], true);
        return setSelected(pip === selected ? null : pip);
      }
      setSelected(null);
    },
    onDrop: (from: number, to: number | null) => {
      if (!turn || !active) return;
      const d = destinations(turn, from);
      if (to !== null && d.has(to)) return void play(d.get(to)!, false);
      setSelected(from); // show where it can go instead
    },
  };
}
