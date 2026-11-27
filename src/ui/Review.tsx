import { useState } from 'preact/hooks';
import { diceToUse } from '../engine/moves';
import { botById, Profile } from '../economy';
import { accuracy, countTones, describe, notate, pointsOf, TONE_LABEL, TONES, toneOf } from '../review';
import { Board, playArrows } from './Board';

const noop = () => {};

export function Review({ profile, onExit }: { profile: Profile; onExit: () => void }) {
  const lr = profile.lastReview!;
  const bot = botById(lr.botId);
  const [i, setI] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const e = lr.entries[i];
  const tone = toneOf(e.loss);
  const acc = accuracy(lr.entries)!;
  const counts = countTones(lr.entries);
  const nextMistake = () => {
    const n = lr.entries.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (toneOf(lr.entries[j].loss) !== 'best' && toneOf(lr.entries[j].loss) !== 'good') return (setI(j), setSel(null));
    }
  };
  const values = diceToUse(e.dice);
  const alts = e.alts;
  const shown = sel !== null && alts?.[sel];
  const key = (m: typeof e.played) => notate(m).split(' ').sort().join(' ');
  const pct = (x: number) => Math.round(x * 100);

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
          <button class={`dot ${toneOf(x.loss)}${k === i ? ' on' : ''}`} aria-label={`Move ${k + 1}: ${TONE_LABEL[toneOf(x.loss)]}`} onClick={() => (setI(k), setSel(null))} />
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
        arrows={shown ? playArrows(e.start, shown.moves, 'best') : [...playArrows(e.start, e.best, 'best'), ...(tone === 'best' ? [] : playArrows(e.start, e.played, 'played'))]}
        marks={pointsOf(shown ? shown.moves : e.best)}
        onTap={noop}
        onDragStart={noop}
        onDrop={noop}
      />

      <div class="review-text">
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
                <tr class={`${k === 0 ? 'best' : ''}${key(a.moves) === key(e.played) ? ' played' : ''}${k === sel ? ' sel' : ''}`} onClick={() => setSel(k === sel ? null : k)}>
                  <td>{k + 1}</td>
                  <td>
                    {notate(a.moves)}
                    <small>
                      {a.plies}-ply{key(a.moves) === key(e.played) ? ' · played' : ''}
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
          ‹ Prev
        </button>
        <button class="secondary" onClick={nextMistake} disabled={counts.best + counts.good === lr.entries.length}>
          Next mistake
        </button>
        <button class="primary big" onClick={() => (setI(Math.min(lr.entries.length - 1, i + 1)), setSel(null))} disabled={i === lr.entries.length - 1}>
          Next ›
        </button>
      </div>
    </div>
  );
}
