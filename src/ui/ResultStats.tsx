import { luckPos, signed2 } from '../resultCard';
import { luckWord } from '../luck';

/** UX-17: what the result card shows under the headline. */
export interface ResultStatsView {
  /** Checker PRs (lower is better); null when nothing was rated for that side. */
  myPr: number | null;
  botPr: number | null;
  /** Your luck minus the bot's, in points; null when it couldn't be measured (no meter then). */
  luck: number | null;
  bot: string;
  /** resultLine's sentence. */
  line: string;
}

const pr = (x: number | null) => (x === null ? '–' : x.toFixed(1));

/** Your PR against the bot's, a luck meter centred on zero, and one sentence: was it you or the dice? */
export function ResultStats({ myPr, botPr, luck, bot, line }: ResultStatsView) {
  const showPr = myPr !== null || botPr !== null;
  return (
    <div class="rc-stats">
      {showPr && (
        <div class="rc-pr" role="group" aria-label="Checker error rate, lower is better">
          <div class="rc-side">
            <b>{pr(myPr)}</b>
            <span>your PR</span>
          </div>
          <div class="rc-mid" aria-hidden="true">
            error rate
            <br />
            lower is better
          </div>
          <div class="rc-side">
            <b>{pr(botPr)}</b>
            <span>{bot}'s PR</span>
          </div>
        </div>
      )}
      {luck !== null && (
        <div class="rc-luck">
          <div
            class="rc-meter"
            role="meter"
            aria-valuemin={-2}
            aria-valuemax={2}
            aria-valuenow={Math.round(luck * 100) / 100}
            aria-valuetext={`Luck ${signed2(luck)} points, ${luckWord(luck)}`}
          >
            <i class="rc-zero" aria-hidden="true" />
            <i class="rc-mark" style={{ left: `${luckPos(luck) * 100}%` }} aria-hidden="true" />
          </div>
          <div class="rc-scale" aria-hidden="true">
            <span>unlucky</span>
            <span class="rc-luckval">luck {signed2(luck)}</span>
            <span>lucky</span>
          </div>
        </div>
      )}
      <p class="rc-line">{line}</p>
    </div>
  );
}
