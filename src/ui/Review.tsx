import { useState } from 'preact/hooks';
import { diceToUse } from '../engine/moves';
import { botById, Profile } from '../economy';
import { accuracy, countTones, pointsOf, TONE_LABEL, TONES, toneOf } from '../review';
import { xgid } from '../engine/ids';
import { newMatch } from '../engine/game';
import { Board, playArrows } from './Board';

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
  const values = diceToUse(e.dice);
  // shortcut: the cube isn't stored per rated turn, so the XGID shows a centred cube in a money game
  const id = xgid({ pos: e.start, onRoll: 0, cube: { value: 1, owner: null }, dice: e.dice, doubled: false, match: newMatch(0) });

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
        dice={{ owner: 0, values, used: values.map(() => false), still: true }}
        cube={{ value: 1, owner: null }}
        flight={null}
        arrows={[...playArrows(e.start, e.best, 'best'), ...(tone === 'best' ? [] : playArrows(e.start, e.played, 'played'))]}
        marks={pointsOf(e.best)}
        onTap={noop}
        onDragStart={noop}
        onDrop={noop}
      />

      <div class="review-text">
        <p>
          <small>{id}</small>{' '}
          <button class="secondary" onClick={() => navigator.clipboard?.writeText(id)}>
            Copy
          </button>
        </p>
        <div class="review-head">
          <strong>
            Move {i + 1} of {lr.entries.length} · rolled {e.dice[0]}-{e.dice[1]}
          </strong>
          <span class={`chip ${tone}`}>
            <i /> {TONE_LABEL[tone]}
          </span>
        </div>
        {tone === 'best' ? (
          <p>
            <span class="key best" /> <b>You played the best move.</b> {e.playedText}
          </p>
        ) : (
          <>
            <p>
              <span class="key played" /> <b>You played:</b> {e.playedText}
            </p>
            <p>
              <span class="key best" /> <b>Best was:</b> {e.bestText} {e.why}
            </p>
          </>
        )}
      </div>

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
