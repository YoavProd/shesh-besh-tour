import type { Explanation } from '../explain';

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

/** The numbers behind a stored explanation, for the review screen. */
export function WhyDetails({ more }: { more: string[] }) {
  return (
    <ul class="why-list inline">
      {more.map((d) => (
        <li>{d}</li>
      ))}
    </ul>
  );
}
