import { useEffect, useRef, useState } from 'preact/hooks';
import type { Move } from '../engine/board';
import { diceToUse } from '../engine/moves';
import { botById, Profile } from '../economy';
import { explain } from '../explain';
import { accuracy, brief, countAtLeast, countTones, findMistake, MinSize, MIN_SIZES, MIN_SIZE_LABEL, atLeast, describe, errorRates, notate, pointsOf, prBand, PR_LEGEND, ReviewEntry, TONE_LABEL, TONES, toneOf } from '../review';
import { Board } from './Board';
import { CubeReview } from './CubeReview';
import { PipLine } from './PipLine';
import { WhyDetails } from './WhyCard';
import { IconChart, IconCheck, IconChevronLeft, IconChevronRight } from './icons';

const noop = () => {};

/** Score ring, PR and tone counts; used on the review screen and the end-of-game card. */
export function ReviewSummary({ entries, compact = false }: { entries: ReviewEntry[]; compact?: boolean }) {
  const acc = accuracy(entries);
  if (acc === null) return null;
  const { pr, checker, cube } = errorRates(entries);
  const c = countTones(entries);
  const f = (x: number | null) => (x === null ? '–' : x.toFixed(1));
  if (compact)
    return (
      <div class="summary compact">
        <div class="score-ring">
          <strong>{acc}</strong>
        </div>
        <div class="sum-line">
          {pr !== null && (
            <b>
              PR {f(pr)} <span class="band">{prBand(pr)}</span>
            </b>
          )}
          <span class="sum-sub">
            Checker plays {f(checker)} · Cube decisions {f(cube)}
          </span>
        </div>
        <div class="chips">
          {TONES.filter((t) => c[t]).map((t) => (
            <span class={`chip ${t}`}>
              <i /> {c[t]}
            </span>
          ))}
        </div>
        <details class="pr-pop">
          <summary aria-label="What is PR?">?</summary>
          <div>{PR_LEGEND}</div>
        </details>
      </div>
    );
  return (
    <div class="summary">
      <div class="score-ring">
        <strong>{acc}</strong>
        <small>/ 100</small>
      </div>
      <div class="sum-body">
        {pr !== null && (
          <div class="pr-line">
            PR {f(pr)} <span class="band">{prBand(pr)}</span>
          </div>
        )}
        <div class="sum-sub">
          Checker plays {f(checker)} · Cube decisions {f(cube)}
        </div>
        <div class="chips">
          {TONES.filter((t) => c[t]).map((t) => (
            <span class={`chip ${t}`}>
              <i /> {c[t]} {TONE_LABEL[t]}
            </span>
          ))}
        </div>
      </div>
      <details class="pr-help">
        <summary>What is PR?</summary>
        {PR_LEGEND}
      </details>
    </div>
  );
}

import { DiceCard } from './DiceCard';

export function Review({ profile, onExit }: { profile: Profile; onExit: () => void }) {
  const lr = profile.lastReview!;
  const bot = botById(lr.botId);
  const [i, setI] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [showDice, setShowDice] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const e = lr.entries[i];
  const tone = toneOf(e.loss);
  const go = (j: number) => (setI(j), setSel(null));
  // AE-9: jump between mistakes of at least a chosen size; the strip dims the moves below it.
  const [min, setMin] = useState<MinSize>('doubtful');
  const prevErr = findMistake(lr.entries, i, -1, min);
  const nextErr = findMistake(lr.entries, i, 1, min);
  const nMin = countAtLeast(lr.entries, min);
  const cycleMin = () => setMin(MIN_SIZES[(MIN_SIZES.indexOf(min) + 1) % MIN_SIZES.length]);
  // Keyboard (gnubg-style): ←/→ step one decision, Shift+←/→ or [ ] jump between mistakes. Reads the latest state via a ref.
  const nav = useRef({ i, min });
  nav.current = { i, min };
  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const dir = ev.key === 'ArrowLeft' || ev.key === '[' ? -1 : ev.key === 'ArrowRight' || ev.key === ']' ? 1 : 0;
      if (!dir) return;
      ev.preventDefault();
      const { i: at, min: size } = nav.current;
      const j = ev.shiftKey || ev.key === '[' || ev.key === ']' ? findMistake(lr.entries, at, dir, size) : at + dir;
      if (j !== null && j >= 0 && j < lr.entries.length) go(j);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [lr]);
  useEffect(() => {
    (stripRef.current?.children[i] as HTMLElement | undefined)?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [i]);
  const m = e.kind === 'cube' ? null : e; // the checker play, absent for a cube decision
  const values = m ? diceToUse(m.dice) : [];
  const alts = m?.alts;
  const shown = sel !== null && alts?.[sel];
  // Why a tapped play ranks where it does: only worked out for the one open row (each run searches every roll).
  const altWhy = alts && sel !== null && alts[sel] && alts.length > 1 && e
    ? sel === 0
      ? explain(e.start, alts[0], alts[1], bot.name, 'the runner-up')
      : explain(e.start, alts[0], alts[sel], bot.name, 'this play')
    : null;
  const key = (mv: Move[]) => notate(mv).split(' ').sort().join(' ');
  const pct = (x: number) => Math.round(x * 100);
  const playedKey = m ? key(m.played) : '';
  const last = lr.entries.length - 1;
  // One display order everywhere (the bot's lists and the played move order steps differently); arrows keep the real step order.
  const show = (mv: Move[]) => brief([...mv].sort((a, b) => b.from - a.from || b.to - a.to));

  return (
    <div class="review">
      <header class="topbar">
        <button class="icon" aria-label="Close review" onClick={onExit}>
          <IconChevronLeft size={22} />
        </button>
        <div class="ctx">
          Game review · vs {bot.name}
        </div>
        {lr.rollLog && (
          <button type="button" class="icon rv-dice-btn" aria-label="Dice statistics" title="Dice statistics" onClick={() => setShowDice(true)}>
            <IconChart size={20} />
          </button>
        )}
      </header>
      {showDice && (
        <div class="overlay" onClick={() => setShowDice(false)}>
          <div class="card" onClick={(ev) => ev.stopPropagation()}>
            <DiceCard lr={lr} bot={bot.name} />
            <div class="row">
              <button class="secondary" onClick={() => setShowDice(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div class="rv-sum">
        <ReviewSummary entries={lr.entries} compact />
      </div>

      <div class="strip" role="tablist" aria-label="Your moves" ref={stripRef}>
        {lr.entries.map((x, k) => (
          <button class={`dot ${toneOf(x.loss)}${k === i ? ' on' : ''}${atLeast(x.loss, min) ? '' : ' dim'}`} aria-label={`Move ${k + 1}: ${TONE_LABEL[toneOf(x.loss)]}`} onClick={() => go(k)}>
            {k + 1}
          </button>
        ))}
      </div>

      {m ? (
        <div class="review-text rv-info">
          <div class="review-head">
            <strong>
              Move {i + 1} of {lr.entries.length} · rolled {m.dice[0]}-{m.dice[1]}
            </strong>
            <span class={`chip ${tone}`}>
              <i /> {TONE_LABEL[tone]}
            </span>
          </div>
          <PipLine start={e.start} opp={bot.name} />
          {tone === 'best' ? (
            <>
              <p class="verdict best">
                <IconCheck size={16} /> <b>Best move</b> <span class="mv">{show(m.played)}</span>
                {alts && alts.length > 1 && m.why && <small>{m.why.replace(/^Why: /, '')}</small>}
              </p>
              {alts && alts.length > 1 && m.more && m.more.length > 0 && (
                <details class="why-more">
                  <summary>{m.theme ? `${m.theme}: the numbers` : 'The numbers'}</summary>
                  <WhyDetails more={m.more} />
                </details>
              )}
            </>
          ) : (
            <>
              <p class={`verdict ${tone}`}>
                <b>You</b> <span class="mv">{show(m.played)}</span> <small>loses {m.loss.toFixed(3)}</small>
              </p>
              <p class="verdict best">
                <b>Best</b> <span class="mv">{show(m.best)}</span> <small>{m.why.replace(/^Why: /, '')}</small>
              </p>
              {m.more && m.more.length > 0 && (
                <details class="why-more">
                  <summary>{m.theme ? `${m.theme}: the numbers` : 'The numbers'}</summary>
                  <WhyDetails more={m.more} />
                </details>
              )}
            </>
          )}
        </div>
      ) : (
        e.kind === 'cube' && <CubeReview e={e} i={i} n={lr.entries.length} bot={bot.name} />
      )}

      <div class="boardwrap">
        <Board
          mirror={profile.bearOff === 'left'}
          pos={e.start}
          movable={[]}
          selected={null}
          dests={[]}
          dice={m ? { owner: 0, values, used: values.map(() => false), still: true } : null}
          cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
          flight={null}
          plays={m ? (shown ? [{ start: e.start, moves: shown.moves, kind: 'best' as const }] : [{ start: e.start, moves: m.best, kind: 'best' as const }, ...(tone === 'best' ? [] : [{ start: e.start, moves: m.played, kind: 'played' as const }])]) : []}
          marks={m ? pointsOf(shown ? shown.moves : m.best) : []}
          onTap={noop}
          onDragStart={noop}
          onDrop={noop}
        />
      </div>

      {alts && m && (
        <div class="alts">
          <div class="alts-head">
            GNU Backgammon 2-ply · tap a play to see it
          </div>
          <div class="alts-cols" aria-hidden="true">
            <span class="rk">#</span>
            <span class="pl">Play</span>
            <span class="wn">Win</span>
            <span class="ls">Loss</span>
          </div>
          <ol>
            {alts.map((a, k) => {
              const played = key(a.moves) === playedKey;
              const ref = alts[0];
              return (
                <li class={`${k === 0 ? 'best' : ''}${played ? ' played' : ''}${k === sel ? ' sel' : ''}`}>
                  <button type="button" onClick={() => setSel(k === sel ? null : k)} aria-pressed={k === sel}>
                    <span class="rk">{k + 1}</span>
                    <span class="pl">
                      {show(a.moves)}
                      {(k === 0 || played) && (
                        <span class="tags">
                          {k === 0 && <em class="tag best">Best</em>}
                          {played && <em class="tag you">You</em>}
                        </span>
                      )}
                    </span>
                    <span class="wn">{pct(a.probs[0])}%</span>
                    <span class="ls">{a === ref ? '–' : (a.equity - ref.equity).toFixed(3).replace('-', '−')}</span>
                  </button>
                  {k === sel && (
                    <div class="alt-detail">
                      <div>
                        Win/Gammon/BG: you {pct(a.probs[0])}/{pct(a.probs[1])}/{pct(a.probs[2])} · opp {pct(1 - a.probs[0])}/{pct(a.probs[3])}/{pct(a.probs[4])}
                      </div>
                      <div>{describe(a.moves)}</div>
                      {altWhy && (
                        <>
                          <div class="why-line">{k === 0 ? 'Why #1 is best: ' : 'Why #1 ranks higher: '}{altWhy.headline}</div>
                          <details class="why-more">
                            <summary>{altWhy.theme}: the numbers</summary>
                            <WhyDetails more={altWhy.details} />
                          </details>
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <nav class="actions rv-nav" aria-label="Move navigation">
        <button class="secondary" onClick={() => go(Math.max(0, i - 1))} disabled={i === 0}>
          <IconChevronLeft size={16} />
          Prev
        </button>
        <div class="rv-jump" role="group" aria-label="Jump between mistakes">
          <button class="secondary" aria-label={`Previous ${MIN_SIZE_LABEL[min].toLowerCase()}`} title="Previous (Shift+←)" onClick={() => prevErr !== null && go(prevErr)} disabled={prevErr === null}>
            <IconChevronLeft size={16} />
          </button>
          <button class="secondary rv-size" onClick={cycleMin} aria-label={`Jumping between ${MIN_SIZE_LABEL[min].toLowerCase()} (${nMin}). Tap to change.`}>
            <i class={`rv-sw ${min}`} />
            {MIN_SIZE_LABEL[min]} <b>{nMin}</b>
          </button>
          <button class="secondary" aria-label={`Next ${MIN_SIZE_LABEL[min].toLowerCase()}`} title="Next (Shift+→)" onClick={() => nextErr !== null && go(nextErr)} disabled={nextErr === null}>
            <IconChevronRight size={16} />
          </button>
        </div>
        <button class="primary" onClick={() => go(Math.min(last, i + 1))} disabled={i === last}>
          Next
          <IconChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}
