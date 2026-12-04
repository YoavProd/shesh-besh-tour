import { diceStats, EXPECTED_PIPS, SideStats } from '../dice-stats';
import type { LastReview } from '../review';
import { SeedLine } from './SeedLine';

function Hist({ s }: { s: SideStats }) {
  const max = Math.max(1, ...s.histogram.map((h) => h.count));
  return (
    <div class="dc-hist" role="img" aria-label={`Histogram of the ${s.rolls} rolls`}>
      {s.histogram.map((h) => (
        <div class="dc-bar" title={`${h.a}-${h.b}: ${h.count}`}>
          <i class={h.a === h.b ? 'dbl' : ''} style={{ height: `${(h.count / max) * 100}%` }} />
          <span>{h.a}{h.b}</span>
        </div>
      ))}
    </div>
  );
}

/** Dice fairness card for a finished game: doubles against expectation, average pips, and a histogram of the 21 rolls, per side. */
export function DiceCard({ lr, bot }: { lr: LastReview; bot: string }) {
  if (!lr.rollLog) return null;
  const st = diceStats(lr.rollLog);
  const sides: [string, SideStats][] = [['You', st[0]], [bot, st[1]]];
  return (
    <section class="dice-card" aria-label="Dice">
      <h3>Dice</h3>
      <div class="dc-sides">
        {sides.map(([name, s]) => (
          <div class="dc-side">
            <strong>{name}</strong>
            <dl>
              <dt>Rolls</dt>
              <dd>{s.rolls}</dd>
              <dt>Doubles</dt>
              <dd>{s.doubles} <small>/ {s.expectedDoubles.toFixed(1)}</small></dd>
              <dt>Avg pips</dt>
              <dd>{s.rolls ? s.avgPips.toFixed(2) : '–'} <small>/ 8.17</small></dd>
            </dl>
            <Hist s={s} />
          </div>
        ))}
      </div>
      <p class="dc-note">Right-hand figures are expected: doubles = rolls ÷ 6, average {EXPECTED_PIPS.toFixed(2)} pips.</p>
      {lr.seed && <SeedLine seed={lr.seed} />}
    </section>
  );
}
