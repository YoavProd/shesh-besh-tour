import { useEffect, useRef, useState } from 'preact/hooks';

/** Sitting down: from an invite link, or creating a new table. Asks for your name the first time. */
export interface JoinTableProps {
  mode: 'invite' | 'create';
  /** Invite: the table's label from the link. Create: empty, the player names it. */
  tableName: string;
  /** Invite: who sent the link, when it says ('' or undefined otherwise). */
  by?: string;
  /** Your saved name, prefilled ('' the first time). */
  myName: string;
  /** Create mode returns the table name typed; invite mode returns tableName unchanged. */
  onDone: (myName: string, tableName: string) => void;
  /** Create: Cancel (also the backdrop and Escape). Invite: "Not now" only; the invite is kept for later. */
  onCancel: () => void;
}

const MAX = 20;
const valid = (s: string) => s.trim().length >= 1 && s.trim().length <= MAX;

export function JoinTable({ mode, tableName, by, myName, onDone, onCancel }: JoinTableProps) {
  const [me, setMe] = useState(myName.slice(0, MAX));
  const [table, setTable] = useState(mode === 'create' ? tableName.slice(0, MAX) : tableName);
  const first = useRef<HTMLInputElement>(null);
  const ok = valid(me) && (mode === 'invite' || valid(table));

  useEffect(() => {
    first.current?.focus();
    if (mode === 'invite') return; // a stray Escape mustn't throw an invite away
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const submit = (e: Event) => {
    e.preventDefault();
    if (ok) onDone(me.trim(), mode === 'create' ? table.trim() : tableName);
  };
  const inviter = by?.trim();
  const title = mode === 'invite' ? (inviter ? `${inviter} saved you a seat at ${tableName}` : `You're invited to ${tableName}`) : 'Name your table';

  return (
    <div class="overlay" onClick={mode === 'create' ? onCancel : undefined}>
      <form class="card tb-join" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div class="tb-join-seal" aria-hidden="true">
          <span>{mode === 'invite' ? tableName.trim().charAt(0).toUpperCase() || 'T' : 'T'}</span>
        </div>
        {mode === 'invite' ? (
          <>
            <p class="tb-eyebrow">An invitation</p>
            <h2>
              {inviter ? (
                <>
                  <bdi>{inviter}</bdi> saved you a seat at{' '}
                </>
              ) : (
                "You're invited to "
              )}
              <em>
                <bdi>{tableName}</bdi>
              </em>
            </h2>
            <p class="tb-join-sub">Shesh besh, one game a day, the same dice for everyone. About 10 minutes. Then see who played them better.</p>
          </>
        ) : (
          <>
            <p class="tb-eyebrow">A new table</p>
            <h2>Name your table</h2>
            <p class="tb-join-sub">Your family, your café, your group chat. Everyone with the link plays the same dice each day.</p>
          </>
        )}
        {mode === 'create' && (
          <label class="tb-field">
            <span>Table name</span>
            <input
              ref={first}
              class="signin-input"
              value={table}
              maxLength={MAX}
              placeholder="The Cohen family"
              dir="auto"
              autoComplete="off"
              enterKeyHint="next"
              onInput={(e) => setTable((e.target as HTMLInputElement).value)}
            />
          </label>
        )}
        <label class="tb-field">
          <span>{mode === 'invite' ? 'Your name at the table' : 'Your name'}</span>
          <input
            ref={mode === 'invite' ? first : undefined}
            class="signin-input"
            value={me}
            maxLength={MAX}
            placeholder="Abba, Dana, Yossi…"
            dir="auto"
            autoComplete="nickname"
            enterKeyHint="go"
            onInput={(e) => setMe((e.target as HTMLInputElement).value)}
          />
        </label>
        <div class="row">
          <button type="button" class="secondary" onClick={onCancel}>
            {mode === 'invite' ? 'Not now' : 'Cancel'}
          </button>
          <button type="submit" class="primary" disabled={!ok}>
            {mode === 'invite' ? 'Sit down' : 'Create table'}
          </button>
        </div>
      </form>
    </div>
  );
}
