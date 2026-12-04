import { BAR, Move } from '../engine/board';

/** Standard notation for a play: "13/7* 8/7", "bar/22", "24/20/18"; chains one checker's steps. */
export function notate(moves: Move[]): string {
  const paths: { from: number; to: number; text: string }[] = [];
  for (const m of moves) {
    const to = `${m.to === 0 ? 'off' : m.to}${m.hit ? '*' : ''}`;
    const chain = paths.find((p) => p.to === m.from);
    if (chain) {
      chain.to = m.to;
      chain.text += `/${to}`;
    } else paths.push({ from: m.from, to: m.to, text: `${m.from === BAR ? 'bar' : m.from}/${to}` });
  }
  // Identical consecutive paths merge: "8/5(2)".
  const out: string[] = [];
  for (let i = 0; i < paths.length; ) {
    let n = 1;
    while (paths[i + n] && paths[i + n].text === paths[i].text) n++;
    out.push(n > 1 ? `${paths[i].text}(${n})` : paths[i].text);
    i += n;
  }
  return out.join(' ') || 'no play';
}

/** Order-insensitive form that ignores which step carries the hit mark, so "8/7* 13/7" and "13/7* 8/7" (same play) compare equal. */
const canon = (n: string) => n.replace(/\*/g, '').trim().split(/\s+/).sort().join(' ');
export const sameNotation = (a: string, b: string) => canon(a) === canon(b);

/** Parse the single steps of a simple notation ("13/7*", "bar/22"): used to animate the worked example. */
export function parseStep(token: string): { from: number; to: number } | null {
  const m = /^(bar|\d+)\/(off|\d+)\*?$/.exec(token.trim());
  if (!m) return null;
  return { from: m[1] === 'bar' ? BAR : Number(m[1]), to: m[2] === 'off' ? 0 : Number(m[2]) };
}

const MOVE = /(?:bar|\d{1,2})(?:\/(?:\d{1,2}|off|bar)\*?)+(?:\(\d\))?/g;

// One move in plain words: 13/7 then 6, twice, becomes "13 → 7 → 6 ×2".
const spell = (m: string) =>
  m
    .replace(/\((\d)\)$/, ' ×$1')
    .replace(/\*/g, ' (hit)')
    .replace(/\//g, ' → ');

/** A whole play as a list: "6/5* 8/5" becomes "6 → 5 (hit), 8 → 5". */
export const readablePlay = (play: string) => play.split(' ').map(spell).join(', ');

/** Prose with every move spelled out, so "24/20 13/11" reads "24 → 20, 13 → 11". */
export const readableText = (text: string) => text.replace(new RegExp(`${MOVE.source}(?: ${MOVE.source})*`, 'g'), readablePlay);
