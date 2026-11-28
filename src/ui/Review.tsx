import { useState } from 'preact/hooks';
import type { Move } from '../engine/board';
import { diceToUse } from '../engine/moves';
import { botById, Profile } from '../economy';
import { accuracy, brief, countTones, describe, errorRates, notate, pointsOf, prBand, PR_LEGEND, ReviewEntry, TONE_LABEL, TONES, toneOf } from '../review';
import { xgid } from '../engine/ids';
import { newMatch } from '../engine/game';
import { Board, playArrows } from './Board';
import { CubeReview } from './CubeReview';
import { IconCheck, IconChevronLeft, IconChevronRight } from './icons';

const noop = () => {};

/** Score ring, PR and tone counts; used on the review screen and the end-of-game card. */
export function ReviewSummary({ entries }: { entries: ReviewEntry[] }) {
  const acc = accuracy(entries);
  if (acc === null) return null;
  const { pr, checker, cube } = errorRates(entries);
  const c = countTones(entries);
  const f = (x: number | null) => (x === null ? '–' : x.toFixed(1));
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
          Checker {f(checker)} · Cube {f(cube)}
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

export function Review({ profile, onExit }: { profile: Profile; onExit: () => void }) {
  const lr = profile.lastReview!;
  const bot = botById(lr.botId);
  const [i, setI] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const e = lr.entries[i];
  const tone = toneOf(e.loss);
  const counts = countTones(lr.entries);
  const nextMistake = () => {
    const n = lr.entries.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (toneOf(lr.entries[j].loss) !== 'best' && toneOf(lr.entries[j].loss) !== 'good') return (setI(j), setSel(null));
    }
  };
  const m = e.kind === 'cube' ? null : e; // the checker play, absent for a cube decision
  const values = m ? diceToUse(m.dice) : [];
  const alts = m?.alts;
  const shown = sel !== null && alts?.[sel];
  const key = (mv: Move[]) => notate(mv).split(' ').sort().join(' ');
  const pct = (x: number) => Math.round(x * 100);
  // shortcut: the cube isn't stored per rated turn, so the XGID shows a centred cube in a money game
  const id = m && xgid({ pos: m.start, onRoll: 0, cube: { value: 1, owner: null }, dice: m.dice, doubled: false, match: newMatch(0) });

  return (
    <div class="game review">
      <header class="topbar">
        <button class="icon" aria-label="Close review" onClick={onExit}>
          <IconChevronLeft size={22} />
        </button>
        <div class="ctx">
          Game review · vs {bot.emoji} {bot.name}
        </div>
      </header>

      <ReviewSummary entries={lr.entries} />

      <div class="strip" role="tablist" aria-label="Your moves">
        {lr.entries.map((x, k) => (
          <button class={`dot ${toneOf(x.loss)}${k === i ? ' on' : ''}`} aria-label={`Move ${k + 1}: ${TONE_LABEL[toneOf(x.loss)]}`} onClick={() => (setI(k), setSel(null))} />
        ))}
      </div>

      {m && (
      <div class="review-text">
        <div class="review-head">
          <strong>
            Move {i + 1} of {lr.entries.length} · rolled {m.dice[0]}-{m.dice[1]}
          </strong>
          <span class={`chip ${tone}`}>
            <i /> {TONE_LABEL[tone]}
          </span>
        </div>
        {tone === 'best' ? (
          <p class="verdict best">
            <IconCheck size={16} /> <b>Best move</b> <span class="mv">{brief(m.played)}</span>
          </p>
        ) : (
          <>
            <p class={`verdict ${tone}`}>
              <b>You</b> <span class="mv">{brief(m.played)}</span> <small>loses {m.loss.toFixed(3)}</small>
            </p>
            <p class="verdict best">
              <b>Best</b> <span class="mv">{brief(m.best)}</span> <small>{m.why.replace(/^Why: /, '')}</small>
            </p>
          </>
        )}
      </div>
      )}


      <Board
        pos={e.start}
        movable={[]}
        selected={null}
        dests={[]}
        dice={m ? { owner: 0, values, used: values.map(() => false), still: true } : null}
        cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
        flight={null}
        arrows={m ? (shown ? playArrows(e.start, shown.moves, 'best') : [...playArrows(e.start, m.best, 'best'), ...(tone === 'best' ? [] : playArrows(e.start, m.played, 'played'))]) : []}
        marks={m ? pointsOf(shown ? shown.moves : m.best) : []}
        onTap={noop}
        onDragStart={noop}
        onDrop={noop}
      />
      {e.kind === 'cube' && <CubeReview e={e} i={i} n={lr.entries.length} bot={bot.name} />}
      {m && (
        <div class="idrow">
          <small>{id}</small>
          <button class="secondary" onClick={() => id && navigator.clipboard?.writeText(id)}>
            Copy ID
          </button>
        </div>
      )}

      {alts && (
        <div class="alts">
          <div class="alts-head">GNU Backgammon {alts.some((a) => a.plies === 2) ? '2-ply' : '0-ply'} · tap a play to see it</div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Play</th>
                <th>Equity</th>
                <th>Loss</th>
                <th>You W/G/BG %</th>
                <th>Opp W/G/BG %</th>
              </tr>
            </thead>
            <tbody>
              {alts.map((a, k) => (
                <tr class={`${k === 0 ? 'best' : ''}${key(a.moves) === key(m!.played) ? ' played' : ''}${k === sel ? ' sel' : ''}`} onClick={() => setSel(k === sel ? null : k)}>
                  <td>{k + 1}</td>
                  <td>
                    {brief(a.moves)}
                    <small>
                      {a.plies}-ply{key(a.moves) === key(m!.played) ? ' · played' : ''}
                    </small>
                  </td>
                  <td>{a.equity.toFixed(3)}</td>
                  <td>{k === 0 ? '–' : (a.equity - alts[0].equity).toFixed(3).replace('-', '−')}</td>
                  <td>{`${pct(a.probs[0])}/${pct(a.probs[1])}/${pct(a.probs[2])}`}</td>
                  <td>{`${pct(1 - a.probs[0])}/${pct(a.probs[3])}/${pct(a.probs[4])}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown && <p class="alts-text">{describe(shown.moves)}</p>}
        </div>
      )}

      <div class="actions">
        <button class="secondary" onClick={() => (setI(Math.max(0, i - 1)), setSel(null))} disabled={i === 0}>
          <IconChevronLeft size={16} />
          Prev
        </button>
        <button class="secondary" onClick={nextMistake} disabled={counts.best + counts.good === lr.entries.length}>
          Next mistake
        </button>
        <button class="primary big" onClick={() => (setI(Math.min(lr.entries.length - 1, i + 1)), setSel(null))} disabled={i === lr.entries.length - 1}>
          Next
          <IconChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
