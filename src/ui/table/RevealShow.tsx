/** The reveal: lineup, the split (VAR style), the blunder of the day, then the poster. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Move, Position } from '../../engine/board';
import { diceToUse } from '../../engine/moves';
import { chancesCost, notate } from '../../review';
import { shareOut } from '../../table/invite';
import { shareText, spoils } from '../../table/reveal';
import type { BlunderOfDay, Reveal, RevealStatus, Split, SplitSide } from '../../table/types';
import { Board } from '../Board';
import { IconChevronRight, IconPlay, IconShare } from '../icons';
import { PlayerMark, dayLabel, houseOf, movesLabel, resultLabel } from './parts';
import { drawPoster, splitParts } from './poster';

export interface RevealShowProps {
  reveal: Reveal;
  tableName: string;
  /** The table's invite link for the share message (solo: the app's own address). */
  link: string;
  /** Board orientation preference (profile.bearOff === 'left'). */
  mirror: boolean;
  /** "Play it Abba's way": play on from the split position, with the other player's choice. */
  onReplaySplit: (split: Split, side: 'a' | 'b') => void;
  /** Share the poster/result to WhatsApp (or the system share sheet). */
  onShared: () => void;
  onDone: () => void;
  status?: RevealStatus;
  /** An earlier day's reveal. */
  past?: boolean;
  /** Try the table again (offline, or your game not sent yet). */
  onRetry?: () => void;
}

type Step = 'lineup' | 'split' | 'blunder' | 'poster';
const STEP_LABEL: Record<Step, string> = { lineup: 'Lineup', split: 'The split', blunder: 'Blunder of the day', poster: 'Poster' };

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const noop = () => {};

/** How long the lineup stays up before the show moves on by itself. The split and the blunder wait for the player. */
const lineupMs = (rows: number) => 3500 + rows * 700;

/** The engine's reason without raw equity numbers: "(0.009)" goes, "only 0.009 better" reads "only slightly better". */
export const plainWhy = (why: string) =>
  why
    .replace(/^Why: /, '')
    .replace(/\s*\(\s*[+−-]?\d*\.\d+\s*\)/g, '')
    .replace(/\bonly [+−-]?\d*\.\d+ better\b/g, 'only slightly better');

/** A name as its own bidi island, so a Hebrew name never reorders the words around it. */
const Name = ({ n }: { n: string }) => <bdi>{n}</bdi>;

/** Comma-separated names, each isolated. */
const nameList = (names: string[]) => names.map((n, i) => [i ? ', ' : '', <Name n={n} />]);

const IconPause = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);

export function RevealShow({ reveal, tableName, link, mirror, onReplaySplit, onShared, onDone, status = 'ok', past = false, onRetry }: RevealShowProps) {
  const steps = useMemo<Step[]>(() => ['lineup', ...(reveal.headline ? (['split'] as Step[]) : []), ...(reveal.blunder ? (['blunder'] as Step[]) : []), 'poster'], [reveal]);
  const [k, setK] = useState(0);
  const step = steps[Math.min(k, steps.length - 1)];
  const still = useMemo(reducedMotion, []);
  const [paused, setPaused] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  const myId = reveal.ranking.find((r) => r.you)?.playerId ?? '';
  const house = houseOf(reveal.houseId);

  const next = () => setK((n) => Math.min(n + 1, steps.length - 1));
  const skip = () => setK(steps.length - 1);

  // Only the lineup moves on by itself (never with reduced motion or once paused); the split and the blunder wait to be read.
  // A lineup that offers Retry stays put.
  const auto = step === 'lineup' && !still && status !== 'offline' && status !== 'unposted';
  useEffect(() => {
    if (!auto || paused) return;
    const t = setTimeout(next, lineupMs(reveal.ranking.length));
    return () => clearTimeout(t);
  }, [k, auto, paused]);

  // Each step announces itself: focus moves to its heading.
  useEffect(() => {
    headRef.current?.focus({ preventScroll: true });
  }, [k]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'Escape') step === 'poster' ? onDone() : skip();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [step]);

  const tap = (e: MouseEvent) => {
    if (step === 'poster') return;
    // Taps on the board, the controls or the "Why?" disclosure never move the show on. The path is the one at dispatch:
    // by now the pause toggle may have re-rendered its icon and detached the tapped node.
    const sel = 'button, a, input, select, label, summary, details, .tb-board-box';
    if (e.composedPath().some((n) => n instanceof Element && n.matches(sel))) return;
    next();
  };

  return (
    <div class={`tb-reveal at-${step}${still ? ' still' : ''}`} onClick={tap}>
      <header class="tb-rv-top">
        <ol class="tb-rv-dots" aria-label={`Step ${k + 1} of ${steps.length}: ${STEP_LABEL[step]}`}>
          {steps.map((s, i) => (
            <li class={i < k ? 'done' : i === k ? 'now' : ''} aria-hidden="true">
              {i === k && auto && !paused && s === 'lineup' && <i style={`animation-duration:${lineupMs(reveal.ranking.length)}ms`} />}
            </li>
          ))}
        </ol>
        {step !== 'poster' ? (
          <button class="ghost tb-skip" onClick={skip}>
            Skip
          </button>
        ) : (
          <button class="ghost tb-skip" onClick={onDone}>
            Close
          </button>
        )}
      </header>

      <main class="tb-rv-stage" key={step} aria-live="polite">
        {step === 'lineup' && <Lineup reveal={reveal} status={status} past={past} onRetry={onRetry} houseName={house.name} houseInitial={house.initial} headRef={headRef} />}
        {step === 'split' && reveal.headline && <SplitStep split={reveal.headline} myId={myId} mirror={mirror} headRef={headRef} />}
        {step === 'blunder' && reveal.blunder && (
          <BlunderStep b={reveal.blunder} you={reveal.blunder.playerId === myId} loud={reveal.headline?.winner === 'even'} mirror={mirror} headRef={headRef} />
        )}
        {step === 'poster' && (
          <PosterStep status={status} past={past} reveal={reveal} tableName={tableName} link={link} myId={myId} headRef={headRef} onReplaySplit={onReplaySplit} onShared={onShared} onDone={onDone} />
        )}
      </main>

      {step !== 'poster' && (
        <footer class="tb-rv-nav">
          {auto && (
            <button class="secondary tb-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? 'Resume the show' : 'Pause the show'}>
              {paused ? <IconPlay size={18} /> : <IconPause size={18} />}
            </button>
          )}
          <button class="primary tb-next" onClick={next}>
            Next
            <IconChevronRight size={16} />
          </button>
        </footer>
      )}
    </div>
  );
}

type HeadRef = { current: HTMLHeadingElement | null };

// ---- 1. the lineup ------------------------------------------------------

function Lineup({ reveal, status, past, onRetry, houseName, houseInitial, headRef }: { reveal: Reveal; status: RevealStatus; past: boolean; onRetry?: () => void; houseName: string; houseInitial: string; headRef: HeadRef }) {
  const rows = reveal.ranking;
  const solo = rows.length <= 1;
  return (
    <section class="tb-lineup" aria-labelledby="tb-lineup-h">
      <p class="tb-eyebrow">{dayLabel(reveal.day)} · against the House</p>
      <h2 id="tb-lineup-h" ref={headRef} tabIndex={-1}>
        {past ? (solo ? 'Your game yesterday' : "Yesterday's lineup") : solo ? 'Your game today' : "Today's lineup"}
      </h2>
      <div class="tb-vs">
        <span class="avatar" aria-hidden="true">
          {houseInitial}
        </span>
        <span>
          {houseName} dealt the same dice to {solo && status === 'solo' ? 'everyone who plays today' : 'everyone at the table'}
        </span>
      </div>
      <ol class="tb-ranks">
        {rows.map((r, i) => (
          // Revealed from last place up: the bottom row lands first, the winner last.
          <li class={`tb-rank${r.you ? ' you' : ''}${i === 0 && !solo ? ' first' : ''}`} style={`--d:${(rows.length - 1 - i) * 0.7}s`}>
            <span class="tb-rank-n" aria-hidden="true">
              {solo ? '' : i + 1}
            </span>
            <PlayerMark name={r.name} you={r.you} />
            <span class="tb-rank-name">
              <Name n={r.name} />
              {r.you && !solo && <em class="tb-you">You</em>}
            </span>
            <span class="tb-rank-acc" aria-label={r.accuracy === null ? 'accuracy not rated' : `accuracy ${r.accuracy} out of 100`}>
              {r.accuracy ?? '–'}
              {r.accuracy !== null && <small aria-hidden="true">/100</small>}
            </span>
            <span class={`tb-rank-res ${r.won ? 'won' : 'lost'}`}>
              <span>{resultLabel(r.won, r.points, r.resigned)}</span> · <span>{movesLabel(r.decisions)}</span>
            </span>
          </li>
        ))}
      </ol>
      <LineupNote reveal={reveal} status={status} past={past} />
      {onRetry && (status === 'offline' || status === 'unposted') && (
        <button class="secondary small tb-retry" onClick={onRetry}>
          Retry
        </button>
      )}
    </section>
  );
}

/** What the lineup can honestly say about everyone else. */
function LineupNote({ reveal, status, past }: { reveal: Reveal; status: RevealStatus; past: boolean }) {
  const solo = reveal.ranking.length <= 1;
  const { waiting, sealed } = reveal;
  let note: ComponentChildren = null;
  if (status === 'solo') note = 'Nobody else has played these dice with you yet. Invite someone and the reveal shows the move where your games split.';
  else if (status === 'offline') note = "Can't reach the table, so only your game is here.";
  else if (status === 'unposted')
    note = sealed.length ? (
      <>
        Your game hasn't reached the table yet. Played already: {nameList(sealed)}. Their games open once yours arrives.
      </>
    ) : (
      "Your game hasn't reached the table yet."
    );
  else if (status === 'closed') note = "That day has closed, so this game couldn't be sent to the table.";
  else if (waiting.length && !past)
    note = (
      <>
        {solo ? "You're first. " : ''}Still to play: {nameList(waiting)}
      </>
    );
  else if (solo) note = past ? 'Nobody else played that day.' : 'Nobody else is at this table yet. Invite someone and the reveal shows the move where your games split.';
  return note ? <p class="tb-note">{note}</p> : null;
}

// ---- the frozen board ----------------------------------------------------

/** A read-only board, as on the review screen: one position, the dice, and plays drawn as arrows. Only one is ever on screen. */
function FrozenBoard({ pos, dice, cube, plays, mirror }: { pos: Position; dice?: [number, number]; cube?: { value: number; owner: 0 | 1 | null }; plays: { moves: Move[]; kind: 'best' | 'played' }[]; mirror: boolean }) {
  const values = dice ? diceToUse(dice) : [];
  return (
    <div class="tb-board">
      <Board
        mirror={mirror}
        pos={pos}
        movable={[]}
        selected={null}
        dests={[]}
        dice={dice ? { owner: 0, values, used: values.map(() => false), still: true } : null}
        cube={cube ?? { value: 1, owner: null }}
        flight={null}
        plays={plays.map((p) => ({ start: pos, moves: p.moves, kind: p.kind }))}
        onTap={noop}
        onDragStart={noop}
        onDrop={noop}
      />
    </div>
  );
}

/**
 * The board and its stamp. The SVG letterboxes inside the box (it keeps its shape), so the box tells CSS where the drawn
 * board is (--bx, --bw) and the stamp is placed on the board itself, never past its edge.
 */
function BoardBox({ mirror, children }: { mirror: boolean; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const svg = box?.querySelector<SVGSVGElement>('svg.board');
    if (!box || !svg || typeof ResizeObserver !== 'function') return;
    const place = () => {
      const vb = svg.viewBox.baseVal;
      const r = svg.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (!vb?.width || !vb.height || !r.width) return;
      const w = Math.min(r.width, (r.height * vb.width) / vb.height);
      box.style.setProperty('--bw', `${w}px`);
      box.style.setProperty('--bx', `${r.left - b.left + (r.width - w) / 2}px`);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} class={`tb-board-box${mirror ? ' mirror' : ''}`}>
      {children}
    </div>
  );
}

// ---- 2. the split --------------------------------------------------------

const cubeWord: Record<NonNullable<SplitSide['action']>, string> = { double: 'Doubled', 'no double': 'Held the cube', take: 'Took', pass: 'Passed' };
const choiceOf = (s: SplitSide) => (s.action ? cubeWord[s.action] : s.playedText);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function SplitStep({ split, myId, mirror, headRef }: { split: Split; myId: string; mirror: boolean; headRef: HeadRef }) {
  const nameOf = (s: SplitSide) => (s.playerId === myId ? 'You' : <Name n={s.name} />);
  // You are always gold; the other player blue. Side a is the viewer in buildReveal, but check rather than assume.
  const [mine, theirs] = split.b.playerId === myId ? [split.b, split.a] : [split.a, split.b];
  const winner = split.winner === 'even' ? null : split.winner === 'a' ? split.a : split.b;
  // One look: the winner's name and a tick, or "Both fine" (the share text and the poster say the same).
  const stamp = winner ? (
    <>
      {winner.playerId === myId ? 'You' : <Name n={winner.name} />} ✓
    </>
  ) : (
    'Both fine'
  );
  const why = split.why ? plainWhy(split.why) : '';
  const sides = [
    { s: mine, cls: 'gold', kind: 'played' as const },
    { s: theirs, cls: 'blue', kind: 'best' as const },
  ];
  return (
    <section class="tb-split tb-boardstep" aria-labelledby="tb-split-h">
      <div class="tb-step-text">
        <p class="tb-eyebrow">
          The split · move {split.turn}
          {split.dice ? ` · rolled ${Math.max(...split.dice)}-${Math.min(...split.dice)}` : ''}
        </p>
        <h2 id="tb-split-h" ref={headRef} tabIndex={-1}>
          Same position. Same dice. Two choices.
        </h2>
        <ul class="tb-legend">
          {sides.map(({ s, cls }) => (
            <li class={`${cls}${winner === s ? ' won' : ''}`}>
              <i aria-hidden="true" />
              <b>{nameOf(s)}</b>
              <span class="mv">{choiceOf(s)}</span>
              {s.win !== null && <small>{pct(s.win)} to win</small>}
            </li>
          ))}
        </ul>
        <div class="tb-verdict">
          <p class="tb-ref">
            <span>Engine</span> {split.bestText}
          </p>
          {why && (
            <details class="tb-why-box">
              <summary>Why?</summary>
              <p class="tb-why">{why}</p>
            </details>
          )}
        </div>
      </div>
      <BoardBox mirror={mirror}>
        <FrozenBoard
          pos={split.start}
          dice={split.dice}
          mirror={mirror}
          plays={split.kind === 'move' ? sides.map(({ s, kind }) => ({ moves: s.played, kind })) : []}
        />
        <p class={`tb-stamp${winner ? ' win' : ' even'}`} role="status" aria-label={winner ? `${winner.playerId === myId ? 'You' : winner.name} chose better` : 'Both fine'}>
          {stamp}
        </p>
      </BoardBox>
    </section>
  );
}

// ---- 3. the blunder of the day -------------------------------------------

function BlunderStep({ b, you, loud, mirror, headRef }: { b: BlunderOfDay; you: boolean; loud: boolean; mirror: boolean; headRef: HeadRef }) {
  const e = b.entry;
  const move = e.kind === 'cube' ? null : e;
  const dice = move ? ` · rolled ${Math.max(...move.dice)}-${Math.min(...move.dice)}` : '';
  return (
    <section class="tb-blunder tb-boardstep" aria-labelledby="tb-blunder-h">
      <div class="tb-step-text">
        <p class="tb-eyebrow">
          Blunder of the day{b.turn ? ` · move ${b.turn}` : ''}
          {dice}
        </p>
        <h2 id="tb-blunder-h" ref={headRef} tabIndex={-1}>
          <PlayerMark name={b.name} you={you} small />
          {you ? 'You' : <Name n={b.name} />}
        </h2>
        <p class="tb-cost">
          Gave up {chancesCost(b.loss).replace('−', '')} winning chances{move ? ` · best was ${notate(move.best)}` : ''}
        </p>
      </div>
      <BoardBox mirror={mirror}>
        <FrozenBoard pos={e.start} dice={move?.dice} cube={e.kind === 'cube' ? e.cube : undefined} mirror={mirror} plays={move ? [{ moves: move.played, kind: 'played' }] : []} />
        <p class={`tb-stamp red${loud ? ' loud' : ''}`} role="status">
          {b.caption}
        </p>
      </BoardBox>
    </section>
  );
}

// ---- 4. the poster -------------------------------------------------------

function PosterStep({
  reveal,
  tableName,
  link,
  myId,
  headRef,
  onReplaySplit,
  onShared,
  onDone,
  status,
  past,
}: {
  status: RevealStatus;
  past: boolean;
  reveal: Reveal;
  tableName: string;
  link: string;
  myId: string;
  headRef: HeadRef;
  onReplaySplit: RevealShowProps['onReplaySplit'];
  onShared: () => void;
  onDone: () => void;
}) {
  const house = houseOf(reveal.houseId);
  const solo = reveal.ranking.length <= 1;
  const h = reveal.headline;
  const sealedShare = spoils(reveal, status);
  // Draw the picture as soon as the poster is up, so the share tap goes straight to the share sheet (iOS wants the tap).
  const [file, setFile] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    let live = true;
    drawPoster(reveal, tableName, sealedShare)
      .then((b) => live && setFile(b))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [reveal, tableName, sealedShare]);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      let text: string;
      try {
        text = shareText(reveal, tableName, link, status, past);
      } catch {
        text = `The Table · ${tableName} · ${dayLabel(reveal.day)}`;
      }
      const out = await shareOut({ text, url: link, title: 'The Table', file: file ?? undefined });
      if (out === 'cancelled') return;
      if (out === 'copied') setNote('Copied. Paste it into your group.');
      onShared();
    } finally {
      setBusy(false);
    }
  };

  const other = h ? (h.a.playerId === myId ? 'b' : 'a') : 'b';
  const wins = reveal.ranking.filter((r) => r.won).length;

  return (
    <section class="tb-poster-step" aria-labelledby="tb-poster-h">
      <article class="tb-poster">
        <div class="tb-poster-top">
          <p class="tb-eyebrow">The Table · {dayLabel(reveal.day)}</p>
          <h2 id="tb-poster-h" ref={headRef} tabIndex={-1}>
            {tableName || "Today's dice"}
          </h2>
        </div>
        <ol class="tb-poster-ranks">
          {reveal.ranking.map((r, i) => (
            <li class={r.you ? 'you' : ''}>
              <span class="n">{solo ? '' : i + 1}</span>
              <span class="nm">
                <Name n={r.name} />
                {r.you && !solo ? ' (you)' : ''}
                {r.resigned && <small> · resigned</small>}
              </span>
              <span class="acc" aria-label={r.accuracy === null ? 'accuracy not rated' : `accuracy ${r.accuracy} out of 100`}>
                {r.accuracy ?? '–'}
                {r.accuracy !== null && <small aria-hidden="true">/100</small>}
              </span>
            </li>
          ))}
        </ol>
        {h && <p class="tb-poster-line">{splitParts(h, myId).map((p) => (typeof p === 'string' ? p : <Name n={p.name} />))}</p>}
        <p class="tb-poster-house">
          <span class="avatar" aria-hidden="true">
            {house.initial}
          </span>
          <span>
            {house.name} dealt.{' '}
            {solo
              ? reveal.ranking[0]
                ? `${resultLabel(reveal.ranking[0].won, reveal.ranking[0].points, reveal.ranking[0].resigned)}.`
                : ''
              : `${wins} of ${reveal.ranking.length} beat the House.`}
          </span>
        </p>
        {!past && reveal.waiting.length > 0 && <p class="tb-poster-wait">Still to play: {nameList(reveal.waiting)}</p>}
        {solo && status === 'solo' && <p class="tb-poster-invite">Invite someone to play the same dice</p>}
      </article>

      <div class="tb-poster-actions">
        <button class="primary big" onClick={share} disabled={busy} aria-busy={busy}>
          <IconShare size={18} />
          Share to WhatsApp
        </button>
        <div class="tb-poster-row">
          {h && (
            <button class="secondary" onClick={() => onReplaySplit(h, other)}>
              <IconPlay size={14} />
              <span>
                Play it <Name n={h[other].name} />
                's way
              </span>
            </button>
          )}
          <button class="secondary" onClick={onDone}>
            {status === 'solo' ? 'Done' : 'Back to the table'}
          </button>
        </div>
        <p class="tb-share-note" role="status">
          {note || (sealedShare ? "What you share hides scores and moves, so nobody's game is spoiled." : '')}
        </p>
      </div>
    </section>
  );
}
