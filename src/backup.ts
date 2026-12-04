/**
 * Backup file (DI-4): the whole profile (coins, unlocks, stats, blunder log, drill schedule, lessons, settings and any
 * game in progress) as one JSON file the player keeps wherever they like. Restoring also accepts the older backup code.
 */
import { fromSave, importCode, Profile } from './economy';

const APP = 'shesh-besh-tour';

export function writeBackup(p: Profile, now = new Date()): string {
  return JSON.stringify({ app: APP, kind: 'backup', version: 1, savedAt: now.toISOString(), profile: p }, null, 1);
}

/** A backup file, a bare profile JSON, or a backup code; null if the text is none of those. */
export function readBackup(text: string): Profile | null {
  const t = text.trim();
  if (!t) return null;
  if (t.startsWith('{')) {
    try {
      const data = JSON.parse(t);
      return fromSave(data?.app === APP && data?.kind === 'backup' ? data.profile : data);
    } catch {
      return null;
    }
  }
  return importCode(t);
}

const n = (x: number, one: string, many = `${one}s`) => `${x.toLocaleString('en-US')} ${x === 1 ? one : many}`;

/** One line for the "replace your progress?" prompt. */
export const backupSummary = (p: Profile) => `${n(p.coins, 'coin')}, ${n(p.stats.games, 'game')} played, ${n(p.blunders.length, 'logged mistake')}`;

export const backupFileName = (now = new Date()) => `shesh-besh-backup-${now.toISOString().slice(0, 10)}.json`;

/** On touch devices hand the file to the share sheet (Files, iCloud Drive, Mail); with a mouse, or if sharing fails, download it. */
export async function saveFile(text: string, name: string, type = 'application/json'): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([text], name, { type });
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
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
