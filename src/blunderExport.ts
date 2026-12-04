/**
 * Blunder log export (DI-9): a CSV for spreadsheets or an AI assistant, and a plain list of XGIDs that desktop gnubg,
 * XG or AnkiGammon can load. Built on the device and handed to the system share sheet or saved as a download; nothing
 * goes over the network.
 */
import { newMatch, type Cube } from './engine/game';
import { IdState, matchId, positionId, xgid } from './engine/ids';
import { BOTS, LEVEL_NAMES } from './economy';
import { kindOf, LogEntry, PHASE_LABEL } from './blunderLog';
import { notate, toneOf, type ReviewEntry } from './review';

/** The decision as an XGID/gnubg state: checker plays are money-game, cube centred, you on roll with the dice. */
function idState(e: ReviewEntry): IdState {
  if (e.kind === 'cube') {
    // Answering the bot's double: the bot is on roll with the double on the table.
    const answering = e.action === 'take' || e.action === 'pass';
    return { pos: e.start, onRoll: e.doubler, cube: e.cube as Cube, dice: null, doubled: answering, match: newMatch(0) };
  }
  return { pos: e.start, onRoll: 0, cube: { value: 1, owner: null }, dice: e.dice, doubled: false, match: newMatch(0) };
}

/** The right cube action, from the doubler's equities. */
function bestCube(e: Extract<ReviewEntry, { kind: 'cube' }>): string {
  if (e.action === 'take' || e.action === 'pass') return e.d.dt > 1 ? 'pass' : 'take';
  return Math.min(e.d.dt, 1) > e.d.nd ? 'double' : 'no double';
}

export function csvField(v: string | number): string {
  const s = typeof v === 'number' ? (Math.round(v * 1000) / 1000).toString() : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const COLUMNS = ['date', 'xgid', 'gnubg_id', 'type', 'size', 'equity_loss', 'dice', 'played', 'best', 'phase', 'opponent', 'level', 'seen', 'why'];
const day = (t: number) => new Date(t).toISOString().slice(0, 10);

/** One row per logged mistake, in the order given (the log's own order is worst first). */
export function toCsv(log: LogEntry[]): string {
  const rows = log.map((l) => {
    const e = l.entry;
    const s = idState(e);
    return [
      day(l.game),
      xgid(s),
      `${positionId(s.pos, s.onRoll)}:${matchId(s)}`,
      kindOf(e),
      toneOf(e.loss),
      e.loss,
      e.kind === 'cube' ? '' : `${e.dice[0]}${e.dice[1]}`,
      e.kind === 'cube' ? e.action : notate(e.played),
      e.kind === 'cube' ? bestCube(e) : notate(e.best),
      PHASE_LABEL[l.phase],
      BOTS.find((b) => b.id === l.botId)?.name ?? l.botId,
      LEVEL_NAMES[l.level] ?? '',
      l.seenIn.length,
      e.why.replace(/^Why: /, ''),
    ]
      .map(csvField)
      .join(',');
  });
  return [COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}

/** One XGID per line, with a comment header (gnubg and AnkiGammon skip lines starting with #). */
export function toXgidList(log: LogEntry[]): string {
  const head = [`# Shesh Besh blunder log: ${log.length} positions, worst first`, '# One XGID per line. Paste into GNU Backgammon, XG or AnkiGammon.'];
  return [...head, ...log.map((l) => xgid(idState(l.entry)))].join('\n') + '\n';
}

export const exportFileName = (ext: 'csv' | 'txt', now = new Date()) => `shesh-besh-blunders-${now.toISOString().slice(0, 10)}.${ext}`;

/** On touch devices hand the file to the share sheet (Files, Mail, an AI app); with a mouse, or if sharing fails, save it as a download. */
export async function deliver(text: string, name: string, type: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], name, { type });
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
      // fall through to a download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
