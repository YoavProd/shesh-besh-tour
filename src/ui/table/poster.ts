/** The reveal's poster as a picture (PNG) for the share sheet: the same card as on screen, drawn on a canvas. */
import { playedNames, splitTeaser } from '../../table/reveal';
import type { Reveal, Split, SplitSide } from '../../table/types';
import { dayLabel, houseOf, resultLabel } from './parts';

const cubeVerb: Record<NonNullable<SplitSide['action']>, string> = { double: 'doubled', 'no double': 'held the cube', take: 'took', pass: 'passed' };

/** A sentence in pieces: plain text, and player names kept apart so the screen can isolate each one (<bdi>) for Hebrew. */
export type SentencePart = string | { name: string };

/** "Split at move 7: Abba played 13/7 8/7, you played 24/18. Abba was right." From the viewer's side (`myId` reads as "you"). */
export function splitParts(h: Split, myId: string): SentencePart[] {
  const who = (s: SplitSide): SentencePart => (s.playerId === myId ? 'you' : { name: s.name });
  const did = (s: SplitSide): SentencePart[] => [who(s), ` ${s.action ? cubeVerb[s.action] : `played ${s.playedText}`}`];
  // Lead with the other player, so "you" sits mid-sentence the way people say it.
  const [first, second] = h.a.playerId === myId ? [h.b, h.a] : [h.a, h.b];
  const w = h.winner === 'even' ? null : h.winner === 'a' ? h.a : h.b;
  const verdict: SentencePart[] = !w ? ['Both fine.'] : w.playerId === myId ? ['You were right.'] : [{ name: w.name }, ' was right.'];
  return [`Split at move ${h.turn}: `, ...did(first), ', ', ...did(second), '. ', ...verdict];
}

/** The split sentence as text; `isolate` wraps each name in Unicode isolates (FSI…PDI) so a Hebrew name can't reorder its neighbours. */
export function splitSentence(h: Split, myId: string, isolate = false): string {
  return splitParts(h, myId)
    .map((p) => (typeof p === 'string' ? p : isolate ? `\u2068${p.name}\u2069` : p.name))
    .join('');
}

// Fixed dark palette, so the picture looks the same whatever the phone's theme.
const C = {
  bg: '#14100c',
  bg2: '#1d1712',
  line: '#33291c',
  gold: '#c9a45c',
  goldHi: '#ecd7a0',
  ink: '#f4ecdc',
  muted: '#b3a58c',
  ebony: '#2a2730',
  success: '#9fcf98',
  danger: '#e07a6b',
};
const W = 1080;
const H = 1350;
const PAD = 84;

async function fontsReady(): Promise<{ display: string; sans: string }> {
  const fallback = { display: 'Georgia, "Times New Roman", serif', sans: 'system-ui, -apple-system, Helvetica, Arial, sans-serif' };
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
  if (!fonts?.load) return fallback;
  try {
    const got = await Promise.all([
      fonts.load('500 96px "Cormorant Garamond"'),
      fonts.load('italic 500 48px "Cormorant Garamond"'),
      fonts.load('600 40px Inter'),
      fonts.load('400 40px Inter'),
    ]);
    return {
      display: got[0].length ? `"Cormorant Garamond", ${fallback.display}` : fallback.display,
      sans: got[2].length ? `Inter, ${fallback.sans}` : fallback.sans,
    };
  } catch {
    return fallback;
  }
}

/** Break `text` into lines no wider than `max` with the current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > max && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Cut a single line to fit `max`, with an ellipsis. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

function tracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: 'left' | 'center' = 'left') {
  const chars = [...text];
  const width = chars.reduce((t, ch) => t + ctx.measureText(ch).width + spacing, -spacing);
  let cx = align === 'center' ? x - width / 2 : x;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

function monogram(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, letter: string, ivory: boolean, display: string) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, ivory ? '#f2ead8' : '#3a373f');
  g.addColorStop(1, ivory ? '#d6c8a9' : '#1b1a1e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ivory ? '#0000003a' : '#ffffff26';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ivory ? '#1b1a1e' : '#f2ead8';
  ctx.font = `italic 500 ${Math.round(r * 1.15)}px ${display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, x, y + r * 0.04);
  ctx.textBaseline = 'alphabetic';
}

/**
 * "Still to play: אמא, Yossi", centred: each name drawn on its own, left to right, so a Hebrew name never swaps places with
 * its neighbours (one string would run through the bidi algorithm as a whole). Names that don't fit become "+ N more".
 */
function stillToPlay(ctx: CanvasRenderingContext2D, names: string[], cx: number, y: number, max: number) {
  const head = 'Still to play: ';
  const w = (t: string) => ctx.measureText(t).width;
  let shown = names.map((n) => fit(ctx, n, max * 0.6));
  const more = (k: number) => (k ? `, + ${k} more` : '');
  const total = (l: string[]) => w(head) + l.reduce((t, n, i) => t + w(n) + (i ? w(', ') : 0), 0) + w(more(names.length - l.length));
  while (shown.length > 1 && total(shown) > max) shown = shown.slice(0, -1);
  let x = cx - total(shown) / 2;
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';
  const put = (t: string) => {
    ctx.fillText(t, x, y);
    x += w(t);
  };
  put(head);
  shown.forEach((n, i) => {
    if (i) put(', ');
    put(n);
  });
  put(more(names.length - shown.length));
}

/** Draw the poster and return it as a PNG, or null when there is no canvas (old browsers, tests). */
export async function drawPoster(reveal: Reveal, tableName: string, sealed = false): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { display, sans } = await fontsReady();
  const myId = reveal.ranking.find((r) => r.you)?.playerId ?? '';
  // Sealed: names only, in neutral order; no ranks, scores, results or moves.
  const ranking = sealed ? playedNames(reveal).map((name) => ({ name, you: false, accuracy: null, won: false, points: 0, resigned: false })) : reveal.ranking;
  const solo = !sealed && reveal.ranking.length <= 1;
  const house = houseOf(reveal.houseId);
  const inner = W - 2 * PAD;

  // Card: warm dark ground, a soft gold glow at the top, a double hairline frame.
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * 0.7);
  glow.addColorStop(0, '#c9a45c2e');
  glow.addColorStop(1, '#c9a45c00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c9a45c80';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = '#c9a45c40';
  ctx.strokeRect(40, 40, W - 80, H - 80);

  // Head: eyebrow, table name, a gold rule.
  // Alone, the short card sits in the middle of the frame.
  let y = solo ? PAD + 300 : PAD + 60;
  ctx.fillStyle = C.gold;
  ctx.font = `600 26px ${sans}`;
  tracked(ctx, `THE TABLE · ${dayLabel(reveal.day).toUpperCase()}`, W / 2, y, 5, 'center');
  y += 110;
  ctx.fillStyle = C.ink;
  ctx.font = `500 104px ${display}`;
  ctx.textAlign = 'center';
  ctx.fillText(fit(ctx, tableName || "Today's dice", inner), W / 2, y);
  y += 46;
  const rule = ctx.createLinearGradient(PAD, 0, W - PAD, 0);
  rule.addColorStop(0, '#c9a45c00');
  rule.addColorStop(0.5, C.gold);
  rule.addColorStop(1, '#c9a45c00');
  ctx.fillStyle = rule;
  ctx.fillRect(PAD, y, inner, 2);
  y += 40;

  // The ranking: up to 7 rows, the viewer's row on a gold-tinted band.
  const rows = ranking.slice(0, 7);
  const rowH = rows.length > 5 ? 82 : 100;
  for (const [i, r] of rows.entries()) {
    const cy = y + rowH / 2;
    if (r.you) {
      ctx.fillStyle = '#c9a45c1f';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(PAD - 16, y + 6, inner + 32, rowH - 12, 18);
      else ctx.rect(PAD - 16, y + 6, inner + 32, rowH - 12);
      ctx.fill();
      ctx.strokeStyle = '#c9a45c66';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (!solo && !sealed) {
      ctx.fillStyle = i === 0 ? C.goldHi : C.gold;
      ctx.font = `italic 500 56px ${display}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(i + 1), PAD + 4, cy + 18);
    }
    monogram(ctx, PAD + 100, cy, 30, (r.name.trim()[0] || '?').toUpperCase(), true, display);
    ctx.fillStyle = C.ink;
    ctx.font = `${r.you ? 600 : 400} 42px ${sans}`;
    ctx.textAlign = 'left';
    ctx.fillText(r.you && !solo ? `\u2068${fit(ctx, r.name, inner - 620)}\u2069 (you)` : fit(ctx, r.name, inner - 520), PAD + 150, cy + 14);
    if (sealed) {
      ctx.textAlign = 'right';
      ctx.fillStyle = C.muted;
      ctx.font = `500 28px ${sans}`;
      ctx.fillText('Played', W - PAD, cy + 11);
      y += rowH;
      continue;
    }
    // The score, with a small "/100" so it reads as accuracy out of 100. Inter: Cormorant's old-style figures make "91" read as "9I".
    ctx.textAlign = 'right';
    ctx.font = `500 26px ${sans}`;
    const unit = r.accuracy === null ? 0 : ctx.measureText('/100').width + 4;
    if (unit) {
      ctx.fillStyle = C.muted;
      ctx.fillText('/100', W - PAD, cy + 24);
    }
    ctx.fillStyle = i === 0 && !solo ? C.goldHi : C.ink;
    ctx.font = `600 60px ${sans}`;
    ctx.fillText(r.accuracy === null ? '–' : String(r.accuracy), W - PAD - unit, cy + 24);
    ctx.fillStyle = r.won ? C.success : C.danger;
    ctx.font = `500 28px ${sans}`;
    ctx.fillText(resultLabel(r.won, r.points, r.resigned), W - PAD - 130 - unit, cy + 11);
    y += rowH;
  }
  if (ranking.length > rows.length) {
    ctx.fillStyle = C.muted;
    ctx.font = `400 28px ${sans}`;
    ctx.textAlign = 'center';
    ctx.fillText(`+ ${ranking.length - rows.length} more`, W / 2, y + 30);
    y += 50;
  }
  y += 30;

  // The headline of the split, in italics like a pull quote.
  const quote = !reveal.headline ? '' : sealed ? splitTeaser(reveal) : splitSentence(reveal.headline, myId, true);
  if (quote) {
    ctx.fillStyle = C.ink;
    ctx.font = `italic 500 50px ${display}`;
    ctx.textAlign = 'center';
    const lines = wrap(ctx, quote, inner - 40).slice(0, 4);
    for (const l of lines) {
      y += 60;
      ctx.fillText(l, W / 2, y);
    }
    y += 40;
  }

  // The House, and how the table did against it; then who is still to play or the invite.
  const wins = reveal.ranking.filter((r) => r.won).length;
  const houseLine = sealed
    ? `${house.name} dealt. Scores open once you play.`
    : solo
    ? `${house.name} dealt. ${reveal.ranking[0] ? `${resultLabel(reveal.ranking[0].won, reveal.ranking[0].points)}.` : ''}`
    : `${house.name} dealt. ${wins} of ${reveal.ranking.length} beat the House.`;
  const bottom = H - PAD - 40;
  // Pinned to the foot of the card; alone, it follows the single row instead of leaving a hole.
  let by = solo ? y + 70 : Math.max(y + 60, bottom - (reveal.waiting.length ? 150 : 90));
  ctx.font = `400 32px ${sans}`;
  const tw = ctx.measureText(houseLine).width;
  const hx = W / 2 - (tw + 64) / 2;
  monogram(ctx, hx + 22, by - 11, 24, house.initial, false, display);
  ctx.font = `400 32px ${sans}`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = 'left';
  ctx.fillText(houseLine, hx + 64, by);
  if (reveal.waiting.length) {
    by += 56;
    stillToPlay(ctx, reveal.waiting, W / 2, by, inner);
  } else if (solo) {
    by += 60;
    ctx.fillStyle = C.goldHi;
    ctx.font = `italic 500 44px ${display}`;
    ctx.textAlign = 'center';
    ctx.fillText('Invite someone to play the same dice', W / 2, by);
  }

  ctx.fillStyle = C.gold;
  ctx.font = `600 22px ${sans}`;
  tracked(ctx, 'SAME DICE FOR EVERYONE, EVERY DAY · SHESH BESH', W / 2, H - PAD + 10, 4, 'center');

  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
}
