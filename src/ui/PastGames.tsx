import { useEffect, useState } from 'preact/hooks';
import { botById, LEVEL_NAMES } from '../economy';
import { accuracy, errorRates, LastReview } from '../review';
import { IconChart, IconChevronLeft, IconChevronRight } from './icons';

const when = (at: number) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** The last games kept on this device; tap one to review it. */
export function PastGames({ history, onExit, onOpen, onClear }: { history: LastReview[]; onExit: () => void; onOpen: (lr: LastReview) => void; onClear: () => void }) {
  const [sure, setSure] = useState(false);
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
        <ul class="pg-list">
          {history.map((lr, k) => {
            const bot = botById(lr.botId);
            const pr = errorRates(lr.entries).pr;
            const acc = accuracy(lr.entries);
            const moves = `${lr.entries.length} ${lr.entries.length === 1 ? 'move' : 'moves'} rated`;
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
                      {LEVEL_NAMES[bot.level]} · {when(lr.at)}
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
                    {pr !== null && <small>PR {pr.toFixed(1)}</small>}
                  </span>
                  <IconChevronRight size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {history.length > 0 && (
        <button class={`pg-clear${sure ? ' on' : ''}`} onClick={() => (sure ? (setSure(false), onClear()) : setSure(true))} onBlur={() => setSure(false)}>
          {sure ? 'Tap to confirm' : 'Clear history'}
        </button>
      )}
    </div>
  );
}
