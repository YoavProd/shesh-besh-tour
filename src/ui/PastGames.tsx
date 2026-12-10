import { useEffect, useState } from 'preact/hooks';
import { botById, LEVEL_NAMES } from '../economy';
import { accuracy, errorRates, LastReview } from '../review';
import { IconChevronLeft, IconChevronRight } from './icons';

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
        {history.length > 0 && (
          <button class={`bl-tool pg-clear${sure ? ' on' : ''}`} onClick={() => (sure ? (setSure(false), onClear()) : setSure(true))} onBlur={() => setSure(false)}>
            {sure ? 'Tap to confirm' : 'Clear history'}
          </button>
        )}
      </header>
      {history.length === 0 ? (
        <div class="bl-empty">
          <h2>No games yet</h2>
          <p>Finish a game and it shows up here, so you can review it later. The last 10 are kept on this device.</p>
          <button class="primary" onClick={onExit}>
            Back
          </button>
        </div>
      ) : (
        <ul class="pg-list">
          {history.map((lr) => {
            const bot = botById(lr.botId);
            const pr = errorRates(lr.entries).pr;
            const acc = accuracy(lr.entries);
            return (
              <li key={lr.at}>
                <button class="pg-row" onClick={() => onOpen(lr)}>
                  <span class={`pg-res ${lr.won ? 'won' : 'lost'}`}>{lr.won ? 'Won' : 'Lost'}</span>
                  <span class="pg-main">
                    <strong>{bot.name}</strong>
                    <small>
                      {LEVEL_NAMES[bot.level]} · {when(lr.at)} · {lr.entries.length} {lr.entries.length === 1 ? 'move' : 'moves'} rated
                    </small>
                  </span>
                  <span class="pg-score">
                    {pr !== null ? `PR ${pr.toFixed(1)}` : acc !== null ? `${acc}%` : ''}
                    {acc !== null && pr !== null && <small>{acc}% accuracy</small>}
                  </span>
                  <IconChevronRight size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
