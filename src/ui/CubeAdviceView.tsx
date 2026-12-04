import { CubeAdvice, signed } from '../cubeHint';
import { WhyDetails } from './WhyCard';

/** The live cube hint: verdict, why, and the equities with the best choice in bold. */
export function CubeAdviceView({ a }: { a: CubeAdvice }) {
  return (
    <div class="cube-advice" role="status">
      <p>
        <b>{a.title}.</b> {a.line}
      </p>
      <p class="eqs">
        {a.rows.map(([label, v, best]) => (
          <span class={best ? 'best' : ''}>
            {label} {signed(v)}
          </span>
        ))}
      </p>
      {a.more && a.more.length > 0 && (
        <details class="why-more">
          <summary>The numbers</summary>
          <WhyDetails more={a.more} />
        </details>
      )}
    </div>
  );
}
