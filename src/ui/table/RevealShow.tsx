/** The reveal: lineup, the split (VAR style), the blunder of the day, then the poster. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Move, Position } from '../../engine/board';
import { diceToUse } from '../../engine/moves';
import { chancesCost, notate } from '../../review';
import { shareOut } from '../../table/invite';
import { shareText } from '../../table/reveal';
import type { BlunderOfDay, Reveal, Split, SplitSide } from '../../table/types';
import { Board } from '../Board';
import { IconChevronRight, IconPlay, IconShare } from '../icons';
import { PlayerMark, dayLabel, houseOf, resultLabel } from './parts';
import { drawPoster, splitSentence } from './poster';

export interface RevealShowProps {
  reveal: Reveal;
  tableName: string;
  /** The table's invite link for the share message (solo: the app's own address). */
  link: string;
  /** Board orientation preference (profile.bearOff === 'left'). */
  mirror: boolean;
  /** Replay my split: play on from the split position, with the other player's choice. */
  onReplaySplit: (split: Split, side: 'a' | 'b') => void;
  /** Share the poster/result to WhatsApp (or the system share sheet). */
  onShared: () => void;
  onDone: () => void;
}

type Step = 'lineup' | 'split' | 'blunder' | 'poster';
const STEP_LABEL: Record<Step, string> = { lineup: 'Lineup', split: 'The split', blunder: 'Blunder of the day', poster: 'Poster' };

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const noop = () => {};

/** How long a step stays up before the show moves on by itself. */
const stepMs = (s: Step, rows: number) => (s === 'lineup' ? 3500 + rows * 700 : s === 'split' ? 8000 : 6500);

export function RevealShow({ reveal, tableName, link, mirror, onReplaySplit, onShared, onDone }: RevealShowProps) {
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

  // Auto-advance, restarted on every step; never on the poster, never with reduced motion or once paused by the player.
  useEffect(() => {
    if (still || paused || step === 'poster') return;
    const t = setTimeout(next, stepMs(step, reveal.ranking.length));
    return () => clearTimeout(t);
  }, [k, still, paused]);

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
    if ((e.target as Element).closest?.('button, a, input, select, label')) return;
    next();
  };

  return (
    <div class={`tb-reveal at-${step}${still ? ' still' : ''}`} onClick={tap}>
      <header class="tb-rv-top">
        <ol class="tb-rv-dots" aria-label={`Step ${k + 1} of ${steps.length}: ${STEP_LABEL[step]}`}>
          {steps.map((s, i) => (
            <li class={i < k ? 'done' : i === k ? 'now' : ''} aria-hidden="true">
              {i === k && !still && !paused && s !== 'poster' && <i style={`animation-duration:${stepMs(s, reveal.ranking.length)}ms`} />}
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
        {step === 'lineup' && <Lineup reveal={reveal} houseName={house.name} houseInitial={house.initial} headRef={headRef} />}
        {step === 'split' && reveal.headline && <SplitStep split={reveal.headline} myId={myId} mirror={mirror} headRef={headRef} />}
        {step === 'blunder' && reveal.blunder && <BlunderStep b={reveal.blunder} you={reveal.blunder.playerId === myId} mirror={mirror} headRef={headRef} />}
        {step === 'poster' && (
          <PosterStep reveal={reveal} tableName={tableName} link={link} myId={myId} headRef={headRef} onReplaySplit={onReplaySplit} onShared={onShared} onDone={onDone} />
        )}
      </main>

      {step !== 'poster' && (
        <footer class="tb-rv-nav">
          {!still && (
            <button class="secondary tb-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? 'Play' : 'Pause'}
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

function Lineup({ reveal, houseName, houseInitial, headRef }: { reveal: Reveal; houseName: string; houseInitial: string; headRef: HeadRef }) {
  const rows = reveal.ranking;
  const solo = rows.length <= 1;
  return (
    <section class="tb-lineup" aria-labelledby="tb-lineup-h">
      <p class="tb-eyebrow">{dayLabel(reveal.day)} · against the House</p>
      <h2 id="tb-lineup-h" ref={headRef} tabIndex={-1}>
        {solo ? 'Your game today' : "Today's lineup"}
      </h2>
      <div class="tb-vs">
        <span class="avatar" aria-hidden="true">
          {houseInitial}
        </span>
        <span>
          {houseName} dealt the same dice to {solo ? 'everyone who plays today' : 'everyone at the table'}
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
              {r.name}
              {r.you && !solo && <em class="tb-you">You</em>}
            </span>
            <span class="tb-rank-acc" aria-label={`accuracy ${r.accuracy ?? 'not rated'}`}>
              {r.accuracy ?? '–'}
            </span>
            <span class={`tb-rank-res ${r.won ? 'won' : 'lost'}`}>{resultLabel(r.won, r.points)}</span>
          </li>
        ))}
      </ol>
      {solo && <p class="tb-note">Nobody else has played these dice with you yet. Invite someone and the reveal shows the move where your games split.</p>}
      {!solo && reveal.waiting.length > 0 && <p class="tb-note">Still to play: {reveal.waiting.join(', ')}</p>}
    </section>
  );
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

// ---- 2. the split --------------------------------------------------------

const cubeWord: Record<NonNullable<SplitSide['action']>, string> = { double: 'Doubled', 'no double': 'Held the cube', take: 'Took', pass: 'Passed' };
const choiceOf = (s: SplitSide) => (s.action ? cubeWord[s.action] : s.playedText);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function SplitStep({ split, myId, mirror, headRef }: { split: Split; myId: string; mirror: boolean; headRef: HeadRef }) {
  const nameOf = (s: SplitSide) => (s.playerId === myId ? 'You' : s.name);
  // You are always gold; the other player blue. Side a is the viewer in buildReveal, but check rather than assume.
  const [mine, theirs] = split.b.playerId === myId ? [split.b, split.a] : [split.a, split.b];
  const winner = split.winner === 'even' ? null : split.winner === 'a' ? split.a : split.b;
  const stamp = winner ? (winner.playerId === myId ? 'You win the split' : `${winner.name} wins the split`) : 'Dead even';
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
          {split.why && <p class="tb-why">{split.why.replace(/^Why: /, '')}</p>}
        </div>
      </div>
      <div class={`tb-board-box${mirror ? ' mirror' : ''}`}>
        <FrozenBoard
          pos={split.start}
          dice={split.dice}
          mirror={mirror}
          plays={split.kind === 'move' ? sides.map(({ s, kind }) => ({ moves: s.played, kind })) : []}
        />
        <p class={`tb-stamp${winner ? '' : ' even'}`} role="status">
          {stamp}
        </p>
      </div>
    </section>
  );
}

// ---- 3. the blunder of the day -------------------------------------------

function BlunderStep({ b, you, mirror, headRef }: { b: BlunderOfDay; you: boolean; mirror: boolean; headRef: HeadRef }) {
  const e = b.entry;
  const move = e.kind === 'cube' ? null : e;
  return (
    <section class="tb-blunder tb-boardstep" aria-labelledby="tb-blunder-h">
      <div class="tb-step-text">
        <p class="tb-eyebrow">Blunder of the day</p>
        <h2 id="tb-blunder-h" ref={headRef} tabIndex={-1}>
          <PlayerMark name={b.name} you={you} small />
          {you ? 'You' : b.name}
        </h2>
        <p class="tb-cost">
          Gave up {chancesCost(b.loss).replace('−', '')} winning chances{move ? ` · best was ${notate(move.best)}` : ''}
        </p>
      </div>
      <div class={`tb-board-box${mirror ? ' mirror' : ''}`}>
        <FrozenBoard pos={e.start} dice={move?.dice} cube={e.kind === 'cube' ? e.cube : undefined} mirror={mirror} plays={move ? [{ moves: move.played, kind: 'played' }] : []} />
        <p class="tb-stamp red" role="status">
          {b.caption}
        </p>
      </div>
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
}: {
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
  // Draw the picture as soon as the poster is up, so the share tap goes straight to the share sheet (iOS wants the tap).
  const [file, setFile] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => {
    let live = true;
    drawPoster(reveal, tableName)
      .then((b) => live && setFile(b))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [reveal, tableName]);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    setNote('');
    try {
      let text: string;
      try {
        text = shareText(reveal, tableName, link);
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
              <span class="nm">{r.you && !solo ? `${r.name} (you)` : r.name}</span>
              <span class="acc">{r.accuracy ?? '–'}</span>
            </li>
          ))}
        </ol>
        {h && <p class="tb-poster-line">{splitSentence(h, myId)}</p>}
        <p class="tb-poster-house">
          <span class="avatar" aria-hidden="true">
            {house.initial}
          </span>
          <span>
            {house.name} dealt.{' '}
            {solo
              ? reveal.ranking[0]
                ? `${resultLabel(reveal.ranking[0].won, reveal.ranking[0].points)}.`
                : ''
              : `${wins} of ${reveal.ranking.length} beat the House.`}
          </span>
        </p>
        {reveal.waiting.length > 0 && <p class="tb-poster-wait">Still to play: {reveal.waiting.join(', ')}</p>}
        {solo && <p class="tb-poster-invite">Invite someone to play the same dice</p>}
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
              Replay my split
            </button>
          )}
          <button class="secondary" onClick={onDone}>
            {solo ? 'Done' : 'Back to the table'}
          </button>
        </div>
        <p class="tb-share-note" role="status">
          {note}
        </p>
      </div>
    </section>
  );
}
