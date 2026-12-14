import { useState } from 'preact/hooks';
import { botById } from '../economy';
import { byBot, inWindow, summarizePr, WINDOWS, SMALL_SAMPLE, type GameSum, type Window } from '../prStats';
import { prBand } from '../review';

const f = (x: number | null) => (x === null ? '–' : x.toFixed(1));
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** SH-8: your error rate over a time window: median and mean PR, decision count, a small-sample note, and a record per bot. */
export function PrStats({ log, now = Date.now() }: { log: GameSum[]; now?: number }) {
  const [w, setW] = useState<Window>('30d');
  if (!log.length) return null;
  const games = inWindow(log, w, now);
  const s = summarizePr(games);
  const bots = byBot(games);
  const label = WINDOWS.find(([id]) => id === w)![1];

  return (
    <section class="prs" aria-label="Your error rate">
      <h3>Error rate</h3>
      <div class="segmented prs-win" role="group" aria-label="Time window">
        {WINDOWS.map(([id, text]) => (
          <button key={id} class={id === w ? 'on' : ''} aria-pressed={id === w} onClick={() => setW(id)}>
            {text}
          </button>
        ))}
      </div>
      {s.decisions === 0 ? (
        <p class="prs-empty">{w === 'max' ? 'No rated moves yet.' : `No rated games in the last ${label.slice(0, -1)} days.`}</p>
      ) : (
        <div class="prs-card">
          <div class="prs-head">
            <div>
              <small>Median PR</small>
              <strong>{f(s.median)}</strong>
              {s.median !== null && <em>{prBand(s.median)}</em>}
            </div>
            <div>
              <small>Mean PR</small>
              <strong>{f(s.mean)}</strong>
            </div>
          </div>
          <dl class="prs-split">
            <div>
              <dt>Checker</dt>
              <dd>{f(s.checker)}</dd>
            </div>
            <div>
              <dt>Cube</dt>
              <dd>{f(s.cube)}</dd>
            </div>
            <div>
              <dt>Games</dt>
              <dd>{s.games}</dd>
            </div>
            <div>
              <dt>Decisions</dt>
              <dd>{s.decisions}</dd>
            </div>
          </dl>
          <p class={`prs-note${s.small ? ' small' : ''}`}>
            {s.small
              ? `Small sample: ${plural(s.decisions, 'decision')} so far. Under ${SMALL_SAMPLE} the numbers swing a lot, so read them as a rough guide.`
              : 'Lower is better. The median is your typical game; the mean pools every decision.'}
          </p>
        </div>
      )}
      {bots.length > 0 && s.decisions > 0 && (
        <div class="records prs-bots" role="table" aria-label="Record per opponent">
          <div role="row" class="prs-bothead">
            <span role="columnheader">Opponent</span>
            <span role="columnheader">Won–lost</span>
            <span role="columnheader">Median PR</span>
          </div>
          {bots.map(({ botId, s: b }) => (
            <div role="row" key={botId}>
              <span role="cell">{botById(botId).name}</span>
              <span role="cell" class="rec-score">
                {b.wins}–{b.games - b.wins}
              </span>
              <span role="cell" class="rec-score">
                {f(b.median)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
