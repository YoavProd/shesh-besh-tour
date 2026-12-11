import { useState } from 'preact/hooks';
import type { Summary } from '../cloud/sync';
import type { Cloud } from './useCloud';
import { Glyph, IconAlert, IconClipboard, IconComponent, IconUser } from './icons';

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

/**
 * An in-app confirmation in the card system: a crest, a title, one line of explanation, Cancel and one action.
 * Replaces the browser's confirm(), which looks nothing like the rest of the app. Danger actions get the red fill.
 */
export function Ask({
  icon,
  title,
  body,
  ok,
  danger,
  onOk,
  onCancel,
}: {
  icon: IconComponent;
  title: string;
  body: string;
  ok: string;
  danger?: boolean;
  onOk: () => void;
  onCancel: () => void;
}) {
  return (
    <div class="overlay" onClick={onCancel}>
      <div class={`card ask-card${danger ? ' danger' : ''}`} role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div class="card-icon crest" aria-hidden="true">
          <Glyph icon={icon} size={26} />
        </div>
        <h2>{title}</h2>
        <p>{body}</p>
        <div class="row">
          <button class="secondary" onClick={onCancel}>
            Cancel
          </button>
          <button class={danger ? 'danger-solid' : 'primary'} onClick={onOk}>
            {ok}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Me tab: who you are and where your progress lives. */
export function AccountGroup({ cloud }: { cloud: Cloud }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<'out' | 'del' | null>(null);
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
    setAsk(null);
    setBusy(true);
    setMsg((await cloud.signOut()) ?? '');
    setBusy(false);
  };
  const del = async () => {
    setAsk(null);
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
          <button class="secondary small" disabled={busy} onClick={() => setAsk('out')}>
            Sign out
          </button>
          <button class="ghost small danger-text" disabled={busy} onClick={() => setAsk('del')}>
            Delete account
          </button>
        </div>
      </div>
      {msg && (
        <p class="fine" role="status">
          {msg}
        </p>
      )}
      {ask === 'out' && (
        <Ask
          icon={IconUser}
          title="Sign out?"
          body="Your progress stays in your account, and this device starts over as a guest."
          ok="Sign out"
          onOk={out}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask === 'del' && (
        <Ask
          icon={IconAlert}
          title="Delete your account?"
          body="Delete your account and the progress saved in it? This cannot be undone. Progress on this device stays, as a guest."
          ok="Delete account"
          danger
          onOk={del}
          onCancel={() => setAsk(null)}
        />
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
        <div class="card-icon crest" aria-hidden="true">
          <Glyph icon={IconClipboard} size={26} />
        </div>
        <h2>Which progress?</h2>
        <p>This device and your account both have progress. Pick the one to keep; the other is replaced.</p>
        <Copy title="Your account" s={c.cloud} onPick={() => pick('cloud')} primary />
        <Copy title="This device" s={c.device} onPick={() => pick('device')} />
      </div>
    </div>
  );
}
