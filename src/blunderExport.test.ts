import { describe, expect, it } from 'vitest';
import { initialPosition } from './engine/board';
import { parseIds } from './engine/ids';
import type { LogEntry } from './blunderLog';
import type { CubeEntry, MoveEntry } from './review';
import { csvField, exportFileName, toCsv, toXgidList } from './blunderExport';

const at = Date.UTC(2026, 11, 4, 9, 30);
const move: MoveEntry = {
  start: initialPosition(),
  dice: [3, 1],
  played: [
    { from: 13, to: 10, die: 3, hit: false },
    { from: 6, to: 5, die: 1, hit: false },
  ],
  best: [
    { from: 8, to: 5, die: 3, hit: false },
    { from: 6, to: 5, die: 1, hit: false },
  ],
  loss: 0.123,
  playedText: '',
  bestText: '',
  why: 'Makes the 5 point, "golden point"',
  bestWin: 0.52,
};
const cube = (action: CubeEntry['action'], doubler: 0 | 1, dt: number, nd: number): CubeEntry => ({
  kind: 'cube',
  start: initialPosition(),
  cube: { value: 2, owner: doubler === 0 ? 0 : 1 },
  doubler,
  action,
  d: { nd, dt, dp: 1, proper: 'double, take', win: 0.7, takeLimit: 0.78, plies: 2 },
  loss: 0.2,
  label: 'Wrong pass',
  why: '',
});
const entry = (e: LogEntry['entry'], extra: Partial<LogEntry> = {}): LogEntry => ({ id: `${at}:0`, game: at, seenIn: [at], botId: 'benny', level: 1, phase: 'opening', entry: e, ...extra });

describe('blunder log export', () => {
  it('csvField quotes commas, quotes and newlines', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('two\nlines')).toBe('"two\nlines"');
    expect(csvField(0.1234)).toBe('0.123');
  });

  it('CSV: header plus one row per mistake, checker play', () => {
    const csv = toCsv([entry(move, { seenIn: [at, at + 1] })]);
    const [head, row, ...rest] = csv.trim().split('\r\n');
    expect(rest).toEqual([]);
    const cols = head.split(',');
    expect(cols).toEqual(['date', 'xgid', 'gnubg_id', 'type', 'size', 'equity_loss', 'dice', 'played', 'best', 'phase', 'opponent', 'level', 'seen', 'why']);
    const cells = row.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, ''));
    const get = (k: string) => cells[cols.indexOf(k)];
    expect(get('date')).toBe('2026-12-04');
    expect(get('type')).toBe('checker');
    expect(get('size')).toBe('error');
    expect(get('equity_loss')).toBe('0.123');
    expect(get('dice')).toBe('31');
    expect(get('played')).toBe('13/10 6/5');
    expect(get('best')).toBe('8/5 6/5');
    expect(get('phase')).toBe('Opening');
    expect(get('opponent')).toBe('Benny');
    expect(get('level')).toBe('Rookie');
    expect(get('seen')).toBe('2');
    expect(get('why')).toBe('"Makes the 5 point, ""golden point"""');
    // the XGID round-trips to the same position, you on roll with 3-1
    const s = parseIds(get('xgid'))!;
    expect(s.pos).toEqual(move.start);
    expect(s.onRoll).toBe(0);
    expect(s.dice).toEqual([3, 1]);
    const g = parseIds(get('gnubg_id'))!;
    expect(g.pos).toEqual(move.start);
  });

  it('CSV: cube decisions show the action taken and the right one', () => {
    const takePass = toCsv([entry(cube('pass', 1, 0.8, 0.9))]).trim().split('\r\n')[1];
    expect(takePass).toContain(',cube,');
    expect(takePass).toContain(',pass,take,'); // dt < 1: taking was right
    const s = parseIds(takePass.split(',')[1])!;
    expect(s.doubled).toBe(true); // the bot's double is on the table
    expect(s.onRoll).toBe(1);
    const missed = toCsv([entry(cube('no double', 0, 0.6, 0.4))]).trim().split('\r\n')[1];
    expect(missed).toContain(',no double,double,');
    expect(parseIds(missed.split(',')[1])!.doubled).toBe(false);
  });

  it('XGID list: one per line, worst first as given, with a comment header', () => {
    const txt = toXgidList([entry(move), entry(cube('take', 1, 1.2, 0.9))]);
    const lines = txt.trim().split('\n');
    expect(lines[0].startsWith('#')).toBe(true);
    const ids = lines.filter((l) => !l.startsWith('#'));
    expect(ids).toHaveLength(2);
    expect(ids.every((l) => l.startsWith('XGID='))).toBe(true);
  });

  it('empty log: header only', () => {
    expect(toCsv([]).trim().split('\r\n')).toHaveLength(1);
  });

  it('file names carry the date', () => {
    expect(exportFileName('csv', new Date(at))).toBe('shesh-besh-blunders-2026-12-04.csv');
  });
});
