import type { Position } from './engine/board';
import type { CubeDecision } from './engine/gnubg';
import { explainCube } from './explainCube';

/** What the live cube hint shows: the verdict, one line of why, and the equities with the best choice marked. */
export interface CubeAdvice {
  title: string;
  line: string;
  rows: [label: string, equity: number, best: boolean][];
  /** The facts behind the line, when the analysis carries win and gammon chances. */
  more?: string[];
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
export const signed = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(3);

/** Training hint before you roll: should you double? `d` is gnubg's analysis for you. */
export function doublerAdvice(d: CubeDecision, opp: string, pos?: Position): CubeAdvice {
  const a = plainDoubler(d, opp);
  const ex = pos && explainCube(pos, d, 0, opp);
  return ex ? { ...a, line: ex.headline, more: ex.details } : a;
}

function plainDoubler(d: CubeDecision, opp: string): CubeAdvice {
  const rows: CubeAdvice['rows'] = [
    ['No double', d.nd, d.proper === 'no double' || d.proper === 'too good'],
    ['Double, take', d.dt, d.proper === 'double, take'],
    ['Double, pass', d.dp, d.proper === 'double, pass'],
  ];
  switch (d.proper) {
    case 'no double':
      return { title: "Don't double yet", line: `You're about ${pct(d.win)} to win, not enough of a lead.`, rows };
    case 'too good':
      return { title: "Don't double: play on", line: 'You are so far ahead that playing for a gammon beats doubling.', rows };
    case 'double, take':
      return { title: 'Double', line: `You're about ${pct(d.win)} to win and ${opp} can still take, so doubling pays.`, rows };
    default:
      return { title: 'Double', line: `You are so far ahead that ${opp} should pass: doubling wins the point now.`, rows };
  }
}

/** Training hint when the bot doubles you: take or pass? `d` is gnubg's analysis for the bot (the doubler). */
export function takerAdvice(d: CubeDecision, pos?: Position, opp = 'Your opponent'): CubeAdvice {
  const a = plainTaker(d);
  const ex = pos && explainCube(pos, d, 1, opp);
  return ex ? { ...a, line: ex.headline, more: ex.details } : a;
}

function plainTaker(d: CubeDecision): CubeAdvice {
  const pass = d.dt > 1;
  const you = pct(1 - d.win);
  const need = pct(1 - d.takeLimit);
  return {
    title: pass ? 'Pass' : 'Take',
    line: pass ? `You're only about ${you} to win, below the roughly ${need} you need to take.` : `You're about ${you} to win, above the roughly ${need} you need, so playing on is worth it.`,
    rows: [
      ['Take', -d.dt, !pass],
      ['Pass', -1, pass],
    ],
  };
}
