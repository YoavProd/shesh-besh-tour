import { describe, expect, it } from 'vitest';
import { addCoins, exportCode, newProfile, recordGame } from './economy';
import { backupFileName, backupSummary, readBackup, writeBackup } from './backup';

describe('backup file (DI-4)', () => {
  const p = recordGame(addCoins(newProfile(), 500), 'rosa', true, 'gammon', 40);

  it('round-trips the whole profile through the JSON file', () => {
    const text = writeBackup(p, new Date(Date.UTC(2026, 11, 4)));
    const env = JSON.parse(text);
    expect(env.app).toBe('shesh-besh-tour');
    expect(env.kind).toBe('backup');
    expect(env.savedAt).toBe('2026-12-04T00:00:00.000Z');
    const q = readBackup(text)!;
    expect(q.coins).toBe(p.coins);
    expect(q.stats).toEqual(p.stats);
    expect(q.owned).toEqual(p.owned);
  });

  it('also reads a bare profile JSON and an old backup code', () => {
    expect(readBackup(JSON.stringify(p))!.coins).toBe(p.coins);
    expect(readBackup(exportCode(p))!.coins).toBe(p.coins);
    expect(readBackup('  ' + exportCode(p) + '\n')!.coins).toBe(p.coins);
  });

  it('fills settings added since the backup was made', () => {
    const { hidePips: _h, trainLength: _t, ...old } = p;
    const q = readBackup(JSON.stringify({ app: 'shesh-besh-tour', kind: 'backup', version: 1, profile: old }))!;
    expect(q.hidePips).toBe(true);
    expect(q.trainLength).toBe(0);
  });

  it('rejects anything that is not a backup', () => {
    expect(readBackup('')).toBeNull();
    expect(readBackup('hello')).toBeNull();
    expect(readBackup('{"a":1}')).toBeNull();
    expect(readBackup(JSON.stringify({ app: 'shesh-besh-tour', kind: 'backup', profile: { v: 2 } }))).toBeNull();
    expect(readBackup('[1,2,3]')).toBeNull();
  });

  it('summarises a backup for the confirm prompt and names the file by date', () => {
    expect(backupSummary(p)).toBe('1,500 coins, 1 game played, 0 logged mistakes');
    expect(backupFileName(new Date(Date.UTC(2026, 11, 4)))).toBe('shesh-besh-backup-2026-12-04.json');
  });
});
