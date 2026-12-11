import { useEffect, useState } from 'preact/hooks';
import { diceStats, EXPECTED_PIPS, Matrix, SideStats, SumBar } from '../dice-stats';
import type { LastReview } from '../review';
import { canMeasure, LuckSummary, luckWordPct, pct, summarizeLuck } from '../luck';
import { rollLuck } from './hint';

const signed = (n: number) => {
  const t = Math.abs(n).toFixed(2);
  return t === '0.00' ? t : `${n > 0 ? '+' : '−'}${t}`;
};
/** Per-game cache: the engine pass takes a fraction of a second, no need to redo it each time the card opens. */
const luckCache = new Map<number, { eq: number[]; win: number[] } | null>();

/** Luck for the game's rolls: undefined while working, null when it can't be measured. */
function useLuck(lr: LastReview): LuckSummary | null | undefined {
  const log = lr.rollLog ?? [];
  const measurable = canMeasure(log);
  const [luck, setLuck] = useState(() => (measurable ? luckCache.get(lr.at) : null));
  useEffect(() => {
    if (!measurable || luckCache.has(lr.at)) return;
    let live = true;
    rollLuck(log).then((r) => {
      luckCache.set(lr.at, r);
      if (live) setLuck(r);
    });
    return () => {
      live = false;
    };
  }, [lr.at]);
  if (luck === undefined) return undefined;
  return summarizeLuck(log, luck?.eq, luck?.win);
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

/** Distribution of the sum of both dice: a solid bar is what happened, the dark tick is what chance predicts. */
function Sums({ bars, name }: { bars: SumBar[]; name: string }) {
  const top = Math.max(1, ...bars.map((b) => Math.max(b.count, b.expected))) * 1.15;
  return (
    <div class="dc-sums" role="group" aria-label={`${name}: sum of the dice`}>
      {bars.map((b) => (
        <div class="dc-col" role="img" aria-label={`Sum ${b.sum}: ${b.count} rolled, ${f1(b.expected)} expected`} title={`${b.sum}: ${b.count} rolled, ${f1(b.expected)} expected`}>
          <div class="dc-plot">
            <i class="dc-act" style={{ height: `${(b.count / top) * 100}%` }}>
              {b.count > 0 && <em>{b.count}</em>}
            </i>
            <b class="dc-exp" style={{ bottom: `${(b.expected / top) * 100}%` }} />
          </div>
          <span>{b.sum}</span>
        </div>
      ))}
    </div>
  );
}

/** First die down the side, second die across the top. Colour = actual compared with expected, the number = actual. */
function Grid({ m, name }: { m: Matrix; name: string }) {
  const maxDelta = Math.max(1, ...m.cells.flat().map((c) => Math.abs(c - m.expected)));
  const tint = (c: number) => {
    const d = c - m.expected;
    const t = Math.min(1, Math.abs(d) / maxDelta);
    return d >= 0 ? `color-mix(in srgb, var(--dc-more) ${Math.round(t * 85)}%, transparent)` : `color-mix(in srgb, var(--dc-less) ${Math.round(t * 70)}%, transparent)`;
  };
  return (
    <div class="dc-grid" role="group" aria-label={`${name}: every pair of dice`}>
      <span class="dc-corner" />
      {[1, 2, 3, 4, 5, 6].map((c) => (
        <span class="dc-axis">{c}</span>
      ))}
      {m.cells.map((row, r) => (
        <>
          <span class="dc-axis">{r + 1}</span>
          {row.map((c, k) => (
            <span
              class={`dc-cell${r === k ? ' dbl' : ''}`}
              style={{ background: tint(c) }}
              role="img"
              aria-label={`${r + 1} and ${k + 1}: ${c} rolled, ${f1(m.expected)} expected`}
              title={`${r + 1}-${k + 1}: ${c} rolled, ${f1(m.expected)} expected`}
            >
              {c}
            </span>
          ))}
        </>
      ))}
    </div>
  );
}

/** Dice fairness card for a finished game: actual against expected, per side. */
export function DiceCard({ lr, bot }: { lr: LastReview; bot: string }) {
  const [mode, setMode] = useState<'sums' | 'grid'>('sums');
  const luck = useLuck(lr);
  if (!lr.rollLog) return null;
  const st = diceStats(lr.rollLog);
  const sides: [string, SideStats][] = [['You', st[0]], [bot, st[1]]];
  const row = (label: string, cell: (s: SideStats) => [string, string | null]) => (
    <tr>
      <th scope="row">{label}</th>
      {sides.map(([, s]) => {
        const [a, e] = cell(s);
        return (
          <td>
            <b>{a}</b> {e !== null && <small>exp {e}</small>}
          </td>
        );
      })}
    </tr>
  );
  return (
    <section class="dice-card" aria-label="Dice">
      <div class="dc-head">
      <h3>Dice: actual vs expected</h3>
      <table class="dc-table">
        <thead>
          <tr>
            <th />
            {sides.map(([n]) => (
              <th scope="col">{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {row('Rolls', (s) => [String(s.rolls), null])}
          {row('Doubles', (s) => [String(s.doubles), f1(s.expectedDoubles)])}
          {row('Pips / roll', (s) => [s.rolls ? s.avgPips.toFixed(2) : '–', EXPECTED_PIPS.toFixed(2)])}
          {luck !== null && (
            <tr class="dc-luck">
              <th scope="row">Luck</th>
              {[0, 1].map((k) => (
                <td>
                  {luck ? (
                    <>
                      <b>{pct(luck.sides[k].winPct ?? 0)}</b> <small>{luckWordPct(luck.sides[k].winPct ?? 0)}</small>
                    </>
                  ) : (
                    <small>working…</small>
                  )}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>

      <div class="dc-seg" role="tablist" aria-label="Chart type">
        <button type="button" role="tab" aria-selected={mode === 'sums'} class={mode === 'sums' ? 'on' : ''} onClick={() => setMode('sums')}>
          Sum of dice
        </button>
        <button type="button" role="tab" aria-selected={mode === 'grid'} class={mode === 'grid' ? 'on' : ''} onClick={() => setMode('grid')}>
          All 36 rolls
        </button>
      </div>

      {mode === 'sums' ? (
        <p class="dc-legend">
          <span>
            <span class="sw act" /> Rolled <span class="sw exp" /> Expected by chance
          </span>
        </p>
      ) : (
        <p class="dc-legend">
          <span>Number = times rolled (first die down, second across).</span>
          <span>
            <span class="sw less" /> fewer than expected <span class="sw more" /> more than expected
          </span>
        </p>
      )}

      </div>

      <div class="dc-body">
      <div class="dc-users">
        {sides.map(([name, s]) => (
          <div class="dc-user">
            <h4>
              {name} <small>{s.rolls} rolls</small>
            </h4>
            {mode === 'sums' ? <Sums bars={s.sums} name={name} /> : <Grid m={s.matrix} name={name} />}
          </div>
        ))}
      </div>
      {mode === 'grid' && (
        <p class="dc-foot">
          Expected per cell: {sides.map(([n, s]) => `${n} ${f1(s.matrix.expected)}`).join(', ')} (rolls ÷ 36). Outlined diagonal = doubles.
        </p>
      )}
      {luck ? <LuckLine luck={luck} points={lr.points} bot={bot} /> : luck === null && <p class="dc-luckline"><small>Luck can't be measured for this game (played before luck was recorded, or the engine isn't loaded).</small></p>}
      </div>
    </section>
  );
}

/** The headline: who the dice favoured, and the result with luck taken out (gnubg's "luck adjusted result"). */
function LuckLine({ luck, points, bot }: { luck: LuckSummary; points?: number; bot: string }) {
  const n = luck.net;
  const np = luck.netPct ?? 0;
  const who = luckWordPct(np) === 'even' ? 'The dice were about even.' : `The dice gave ${np > 0 ? 'you' : bot} ${pct(Math.abs(np))} winning chances.`;
  return (
    <p class="dc-luckline">
      {who}
      {points !== undefined && (
        <>
          {' '}
          {points > 0 ? 'You won' : 'You lost'} {Math.abs(points)}; with luck taken out, <b>{signed(points - n)}</b>.
        </>
      )}
      <small>Luck = how much each roll raised or lowered that side's chance of winning compared with an average roll, added up over the game (GNU Backgammon). Lucky above +10%, unlucky below −10%.</small>
    </p>
  );
}
