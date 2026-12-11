import { useEffect, useState } from 'preact/hooks';
import { botById, LEVEL_NAMES } from '../economy';
import { accuracy, errorRates, LastReview } from '../review';
import { ALL_PAST, filterPast, lengthLabel, PastFilter, pastOptions, SMALL_SAMPLE } from '../pastGames';
import { IconChart, IconChevronLeft, IconChevronRight } from './icons';

const when = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** The last games kept on this device; tap one to review it. */
export function PastGames({ history, onExit, onOpen, onClear }: { history: LastReview[]; onExit: () => void; onOpen: (lr: LastReview) => void; onClear: () => void }) {
  const [sure, setSure] = useState(false);
  const [f, setF] = useState<PastFilter>(ALL_PAST);
  const opts = pastOptions(history);
  const shown = filterPast(history, f);
  const chip = (on: boolean, text: string, pick: () => void) => (
    <button class={`fchip pg-chip${on ? ' on' : ''}`} aria-pressed={on} onClick={pick}>
      {text}
    </button>
  );
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 4000); // WebKit buttons don't take focus on tap, so blur alone can leave it armed
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <div class="blog">
      <header class="topbar">
        <button class="icon" aria-label="Close past games" onClick={onExit}>
          <IconChevronLeft size={22} />
        </button>
        <div class="ctx">Past games</div>
      </header>
      {history.length === 0 ? (
        <div class="bl-empty pg-empty">
          <span class="pg-crest" aria-hidden="true">
            <IconChart size={24} />
          </span>
          <h2>No games yet</h2>
          <p>Finish a game and it shows up here, so you can review it later. The last 10 are kept on this device.</p>
          <button class="primary" onClick={onExit}>
            Play a game
          </button>
        </div>
      ) : (
        <>
        <div class="pg-filters" role="group" aria-label="Filter and sort">
          {opts.bots.length > 1 && chip(f.botId === null, 'All bots', () => setF({ ...f, botId: null }))}
          {opts.bots.length > 1 && opts.bots.map((id) => chip(f.botId === id, botById(id).name, () => setF({ ...f, botId: id })))}
          {opts.lengths.length > 1 && chip(f.length === null, 'Any length', () => setF({ ...f, length: null }))}
          {opts.lengths.length > 1 && opts.lengths.map((n) => chip(f.length === n, lengthLabel(n), () => setF({ ...f, length: n })))}
          {chip(f.sort === 'date', 'Newest', () => setF({ ...f, sort: 'date' }))}
          {chip(f.sort === 'pr', 'Best PR', () => setF({ ...f, sort: 'pr' }))}
        </div>
        <ul class="pg-list">
          {shown.map((lr, k) => {
            const bot = botById(lr.botId);
            const pr = errorRates(lr.entries).pr;
            const acc = accuracy(lr.entries);
            const n = lr.entries.length;
            const moves = `${n} ${n === 1 ? 'move' : 'moves'} rated${n < SMALL_SAMPLE ? ' · small sample' : ''}`;
            return (
              <li key={lr.at} style={`--k:${k}`}>
                <button class="pg-row" onClick={() => onOpen(lr)}>
                  <span class="avatar pg-av" aria-hidden="true">
                    {bot.initial}
                  </span>
                  <span class="pg-main">
                    <span class="pg-head">
                      <strong>{bot.name}</strong>
                      <span class={`pg-res ${lr.won ? 'won' : 'lost'}`}>
                        {lr.won ? (
                          <svg class="pg-glyph" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        ) : (
                          <svg class="pg-glyph" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M7 7l10 10M17 7L7 17" />
                          </svg>
                        )}
                        {lr.won ? 'Won' : 'Lost'}
                      </span>
                    </span>
                    <small>
                      {LEVEL_NAMES[bot.level]} · {typeof lr.length === 'number' ? `${lengthLabel(lr.length)} · ` : ''}
                      {when(lr.at)}
                    </small>
                    <small>{moves}</small>
                  </span>
                  <span class="pg-score">
                    {acc !== null && (
                      <>
                        <strong>{acc}%</strong>
                        <small>accuracy</small>
                      </>
                    )}
                    {pr !== null && (
                      <small>
                        PR {pr.toFixed(1)}
                        {typeof lr.botPr === 'number' ? ` vs ${lr.botPr.toFixed(1)}` : ''}
                      </small>
                    )}
                    {pr !== null && typeof lr.botPr !== 'number' && <small class="pg-note">bot PR n/a</small>}
                    {typeof lr.luck === 'number' && (
                      <small class={`pg-luck ${lr.luck > 10 ? 'up' : lr.luck < -10 ? 'down' : ''}`}>
                        Dice {lr.luck > 10 ? 'lucky' : lr.luck < -10 ? 'unlucky' : 'even'} {Math.round(lr.luck) > 0 ? '+' : Math.round(lr.luck) < 0 ? '−' : ''}
                        {Math.abs(Math.round(lr.luck))}%
                      </small>
                    )}
                  </span>
                  <IconChevronRight size={18} />
                </button>
              </li>
            );
          })}
          {shown.length === 0 && <li class="pg-none">No games match these filters.</li>}
        </ul>
        </>
      )}
      {history.length > 0 && (
        <button class={`pg-clear${sure ? ' on' : ''}`} onClick={() => (sure ? (setSure(false), onClear()) : setSure(true))} onBlur={() => setSure(false)}>
          {sure ? 'Tap to confirm' : 'Clear history'}
        </button>
      )}
    </div>
  );
}
