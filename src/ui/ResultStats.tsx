import { luckPos, prWord } from '../resultCard';
import { luckWord } from '../luck';

/** UX-17: what the result card shows under the headline. */
export interface ResultStatsView {
  /** Checker PRs (lower is better); null when nothing was rated for that side. */
  myPr: number | null;
  botPr: number | null;
  /** Your luck minus the bot's, in points per game; null when it couldn't be measured (no meter then). */
  luck: number | null;
  /** Very lucky rolls: [yours, the bot's]; null when they weren't counted. */
  rolls?: [number, number] | null;
  bot: string;
  /** resultLine's sentence. */
  line: string;
}

const pr = (x: number | null) => (x === null ? '–' : x.toFixed(1));

/** "lucky for you", "about even", "very unlucky for you". */
const diceWords = (luck: number) => {
  const w = luckWord(luck);
  return w === 'about even' ? w : `${w} for you`;
};

/** Your PR against the bot's, a luck meter centred on zero, and one sentence: was it you or the dice? */
export function ResultStats({ myPr, botPr, luck, rolls, bot, line }: ResultStatsView) {
  const showPr = myPr !== null || botPr !== null;
  return (
    <div class="rc-stats">
      {showPr && (
        <div class="rc-prbox">
          <div class="rc-cap">Error rate (PR) · lower is better</div>
          <div class="rc-pr" role="group" aria-label="Checker error rate, lower is better">
            <div class="rc-side">
              <b>{pr(myPr)}</b>
              <span>You</span>
              {myPr !== null && <em>{prWord(myPr)}</em>}
            </div>
            <div class="rc-vs" aria-hidden="true">vs</div>
            <div class="rc-side">
              <b>{pr(botPr)}</b>
              <span>{bot}</span>
              {botPr !== null && <em>{prWord(botPr)}</em>}
            </div>
          </div>
        </div>
      )}
      {luck !== null && (
        <div class="rc-luck">
          <div class="rc-cap">
            Dice: <b class="rc-luckval">{diceWords(luck)}</b>
          </div>
          <div class="rc-meterrow">
            <span aria-hidden="true">unlucky</span>
            <div
              class="rc-meter"
              role="meter"
              aria-valuemin={-2}
              aria-valuemax={2}
              aria-valuenow={Math.round(luck * 100) / 100}
              aria-valuetext={`Dice ${diceWords(luck)}`}
            >
              <i class="rc-zero" aria-hidden="true" />
              <i class="rc-mark" style={{ left: `${luckPos(luck) * 100}%` }} aria-hidden="true" />
            </div>
            <span aria-hidden="true">lucky</span>
          </div>
          {rolls && (
            <div class="rc-rolls" title="Rolls far better than an average roll in that position">
              Big rolls: you {rolls[0]} · {bot} {rolls[1]}
            </div>
          )}
        </div>
      )}
      <p class="rc-line">{line}</p>
    </div>
  );
}
