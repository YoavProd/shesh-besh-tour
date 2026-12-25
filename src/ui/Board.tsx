import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { applyStep, BAR, clonePosition, Move, OFF, own, Player, Position, toIndex, toPip } from '../engine/board';
import type { Cube } from '../engine/game';

// Geometry (SVG user units). Module-wide `let`s: fit() re-computes them to suit the box the board is in.
const M = 12; // frame
const BW = 26; // bar width
const TW = 30; // bear-off tray width
const GAP = 6;
const CONFIRM_W = 144; // the Confirm button drawn where your dice sit (fits the 6-point half at the narrowest board)
const CONFIRM_H = 44; // nearly the whole strip between the two halves (48)
const MIDH = 48; // strip between the halves (dice live here)
let CW = 28; // point width; grows in landscape so the board fills the width
let R = 13; // checker radius
let PH = 196; // point height; grows to fill a tall screen
let VIEW_W = 0;
let VIEW_H = 0;
let MID = 0;
let barX = 0;
let trayX = 0;
let flipH = false; // bear-off tray on the left: the whole board mirrored left to right
/** Left edge of a horizontal span [x, x+w] drawn on the board, mirrored when flipped. */
const X = (x: number, w = 0) => (flipH ? VIEW_W - x - w : x);
function layout() {
  VIEW_W = M + 12 * CW + BW + GAP + TW + M;
  VIEW_H = 2 * M + 2 * PH + MIDH;
  MID = VIEW_H / 2;
  barX = M + 6 * CW;
  trayX = barX + BW + 6 * CW + GAP;
}
layout();
// shortcut: geometry is module-wide, fine while only one Board is on screen at a time.
function fit(w: number, h: number, stretch: boolean): boolean {
  if (!w || !h) return false;
  let cw = 28;
  let ph = 196;
  if (stretch && w / h > 1.05) {
    // Landscape: fixed point height, points widen until the board fills the width.
    ph = 168;
    const vw = ((2 * M + 2 * ph + MIDH) * w) / h;
    cw = Math.min(54, Math.max(28, (vw - 2 * M - BW - GAP - TW) / 12));
  } else if (stretch) {
    const baseW = M + 12 * 28 + BW + GAP + TW + M;
    ph = Math.round(Math.min(320, Math.max(196, ((baseW * h) / w - 2 * M - MIDH) / 2)));
  }
  const r = Math.min(18, Math.max(13, Math.round(cw * 0.46)));
  if (cw === CW && ph === PH && r === R) return false;
  CW = cw;
  PH = ph;
  R = r;
  layout();
  return true;
}

const colX = (c: number) => X(M + c * CW + (c >= 6 ? BW : 0), CW);

/** How many checkers fit a point before the stack is squeezed. */
const stackCap = () => Math.max(5, Math.floor((PH - 4) / (2 * R)));

/** Absolute index 0..11 = bottom row (right to left), 12..23 = top row (left to right). */
function geom(i: number) {
  const top = i >= 12;
  return { top, x: colX(top ? i - 12 : 11 - i) };
}

/** Centre of the k-th checker (of n) at an owner's pip (25 = bar, 0 = off). */
export function spotXY(owner: Player, pip: number, k: number, n: number): [number, number] {
  if (pip === OFF) {
    const y = owner === 0 ? VIEW_H - M - 5 - k * 9.5 : M + 5 + k * 9.5;
    return [X(trayX + TW / 2), y];
  }
  if (pip === BAR) {
    const step = Math.min(2 * R, (PH - 30 - 2 * R) / Math.max(n - 1, 1));
    return [X(barX + BW / 2), owner === 0 ? MID + 30 + k * step : MID - 30 - k * step];
  }
  const { top, x } = geom(toIndex(owner, pip));
  const step = n <= stackCap() ? 2 * R : (PH - 2 * R) / (n - 1);
  return [x + CW / 2, top ? M + R + k * step : VIEW_H - M - R - k * step];
}

/** Where the top checker of a stack sits (or where the next one would land with `extra` = 1). */
/** The position with one checker picked up from `pip` (it is in the air while animating). */
export function lift(s: Position, owner: Player, pip: number): Position {
  const n = clonePosition(s);
  if (pip === BAR) n.bar[owner]--;
  else n.points[toIndex(owner, pip)] -= owner === 0 ? 1 : -1;
  return n;
}

export function topSpot(pos: Position, owner: Player, pip: number, extra = 0): [number, number] {
  const n = (pip === OFF ? pos.off[owner] : own(pos, owner, pip)) + extra;
  return spotXY(owner, pip, Math.max(n - 1, 0), Math.max(n, 1));
}

/** Which of player 0's pips is under a board coordinate (0 = tray, 25 = bar). */
function pipAt(x: number, y: number): number | null {
  if (flipH) x = VIEW_W - x;
  if (x >= trayX - GAP) return OFF;
  if (x >= barX && x < barX + BW) return BAR;
  const c = x < barX ? Math.floor((x - M) / CW) : 6 + Math.floor((x - barX - BW) / CW);
  if (c < 0 || c > 11) return null;
  return toPip(0, y < MID ? 12 + c : 11 - c);
}

export interface Flight {
  key: number;
  owner: Player;
  from: [number, number];
  to: [number, number];
  ms: number;
}

export interface Arrow {
  from: [number, number];
  to: [number, number];
  kind?: 'best' | 'played';
}

/** Arrows for a play, drawn on the position before it was made. */
export function playArrows(start: Position, moves: Move[], kind: Arrow['kind'] = 'best'): Arrow[] {
  let s = start;
  return moves.map((m) => {
    const after = applyStep(s, 0, m.from, m.die).pos;
    const a: Arrow = { from: topSpot(s, 0, m.from), to: topSpot(after, 0, m.to), kind };
    s = after;
    return a;
  });
}

export interface DiceView {
  owner: Player;
  values: number[];
  used: boolean[];
  /** Show without the tumble (review screen). */
  still?: boolean;
}

export interface BoardProps {
  pos: Position;
  movable: number[];
  selected: number | null;
  dests: number[];
  dice: DiceView | null;
  cube: Cube;
  flight: Flight | null;
  /** A short ring flash where a hit landed. */
  burst?: { key: number; xy: [number, number] } | null;
  hint?: string;
  /** Dice rest on your side before you roll; tap them to roll (or double first). */
  rollable?: boolean;
  /** The last roll, left resting where your dice go until you roll again (5-2 before any roll). */
  idleDice?: [number, number];
  onDiceTap?: () => void;
  /** Your moves are made and wait for Confirm: a Confirm button sits where your dice are, instead of beside the board. */
  onConfirm?: () => void;
  /** Nobody can double any more (Crawford game, dead cube, or the cube is at 64): drawn dimmed. */
  cubeOff?: boolean;
  /** Mirror the board so the bear-off tray is on the left. */
  mirror?: boolean;
  /** The cube on the right edge: tap it to offer a double (when allowed). */
  canDouble?: boolean;
  onCubeTap?: () => void;
  /** Plays to draw as numbered arrows. Resolved at render time so they always use the geometry the board is drawn with. */
  plays?: { start: Position; moves: Move[]; kind?: Arrow['kind'] }[];
  /** Points (1–24) to outline, when the text refers to them. */
  marks?: number[];
  onTap: (pip: number | null) => void;
  onDragStart: (pip: number) => void;
  onDrop: (from: number, to: number | null) => void;
}

const DOTS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** A die that tumbles (spins and flickers through faces) when it first appears. */
function Die({ x, y, value, used, size, spin = false, idle = false }: { x: number; y: number; value: number; used: boolean; size: number; spin?: boolean; idle?: boolean }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (!spin) return;
    let n = 0;
    const id = setInterval(() => {
      n++;
      setShown(n >= 9 ? value : 1 + Math.floor(Math.random() * 6));
      if (n >= 9) clearInterval(id);
    }, 60 * (Number(document.documentElement.style.getPropertyValue('--gspeed')) || 1));
    return () => clearInterval(id);
  }, []);
  return (
    <g class={`die${used ? ' used' : ''}${idle ? ' idle' : ''}`} transform={`translate(${x},${y})`}>
      <g class={spin ? 'die-roll' : ''}>
        <rect class="die-under" x={-size / 2} y={-size / 2 + size * 0.07} width={size} height={size} rx={size * 0.2} />
        <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={size * 0.2} />
        <rect class="die-bevel" x={-size / 2 + 0.5} y={-size / 2 + 0.5} width={size - 1} height={size - 1} rx={size * 0.2} />
        {DOTS[shown].map(([dx, dy]) => (
          <circle cx={dx * size * 0.26} cy={dy * size * 0.26} r={size * 0.09} />
        ))}
      </g>
    </g>
  );
}

function Checker({ x, y, owner, cls = '', label }: { x: number; y: number; owner: Player; cls?: string; label?: number }) {
  return (
    <g class={`checker p${owner} ${cls}`} transform={`translate(${x},${y})`}>
      {!cls.includes('ghost') && <circle r={R * 1.28} cx={R * 0.1} cy={R * 0.2} class="shadow" />}
      {cls.includes('selected') && <circle r={R * 1.9} class="halo" />}
      {owner === 1 && <circle r={R + 1.05} class="edge" />}
      <circle r={R} class="body" />
      <circle r={R * 0.5} cx={-R * 0.3} cy={-R * 0.34} class="spec" />
      <circle r={R * 0.62} class="ring" />
      {label !== undefined && (
        <text y={4.5} text-anchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}

export function Board(props: BoardProps) {
  const { pos, movable, selected, dests, dice, cube, flight, burst, hint, rollable, idleDice = [5, 2], onDiceTap, onConfirm, canDouble, cubeOff, mirror, onCubeTap, plays = [], marks = [], onTap, onDragStart, onDrop } = props;
  flipH = !!mirror; // module-wide like the rest of the geometry, set before anything is placed
  const svgRef = useRef<SVGSVGElement>(null);
  const flyRef = useRef<SVGGElement>(null);
  const drag = useRef<{ from: number; sx: number; sy: number; moved: boolean } | null>(null);
  const [dragXY, setDragXY] = useState<[number, number] | null>(null);
  const [, refit] = useState(0);

  useLayoutEffect(() => {
    const box = svgRef.current?.parentElement;
    if (!box) return;
    const doFit = () => fit(box.clientWidth, box.clientHeight, box.classList.contains('boardwrap')) && refit((n) => n + 1);
    doFit(); // geometry is module-wide: reset it to this board's box before the first paint
    const ro = new ResizeObserver(doFit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!flight || !flyRef.current) return;
    flyRef.current.animate(
      [
        { transform: `translate(${flight.from[0]}px, ${flight.from[1]}px)` },
        { transform: `translate(${flight.to[0]}px, ${flight.to[1]}px)` },
      ],
      { duration: flight.ms, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' },
    );
    // The piece is lifted off the board on the way (bigger), then settles with a small squash.
    const piece = flyRef.current.firstElementChild;
    if (piece && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      piece.animate(
        [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1.22)', offset: 0.4 },
          { transform: 'scale(1.1)', offset: 0.78 },
          { transform: 'scale(0.92)', offset: 0.93 },
          { transform: 'scale(1)', offset: 1 },
        ],
        { duration: flight.ms, easing: 'ease-in-out', fill: 'forwards' },
      );
    }
  }, [flight?.key]);

  const toSvg = (e: PointerEvent): [number, number] => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [r.x, r.y];
  };

  const down = (e: PointerEvent) => {
    const [x, y] = toSvg(e);
    const pip = pipAt(x, y);
    if (pip !== null && movable.includes(pip)) {
      drag.current = { from: pip, sx: x, sy: y, moved: false };
      svgRef.current!.setPointerCapture(e.pointerId);
    } else {
      drag.current = null;
    }
  };

  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [x, y] = toSvg(e);
    if (!d.moved && Math.hypot(x - d.sx, y - d.sy) > 8) {
      d.moved = true;
      onDragStart(d.from);
    }
    if (d.moved) setDragXY([x, y]);
  };

  const up = (e: PointerEvent) => {
    const [x, y] = toSvg(e);
    const d = drag.current;
    drag.current = null;
    setDragXY(null);
    if (d?.moved) onDrop(d.from, pipAt(x, y));
    else if (onConfirm && Math.abs(x - X(M + 9 * CW + BW)) < CONFIRM_W / 2 + 4 && Math.abs(y - MID) < CONFIRM_H / 2 + 6) onConfirm();
    else if (canDouble && Math.abs(x - X(trayX + TW / 2)) < 22 && Math.abs(y - (cube.owner === 0 ? MID + 34 : MID)) < 22) onCubeTap?.();
    else if (rollable && !dice && Math.abs(x - X(M + 9 * CW + BW)) < 38 && Math.abs(y - MID) < 22) onDiceTap?.(); // just the two dice on your side
    else onTap(pipAt(x, y));
  };

  // While dragging, the lifted checker is drawn under the finger instead of on its stack.
  const lifted = dragXY && drag.current ? drag.current.from : null;
  const count = (owner: Player, pip: number) => own(pos, owner, pip) - (owner === 0 && pip === lifted ? 1 : 0);

  const points: JSX.Element[] = [];
  const checkers: JSX.Element[] = [];
  for (let i = 0; i < 24; i++) {
    const { top, x } = geom(i);
    const pip = toPip(0, i);
    const base = top ? M : VIEW_H - M;
    const tip = top ? M + PH - 6 : VIEW_H - M - PH + 6;
    points.push(
      <polygon
        key={`pt${i}`}
        points={`${x + 1},${base} ${x + CW - 1},${base} ${x + CW / 2},${tip}`}
        class={`point ${top ? 'up' : 'dn'} ${i % 2 ? 'a' : 'b'}${dests.includes(pip) ? ' target' : ''}${marks.includes(pip) ? ' marked' : ''}`}
      />,
    );
  }
  for (const owner of [0, 1] as Player[]) {
    for (let pip = 1; pip <= 25; pip++) {
      const n = count(owner, pip);
      for (let k = 0; k < n; k++) {
        const [cx, cy] = spotXY(owner, pip, k, n);
        const isTop = k === n - 1;
        let cls = '';
        if (owner === 0 && isTop && selected === pip) cls = 'selected';
        else if (owner === 0 && isTop && selected === null && movable.includes(pip)) cls = 'movable';
        checkers.push(
          <Checker key={`c${owner}-${pip}-${k}`} x={cx} y={cy} owner={owner} cls={cls} label={isTop && n > stackCap() ? n : undefined} />,
        );
      }
    }
  }

  // Ghosts show where the selected checker can go.
  const ghosts = dests.map((pip) => {
    const [gx, gy] = topSpot(pos, 0, pip, pip === OFF ? 1 : own(pos, 0, pip) > 0 ? 1 : 0);
    return pip === OFF ? (
      <rect key={`g${pip}`} x={X(trayX + 3, TW - 6)} y={gy - 4.6} width={TW - 6} height={9.2} rx={2.5} class="slab p0 ghost" />
    ) : (
      <Checker key={`g${pip}`} x={gx} y={gy} owner={0} cls="ghost" />
    );
  });

  const slabs: JSX.Element[] = [];
  for (const owner of [0, 1] as Player[]) {
    for (let k = 0; k < pos.off[owner]; k++) {
      const [, y] = spotXY(owner, OFF, k, 0);
      slabs.push(<rect key={`o${owner}-${k}`} x={X(trayX + 3, TW - 6)} y={y - 4.6} width={TW - 6} height={9.2} rx={2.5} class={`slab p${owner}`} />);
    }
  }

  const diceEls: JSX.Element[] = [];
  if (onConfirm) {
    // The turn is played and waits for Confirm: the button takes the dice's place, right where the eye already is.
    const cx = X(M + 9 * CW + BW);
    diceEls.push(
      <g
        key="confirm"
        class="board-confirm"
        role="button"
        tabIndex={0}
        aria-label="Confirm your move"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onConfirm();
          }
        }}
      >
        <defs>
          <linearGradient id="confirm-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--gold-hi)' }} />
            <stop offset="0.5" style={{ stopColor: 'var(--gold)' }} />
            <stop offset="1" style={{ stopColor: 'var(--gold-lo)' }} />
          </linearGradient>
        </defs>
        {/* halo that breathes, the raised lip, then the face: it reads as a button you press, not a label */}
        <rect class="halo" x={cx - CONFIRM_W / 2} y={MID - CONFIRM_H / 2} width={CONFIRM_W} height={CONFIRM_H} rx={12} />
        <rect class="lip" x={cx - CONFIRM_W / 2} y={MID - CONFIRM_H / 2 + 3} width={CONFIRM_W} height={CONFIRM_H - 1} rx={12} />
        <g class="face">
          <rect x={cx - CONFIRM_W / 2} y={MID - CONFIRM_H / 2 - 1} width={CONFIRM_W} height={CONFIRM_H - 1} rx={12} />
          <text x={cx} y={MID - 1.5} text-anchor="middle" dominant-baseline="central">
            <tspan class="tick">✓</tspan>
            <tspan dx="5">CONFIRM</tspan>
          </text>
        </g>
      </g>,
    );
  } else if (dice) {
    const size = dice.values.length === 4 ? 24 : 32;
    const gap = size + 8;
    const cx = X(dice.owner === 0 ? M + 9 * CW + BW : M + 3 * CW);
    const left = cx - ((dice.values.length - 1) * gap) / 2;
    // Keyed by owner and values: a new roll (e.g. the bot's after you were stuck) remounts the dice instead of reusing the old faces.
    dice.values.forEach((v, k) => diceEls.push(<Die key={`d${dice.owner}-${dice.values.join('')}-${k}`} x={left + k * gap} y={MID} value={v} used={dice.used[k]} size={size} spin={!dice.still} />));
  } else if (rollable) {
    const cx = X(M + 9 * CW + BW);
    diceEls.push(<Die key={`i0-${idleDice[0]}`} x={cx - 20} y={MID} value={idleDice[0]} used={false} size={32} idle />, <Die key={`i1-${idleDice[1]}`} x={cx + 20} y={MID} value={idleDice[1]} used={false} size={32} idle />);
    diceEls.push(
      <text key="it" x={cx} y={MID + 32} class="board-hint" text-anchor="middle">
        TAP TO ROLL
      </text>,
    );
  }

  const cubeY = cube.owner === null ? MID : cube.owner === 0 ? MID + 34 : MID - 34;
  const arrows = plays.flatMap((p) => playArrows(p.start, p.moves, p.kind));
  const offTarget = dests.includes(OFF);

  return (
    <svg
      ref={svgRef}
      class="board"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        drag.current = null;
        setDragXY(null);
      }}
    >
      <defs>
        <radialGradient id="felt-grad" cx="50%" cy="50%" r="70%">
          <stop offset="0%" class="felt-a" />
          <stop offset="100%" class="felt-b" />
        </radialGradient>
        <linearGradient id="die-face" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" class="die-a" />
          <stop offset="45%" class="die-a" />
          <stop offset="100%" class="die-b" />
        </linearGradient>
        <linearGradient id="frame-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="fr-a" />
          <stop offset="100%" class="fr-b" />
        </linearGradient>
        <linearGradient id="bar-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" class="bar-a" />
          <stop offset="50%" class="bar-b" />
          <stop offset="100%" class="bar-a" />
        </linearGradient>
        <linearGradient id="tray-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="tray-a" />
          <stop offset="100%" class="tray-b" />
        </linearGradient>
        <linearGradient id="pt-up" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="pt-a" />
          <stop offset="100%" class="pt-z" />
        </linearGradient>
        <linearGradient id="pt-dn" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" class="pt-a" />
          <stop offset="100%" class="pt-z" />
        </linearGradient>
        <linearGradient id="pt-up-b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="pt-b" />
          <stop offset="100%" class="pt-bz" />
        </linearGradient>
        <linearGradient id="pt-dn-b" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" class="pt-b" />
          <stop offset="100%" class="pt-bz" />
        </linearGradient>
        <linearGradient id="pt-tg-up" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="tg-a" />
          <stop offset="100%" class="tg-z" />
        </linearGradient>
        <linearGradient id="pt-tg-dn" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" class="tg-a" />
          <stop offset="100%" class="tg-z" />
        </linearGradient>
        <linearGradient id="sl0" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="g0a" />
          <stop offset="100%" class="g0b" />
        </linearGradient>
        <linearGradient id="sl1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="g1a" />
          <stop offset="100%" class="g1b" />
        </linearGradient>
        <linearGradient id="cube-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" class="cb-a" />
          <stop offset="100%" class="cb-b" />
        </linearGradient>
        <radialGradient id="vig" cx="50%" cy="50%" r="72%">
          <stop offset="55%" class="vig-a" />
          <stop offset="100%" class="vig-b" />
        </radialGradient>
        <radialGradient id="csh" cx="50%" cy="50%" r="50%">
          <stop offset="0%" class="sh-a" />
          <stop offset="60%" class="sh-b" />
          <stop offset="100%" class="sh-z" />
        </radialGradient>
        <radialGradient id="spec" cx="50%" cy="50%" r="50%">
          <stop offset="0%" class="sp-a" />
          <stop offset="100%" class="sp-z" />
        </radialGradient>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" class="ha-a" />
          <stop offset="58%" class="ha-b" />
          <stop offset="100%" class="ha-z" />
        </radialGradient>
        <pattern id="grain" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle class="grain-dot" cx="1" cy="1.4" r="0.45" />
          <circle class="grain-dot" cx="4.1" cy="3.8" r="0.5" />
          <circle class="grain-dot" cx="2.7" cy="5.1" r="0.35" />
          <circle class="grain-dot" cx="5.3" cy="0.7" r="0.3" />
        </pattern>
        <pattern id="wood" width="96" height="14" patternUnits="userSpaceOnUse">
          <path class="wood-line" d="M0,4 C20,1.5 44,6.5 68,3.5 S96,4 96,4" />
          <path class="wood-line" d="M0,11 C22,8.5 40,12.5 64,10 S96,11 96,11" />
        </pattern>
        <radialGradient id="g0" cx="35%" cy="30%" r="75%">
          <stop offset="0%" class="g0a" />
          <stop offset="100%" class="g0b" />
        </radialGradient>
        <radialGradient id="g1" cx="35%" cy="30%" r="75%">
          <stop offset="0%" class="g1a" />
          <stop offset="100%" class="g1b" />
        </radialGradient>
        <marker id="arrowhead-best" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" class="arrowhead best" />
        </marker>
        <marker id="arrowhead-played" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" class="arrowhead played" />
        </marker>
      </defs>
      <rect width={VIEW_W} height={VIEW_H} rx={14} class="frame" />
      <rect width={VIEW_W} height={VIEW_H} rx={14} class="wood" />
      <rect x={X(M, 6 * CW)} y={M} width={6 * CW} height={VIEW_H - 2 * M} rx={3} class="felt" />
      <rect x={X(barX + BW, 6 * CW)} y={M} width={6 * CW} height={VIEW_H - 2 * M} rx={3} class="felt" />
      <rect x={X(M, 6 * CW)} y={M} width={6 * CW} height={VIEW_H - 2 * M} rx={3} class="felt-shade" />
      <rect x={X(barX + BW, 6 * CW)} y={M} width={6 * CW} height={VIEW_H - 2 * M} rx={3} class="felt-shade" />
      <rect x={X(M, 6 * CW)} y={M} width={6 * CW} height={VIEW_H - 2 * M} rx={3} class="grain" />
      <rect x={X(barX + BW, 6 * CW)} y={M} width={6 * CW} height={VIEW_H - 2 * M} rx={3} class="grain" />
      <rect x={X(barX + BW, 6 * CW)} y={MID + 4} width={6 * CW} height={PH + MIDH / 2 - 4} class="home" />
      <rect x={X(barX, BW)} y={M} width={BW} height={VIEW_H - 2 * M} class="bar" />
      <rect x={X(trayX, TW)} y={M} width={TW} height={VIEW_H - 2 * M} rx={4} class={`tray${offTarget ? ' target' : ''}`} />
      {points}
      {Array.from({ length: 24 }, (_, i) => {
        const { top, x } = geom(i);
        return (
          <text key={`n${i}`} x={x + CW / 2} y={top ? 9 : VIEW_H - 4} class={`pipnum${marks.includes(toPip(0, i)) ? ' marked' : ''}`} text-anchor="middle">
            {toPip(0, i)}
          </text>
        );
      })}
      {slabs}
      {checkers}
      {ghosts}
      {diceEls}
      <g class={`cube${canDouble ? ' can' : ''}${cubeOff ? ' off' : ''}`} transform={`translate(${X(trayX + TW / 2)},${cubeY})`}>
        <g class="cube-face" key={cube.value}>
          <rect class="cube-under" x={-13} y={-11} width={26} height={26} rx={5} />
          <rect x={-13} y={-13} width={26} height={26} rx={5} />
          <text y={5.5} text-anchor="middle">
            {cube.value === 1 ? 64 : cube.value}
          </text>
        </g>
      </g>
      {hint && (
        <text x={VIEW_W / 2} y={MID + 5} class="board-hint" text-anchor="middle">
          {hint}
        </text>
      )}
      {arrows.map((a, k) => (
        <g key={`a${k}`} class={`hint-arrow ${a.kind ?? 'best'}`}>
          <line pathLength={1} x1={a.from[0]} y1={a.from[1]} x2={a.to[0]} y2={a.to[1]} marker-end={`url(#arrowhead-${a.kind ?? 'best'})`} />
          <circle cx={a.from[0]} cy={a.from[1]} r={7} />
          <text x={a.from[0]} y={a.from[1] + 3.5} text-anchor="middle">
            {k + 1}
          </text>
        </g>
      ))}
      {flight && (
        <g ref={flyRef} class="flying">
          <Checker x={0} y={0} owner={flight.owner} />
        </g>
      )}
      {burst && (
        <g key={burst.key} class="burst" transform={`translate(${burst.xy[0]},${burst.xy[1]})`}>
          <circle r={R} />
          <circle r={R} class="b2" />
        </g>
      )}
      {dragXY && <Checker x={dragXY[0]} y={dragXY[1] - 10} owner={0} cls="dragging" />}
    </svg>
  );
}
