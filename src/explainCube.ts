/**
 * Plain-language reasons for a cube decision (AE-18): why double, why wait, why take or pass.
 * gnubg decides; this reports the facts behind it: win and gammon chances, race lead, what the board looks like.
 * Numbers are money play, without a match score.
 */
import { other, Player, Position } from './engine/board';
import type { CubeDecision } from './engine/gnubg';
import { Explanation, features, themeOf } from './explain';

const pct = (x: number) => Math.round(x * 100);
const eq = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(2);

/**
 * `pos` is the position the doubler faces (about to roll), `d` gnubg's analysis for `doubler`.
 * `you` is the player the text speaks to. null when the analysis has no probabilities (an old save).
 */
export function explainCube(pos: Position, d: CubeDecision, doubler: Player, opp: string, you: Player = 0): Explanation | null {
  if (!d.probs) return null;
  const deciding = doubler === you; // you decide whether to double; otherwise you answer the double
  const [dw, dwg, dwb, dlg, dlb] = d.probs;
  const [win, wg, wb, lg, lb] = deciding ? d.probs : [1 - dw, dlg, dlb, dwg, dwb];
  const gw = wg + wb;
  const gl = lg + lb;
  const f = features(pos, you, !deciding); // hit chances only matter when the opponent rolls next
  const them = features(pos, other(you), false);
  const need = pct(1 - d.takeLimit); // what the taker needs

  // Facts about the board, strongest first; the first one also closes the headline.
  const facts: { short: string; detail: string }[] = [];
  if (!f.contact) {
    const lead = f.pips[1] - f.pips[0];
    const share = pct(Math.abs(lead) / Math.max(1, f.pips[0]));
    facts.push({
      short: `it is a pure race and you ${lead >= 0 ? 'lead' : 'trail'} by ${Math.abs(lead)} pips`,
      detail: `Pure race: you ${lead >= 0 ? 'lead' : 'trail'} by ${Math.abs(lead)} pips (${share}% of your count of ${f.pips[0]}). A lead of about 8% is where doubling starts; about 12% is a pass.`,
    });
  } else {
    if (f.oppBar) facts.push({ short: `${opp} is on the bar`, detail: `${opp} has ${f.oppBar} checker${f.oppBar > 1 ? 's' : ''} on the bar, which is the start of an attack.` });
    if (them.oppBar) facts.push({ short: 'you are on the bar', detail: `You have ${them.oppBar} checker${them.oppBar > 1 ? 's' : ''} on the bar and must enter first.` });
    if (f.prime >= 4) facts.push({ short: `you hold a ${f.prime}-point prime`, detail: `You hold a ${f.prime}-point prime in a row, which is hard to escape.` });
    if (them.prime >= 4) facts.push({ short: `${opp} holds a ${them.prime}-point prime`, detail: `${opp} holds a ${them.prime}-point prime in a row against your back checkers.` });
    if (f.back >= 3) facts.push({ short: `${f.back} of your checkers are still back`, detail: `${f.back} of your checkers are still behind ${opp}'s points.` });
    if (them.back >= 3) facts.push({ short: `${opp} still has ${them.back} checkers back`, detail: `${opp} still has ${them.back} checkers behind your points.` });
    if (f.anchors.length) facts.push({ short: `you hold an anchor on ${opp}'s ${25 - f.anchors[0]}-point`, detail: `You hold an anchor on ${opp}'s ${25 - f.anchors[0]}-point, so you always have a safe landing spot.` });
    if (!deciding && f.hitRolls >= 8) facts.push({ short: `${opp} can hit you on ${pct(f.hitRolls / 36)}% of rolls`, detail: `${opp} can hit a checker that costs you 8+ pips on ${f.hitRolls} of 36 rolls (${pct(f.hitRolls / 36)}%).` });
  }
  const tail = facts.length ? ` ${facts[0].short.charAt(0).toUpperCase()}${facts[0].short.slice(1)}.` : '';
  const gam = gw >= 0.15 ? `, with ${pct(gw)}% gammons` : '';

  let headline: string;
  const details: string[] = [`Win chance ${pct(win)}%; gammons: you win ${pct(gw)}% and lose ${pct(gl)}%.`];
  if (deciding) {
    const doubled = Math.min(d.dt, 1);
    if (d.proper === 'too good') {
      headline = `You're ${pct(win)}% to win with ${pct(gw)}% gammons: playing on is worth ${eq(d.nd)}, more than the 1 point ${opp} would give you by passing.${tail}`;
    } else if (d.proper === 'no double') {
      const why = !f.contact && f.pips[1] <= f.pips[0] ? `a ${f.pips[0] - f.pips[1]}-pip deficit is no reason to double` : win < 0.6 ? 'that is not enough of a lead' : `doubling now hands ${opp} the cube while you still have little to gain`;
      headline = `You're about ${pct(win)}% to win${gam}: ${why}. Playing on is worth ${eq(d.nd)}; doubling would be ${eq(doubled)}.${tail}`;
    } else if (d.proper === 'double, take') {
      headline = `You're about ${pct(win)}% to win${gam}: a strong lead, and ${opp} (${pct(1 - win)}%) is still above the roughly ${need}% needed to take. Doubling is worth ${eq(d.dt)} against ${eq(d.nd)} for waiting.${tail}`;
    } else {
      headline = `You're about ${pct(win)}% to win${gam}: ${opp} would be below the roughly ${need}% needed to take, so doubling wins the point now (${eq(1)} against ${eq(d.nd)} for playing on).${tail}`;
    }
    details.push(`${opp} can take down to about ${need}% wins (${pct(1 - win)}% here).`);
  } else {
    const pass = d.dt > 1;
    if (pass) {
      headline = `You're only about ${pct(win)}% to win${gl >= 0.2 ? ` and you lose ${pct(gl)}% gammons` : ''}, below the roughly ${need}% you need to take. Taking is worth ${eq(-d.dt)} to you; passing costs ${eq(-1)}.${tail}`;
    } else {
      headline = `You're about ${pct(win)}% to win, above the roughly ${need}% you need to take, so playing on at the higher stakes (${eq(-d.dt)}) beats passing (${eq(-1)}).${tail}`;
    }
    details.push(`You need about ${need}% wins to take (you have ${pct(win)}%).`);
  }
  for (const x of facts) details.push(x.detail);
  details.push('These numbers are for money play, without a match score.');
  return { headline, details: details.filter((x, i, a) => a.indexOf(x) === i), theme: themeOf(pos, f, you) };
}
