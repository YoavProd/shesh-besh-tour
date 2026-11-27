import { useState } from 'preact/hooks';
import { diceToUse } from '../engine/moves';
import { botById, Profile } from '../economy';
import { accuracy, countTones, pointsOf, TONE_LABEL, TONES, toneOf } from '../review';
import { Board, playArrows } from './Board';
import { CubeReview } from './CubeReview';

const noop = () => {};

export function Review({ profile, onExit }: { profile: Profile; onExit: () => void }) {
  const lr = profile.lastReview!;
  const bot = botById(lr.botId);
  const [i, setI] = useState(0);
  const e = lr.entries[i];
  const tone = toneOf(e.loss);
  const acc = accuracy(lr.entries)!;
  const counts = countTones(lr.entries);
  const nextMistake = () => {
    const n = lr.entries.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (toneOf(lr.entries[j].loss) !== 'best' && toneOf(lr.entries[j].loss) !== 'good') return setI(j);
    }
  };
  const m = e.kind === 'cube' ? null : e; // the checker play, absent for a cube decision
  const values = m ? diceToUse(m.dice) : [];

  return (
    <div class="game review">
      <header class="topbar">
        <button class="icon" aria-label="Close review" onClick={onExit}>
          ‹
        </button>
        <div class="ctx">
          Game review · vs {bot.emoji} {bot.name}
        </div>
      </header>

      <div class="summary">
        <div class="score-ring">
          <strong>{acc}</strong>
          <small>score</small>
        </div>
        <div class="tone-counts">
          {TONES.map((t) => (
            <span class={`chip ${t}`}>
              <i /> {counts[t]} {TONE_LABEL[t]}
            </span>
          ))}
        </div>
      </div>

      <div class="strip" role="tablist" aria-label="Your moves">
        {lr.entries.map((x, k) => (
          <button class={`dot ${toneOf(x.loss)}${k === i ? ' on' : ''}`} aria-label={`Move ${k + 1}: ${TONE_LABEL[toneOf(x.loss)]}`} onClick={() => setI(k)} />
        ))}
      </div>

      <Board
        pos={e.start}
        movable={[]}
        selected={null}
        dests={[]}
        dice={m ? { owner: 0, values, used: values.map(() => false), still: true } : null}
        cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
        flight={null}
        arrows={m ? [...playArrows(e.start, m.best, 'best'), ...(tone === 'best' ? [] : playArrows(e.start, m.played, 'played'))] : []}
        marks={m ? pointsOf(m.best) : []}
        onTap={noop}
        onDragStart={noop}
        onDrop={noop}
      />

      {e.kind === 'cube' ? (
        <CubeReview e={e} i={i} n={lr.entries.length} bot={bot.name} />
      ) : m && (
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
          <p>
            <span class="key best" /> <b>You played the best move.</b> {m.playedText}
          </p>
        ) : (
          <>
            <p>
              <span class="key played" /> <b>You played:</b> {m.playedText}
            </p>
            <p>
              <span class="key best" /> <b>Best was:</b> {m.bestText} {m.why}
            </p>
          </>
        )}
      </div>
      )}

      <div class="actions">
        <button class="secondary" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>
          ‹ Prev
        </button>
        <button class="secondary" onClick={nextMistake} disabled={counts.best + counts.good === lr.entries.length}>
          Next mistake
        </button>
        <button class="primary big" onClick={() => setI(Math.min(lr.entries.length - 1, i + 1))} disabled={i === lr.entries.length - 1}>
          Next ›
        </button>
      </div>
    </div>
  );
}
