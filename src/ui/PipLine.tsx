import { pipCount, Position } from '../engine/board';

/** Pip counts at the start of a turn: yours and the opponent's, and who leads by how much (fewer pips = closer to home). */
export function PipLine({ start, opp }: { start: Position; opp: string }) {
  const you = pipCount(start, 0);
  const them = pipCount(start, 1);
  const lead = them - you;
  const standing = lead === 0 ? 'level' : lead > 0 ? `you lead by ${lead}` : `you trail by ${-lead}`;
  return (
    <div class="pips-line">
      Pips: you <b>{you}</b> · {opp} <b>{them}</b> · {standing}
    </div>
  );
}
