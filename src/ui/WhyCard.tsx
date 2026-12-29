import type { Explanation } from '../explain';
import type { Tone } from '../review';

/**
 * The verdict glyph for a tone: each tone has its own shape as well as its colour, so a verdict reads without colour.
 * Used on every review surface (game review, blunder log, drill, cube review).
 */
export function ToneMark({ tone }: { tone: Tone }) {
  return (
    <svg class={`tm tm-${tone}`} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {tone === 'best' && (
        <>
          <circle cx="8" cy="8" r="6.4" />
          <path d="M5.2 8.3l1.9 1.9 3.7-4" />
        </>
      )}
      {tone === 'good' && <path d="M3.2 8.6l3 3 6.6-6.8" />}
      {tone === 'doubtful' && (
        <>
          <circle cx="8" cy="8" r="6.4" />
          <path d="M5 8h6" />
        </>
      )}
      {tone === 'error' && (
        <>
          <path d="M8 2.4l6.2 10.9H1.8z" />
          <path d="M8 6.4v3.1M8 11.6v.1" />
        </>
      )}
      {tone === 'blunder' && (
        <>
          <circle cx="8" cy="8" r="6.4" />
          <path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" />
        </>
      )}
    </svg>
  );
}

/** "Why is this better?": the main reason, then the numbers behind it, one per line. */
export function WhyCard({ ex, title, onClose }: { ex: Explanation; title: string; onClose: () => void }) {
  return (
    <div class="overlay" onClick={onClose}>
      <div class="card why-card" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        <p class="why-theme">{ex.theme}</p>
        <p class="why-head">{ex.headline}</p>
        <ul class="why-list">
          {ex.details.map((d) => (
            <li>{d}</li>
          ))}
        </ul>
        <div class="actions">
          <button class="primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

/** The numbers behind a stored explanation, for the review screen. Rows rise in one after another when opened. */
/** The closed "The numbers" disclosure under a move's one-line reason. */
export function TheNumbers({ theme, more }: { theme?: string; more?: string[] }) {
  if (!more?.length) return null;
  return (
    <details class="why-more">
      <summary>{theme ? `${theme}: the numbers` : 'The numbers'}</summary>
      <WhyDetails more={more} />
    </details>
  );
}

export function WhyDetails({ more }: { more: string[] }) {
  return (
    <ul class="why-list inline">
      {more.map((d, k) => (
        <li style={`--k:${k}`}>{d}</li>
      ))}
    </ul>
  );
}
