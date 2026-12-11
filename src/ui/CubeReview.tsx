import type { CubeEntry } from '../review';
import { TONE_LABEL, toneOf } from '../review';
import { PipLine } from './PipLine';
import { ToneMark, WhyDetails } from './WhyCard';

const ACTION = { double: 'You doubled.', 'no double': "You didn't double.", take: 'You took.', pass: 'You passed.' };
const eq = (x: number) => (x > 0 ? '+' : '') + x.toFixed(3);

/** Review text for one cube decision: the three equities with the proper action highlighted, what was done, and why. */
export function CubeReview({ e, i, n, bot }: { e: CubeEntry; i: number; n: number; bot: string }) {
  const tone = toneOf(e.loss);
  const { d } = e;
  const rows: [string, number, boolean][] = [
    ['No double', d.nd, d.proper === 'no double' || d.proper === 'too good'],
    ['Double, take', d.dt, d.proper === 'double, take'],
    ['Double, pass', d.dp, d.proper === 'double, pass'],
  ];
  return (
    <div class="review-text">
      <div class="review-head">
        <strong>
          Cube decision {i + 1} of {n}
        </strong>
        <span class={`chip ${tone}`}>
          <ToneMark tone={tone} /> {e.label ?? TONE_LABEL[tone]}
        </span>
      </div>
      <PipLine start={e.start} opp={bot} />
      <p class={`verdict ${tone}`}>
        <ToneMark tone={tone} /> <b>{ACTION[e.action]}</b> {e.why.replace(/^Why: /, '')}
      </p>
      {e.more && e.more.length > 0 && (
        <details class="why-more">
          <summary>{e.theme ? `${e.theme}: the numbers` : 'The numbers'}</summary>
          <WhyDetails more={e.more} />
        </details>
      )}
      <table class="cube-eq">
        <caption>Equities for {e.doubler === 0 ? 'you' : bot} (the proper action is highlighted)</caption>
        <tbody>
          {rows.map(([name, v, best], k) => (
            <tr class={best ? 'best' : ''} style={`--k:${k}`}>
              <td>
                {best && <ToneMark tone="best" />} {name}
              </td>
              <td>{eq(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
