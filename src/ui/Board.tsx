import type { JSX } from 'preact';
import { BAR, OFF, Position, toPip } from '../engine/board';

export interface BoardProps {
  pos: Position;
  /** Player 0's pips that can start a move now. */
  movable: number[];
  /** Player 0's selected source pip (25 = bar). */
  selected: number | null;
  /** Player 0's destination pips for the selected checker (0 = bear off). */
  targets: number[];
  dice: number[] | null;
  remaining: number[];
  diceOwner: 0 | 1 | null;
  onPip: (pip: number) => void;
  onOff: () => void;
}

// Geometry (SVG user units).
const M = 8; // outer margin
const CW = 28; // point column width
const BW = 24; // bar width
const TW = 30; // bear-off tray width
const R = 13; // checker radius
const PH = 150; // point height
const VIEW_W = M + 12 * CW + BW + 6 + TW + M;
const VIEW_H = 2 * M + 2 * PH + 44;
const MID = VIEW_H / 2;

const colX = (c: number) => M + c * CW + (c >= 6 ? BW : 0);
const barX = M + 6 * CW;
const trayX = M + 12 * CW + BW + 6;

/** Absolute index 0..11 is the bottom row (right to left), 12..23 the top row (left to right). */
function geom(i: number) {
  const top = i >= 12;
  const c = top ? i - 12 : 11 - i;
  return { top, x: colX(c) };
}

const PIP_DOTS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

function Die({ x, y, value, used, size }: { x: number; y: number; value: number; used: boolean; size: number }) {
  const s = size;
  return (
    <g class={used ? 'die used' : 'die'} transform={`translate(${x},${y})`}>
      <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.18} />
      {PIP_DOTS[value].map(([dx, dy]) => (
        <circle cx={dx * s * 0.26} cy={dy * s * 0.26} r={s * 0.09} />
      ))}
    </g>
  );
}

function Checker({ x, y, owner, label, ring }: { x: number; y: number; owner: 0 | 1; label?: number; ring?: boolean }) {
  return (
    <g class={`checker p${owner}${ring ? ' selected' : ''}`}>
      <circle cx={x} cy={y} r={R} />
      <circle cx={x} cy={y} r={R * 0.62} class="inner" />
      {label !== undefined && (
        <text x={x} y={y + 4.5} text-anchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}

export function Board(props: BoardProps) {
  const { pos, movable, selected, targets, dice, remaining, diceOwner, onPip, onOff } = props;

  const points = [];
  const checkers = [];
  for (let i = 0; i < 24; i++) {
    const { top, x } = geom(i);
    const pip = toPip(0, i);
    const base = top ? M : VIEW_H - M;
    const tip = top ? M + PH : VIEW_H - M - PH;
    const target = targets.includes(pip);
    points.push(
      <g key={`pt${i}`} onClick={() => onPip(pip)}>
        <rect x={x} y={top ? M : MID} width={CW} height={MID - M} class="hit" />
        <polygon points={`${x},${base} ${x + CW},${base} ${x + CW / 2},${tip}`} class={`point ${i % 2 ? 'a' : 'b'}${target ? ' target' : ''}`} />
        <text x={x + CW / 2} y={top ? M - 1.5 : VIEW_H - 1} class="pipnum" text-anchor="middle">
          {pip}
        </text>
      </g>,
    );
    const v = pos.points[i];
    const n = Math.abs(v);
    const owner: 0 | 1 = v > 0 ? 0 : 1;
    const shown = Math.min(n, 5);
    for (let k = 0; k < shown; k++) {
      const cy = top ? M + R + 1 + k * 2 * R : VIEW_H - M - R - 1 - k * 2 * R;
      const last = k === shown - 1;
      checkers.push(
        <Checker
          key={`c${i}-${k}`}
          x={x + CW / 2}
          y={cy}
          owner={owner}
          label={last && n > 5 ? n : undefined}
          ring={last && owner === 0 && selected === pip}
        />,
      );
    }
    if (owner === 0 && movable.includes(pip) && selected !== pip && n > 0) {
      const k = shown - 1;
      const cy = top ? M + R + 1 + k * 2 * R : VIEW_H - M - R - 1 - k * 2 * R;
      checkers.push(<circle key={`m${i}`} cx={x + CW / 2} cy={cy} r={R + 2} class="movable" />);
    }
  }

  // Bar checkers: player 0 below the middle, player 1 above.
  const barCheckers = [];
  for (const owner of [0, 1] as const) {
    const n = pos.bar[owner];
    for (let k = 0; k < Math.min(n, 4); k++) {
      const cy = owner === 0 ? MID + 22 + k * 2 * R : MID - 22 - k * 2 * R;
      const last = k === Math.min(n, 4) - 1;
      barCheckers.push(
        <Checker
          key={`b${owner}-${k}`}
          x={barX + BW / 2}
          y={cy}
          owner={owner}
          label={last && n > 1 ? n : undefined}
          ring={last && owner === 0 && selected === BAR}
        />,
      );
    }
  }

  // Borne-off checkers as thin slabs in the tray.
  const offSlabs = [];
  for (const owner of [0, 1] as const) {
    for (let k = 0; k < pos.off[owner]; k++) {
      const y = owner === 0 ? VIEW_H - M - 8 - k * 9 : M + 1 + k * 9;
      offSlabs.push(<rect key={`o${owner}-${k}`} x={trayX + 3} y={y} width={TW - 6} height={7} rx={2} class={`slab p${owner}`} />);
    }
  }

  // Dice sit on the right half for the human, the left half for the bot.
  const diceEls: JSX.Element[] = [];
  if (dice && diceOwner !== null) {
    const halfStart = diceOwner === 0 ? colX(6) : colX(0);
    const cx = halfStart + 3 * CW;
    const size = dice.length === 4 ? 22 : 30;
    const gap = size + 8;
    const left = cx - ((dice.length - 1) * gap) / 2;
    // For each value, the first (total - remaining) copies are shown as used.
    const usedLeft: Record<number, number> = {};
    for (const d of dice) usedLeft[d] = (usedLeft[d] ?? 0) + 1;
    for (const d of remaining) usedLeft[d]--;
    dice.forEach((d, k) => {
      const used = usedLeft[d] > 0;
      if (used) usedLeft[d]--;
      diceEls.push(<Die key={`d${k}`} x={left + k * gap} y={MID} value={d} used={used} size={size} />);
    });
  }

  const offTarget = targets.includes(OFF);

  return (
    <svg class="board" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid meet">
      <rect x={0} y={0} width={VIEW_W} height={VIEW_H} rx={10} class="frame" />
      <rect x={M} y={M} width={12 * CW + BW} height={VIEW_H - 2 * M} class="felt" />
      <rect x={barX} y={M} width={BW} height={VIEW_H - 2 * M} class="bar" onClick={() => onPip(BAR)} />
      <g onClick={onOff}>
        <rect x={trayX} y={M} width={TW} height={VIEW_H - 2 * M} rx={4} class={`tray${offTarget ? ' target' : ''}`} />
        <rect x={trayX} y={MID - 0.5} width={TW} height={1} class="tray-line" />
      </g>
      {points}
      {checkers}
      {barCheckers}
      {offSlabs}
      {diceEls}
    </svg>
  );
}
