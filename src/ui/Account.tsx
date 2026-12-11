import { useState } from 'preact/hooks';
import type { Summary } from '../cloud/sync';
import type { Cloud } from './useCloud';

const fmt = (n: number) => n.toLocaleString('en-US');
const plural = (n: number, one: string) => `${fmt(n)} ${one}${n === 1 ? '' : 's'}`;

function ago(at: number | null): string {
  if (!at) return '';
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function statusLine(c: Cloud): string {
  const s = c.status;
  if (s.state === 'syncing') return 'Saving to your account…';
  if (s.state === 'offline') return 'Offline. Changes are kept here and saved when you reconnect.';
  if (s.state === 'conflict') return 'Choose which progress to keep.';
  if (s.state === 'synced') return `Progress saved to your account ${ago(s.at)}.`;
  return '';
}

/** Me tab: who you are and where your progress lives. */
export function AccountGroup({ cloud }: { cloud: Cloud }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  if (!cloud.enabled) return null;
  const a = cloud.account;

  if (a === undefined) return null; // still finding out

  if (!a)
    return (
      <>
        <h3>Account</h3>
        <div class="set-group acct">
          <div class="acct-row">
            <span class="acct-disc" aria-hidden="true" />
            <span class="set-text">
              <strong>Playing as a guest</strong>
              <small>Your progress is saved on this device only. Sign in to keep it with you.</small>
            </span>
            <button class="primary small" onClick={cloud.openSignIn}>
              Sign in
            </button>
          </div>
        </div>
      </>
    );

  const out = async () => {
    if (!confirm('Sign out? Your progress stays in your account, and this device starts over as a guest.')) return;
    setBusy(true);
    setMsg((await cloud.signOut()) ?? '');
    setBusy(false);
  };
  const del = async () => {
    if (!confirm('Delete your account and the progress saved in it? This cannot be undone. Progress on this device stays, as a guest.')) return;
    setBusy(true);
    const e = await cloud.deleteAccount();
    setBusy(false);
    setMsg(e ?? 'Your account was deleted.');
  };

  return (
    <>
      <h3>Account</h3>
      <div class="set-group acct">
        <div class="acct-row">
          <span class="acct-disc on" aria-hidden="true">
            {(a.email ?? '?').charAt(0).toUpperCase()}
          </span>
          <span class="set-text">
            <strong>{a.email ?? 'Signed in'}</strong>
            <small>
              {a.via === 'google' ? 'Google · ' : ''}
              {statusLine(cloud)}
            </small>
          </span>
          {cloud.status.state === 'offline' && (
            <button class="secondary small" onClick={() => void cloud.syncNow()}>
              Retry
            </button>
          )}
        </div>
        <div class="acct-actions">
          <button class="secondary small" disabled={busy} onClick={out}>
            Sign out
          </button>
          <button class="ghost small danger-text" disabled={busy} onClick={del}>
            Delete account
          </button>
        </div>
      </div>
      {msg && (
        <p class="fine" role="status">
          {msg}
        </p>
      )}
    </>
  );
}

function Copy({ title, s, onPick, primary }: { title: string; s: Summary; onPick: () => void; primary?: boolean }) {
  return (
    <button class={`sync-copy${primary ? ' on' : ''}`} onClick={onPick}>
      <strong>{title}</strong>
      <span>
        {fmt(s.coins)} coins · {plural(s.games, 'game')} · {plural(s.mistakes, 'logged mistake')}
      </span>
      <small>
        {s.inGame ? 'Has a game in progress. ' : ''}
        {s.at ? `Saved ${ago(s.at)}` : 'Never saved to the account'}
      </small>
    </button>
  );
}

/** Both this device and the account have progress: the player picks one. Nothing is merged. */
export function SyncChoice({ cloud }: { cloud: Cloud }) {
  const c = cloud.status.conflict;
  const [busy, setBusy] = useState(false);
  if (!c) return null;
  const pick = async (keep: 'device' | 'cloud') => {
    setBusy(true);
    await cloud.resolve(keep);
    setBusy(false);
  };
  return (
    <div class="overlay">
      <div class="card sync-choice" aria-busy={busy}>
        <h2>Which progress?</h2>
        <p>This device and your account both have progress. Pick the one to keep; the other is replaced.</p>
        <Copy title="Your account" s={c.cloud} onPick={() => pick('cloud')} primary />
        <Copy title="This device" s={c.device} onPick={() => pick('device')} />
      </div>
    </div>
  );
}
