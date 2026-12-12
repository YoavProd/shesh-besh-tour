import { useEffect, useRef, useState } from 'preact/hooks';
import { googleAvailable } from '../cloud/config';

const lib = () => import('../cloud/account');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_AFTER = 30;

/**
 * Sign in with Google (web) or a 6-digit code sent by email (everywhere, including the iOS app).
 * "Continue as guest" keeps everything on the device, exactly as before accounts existed.
 * Success needs no callback: the session change reaches the app through useCloud's watcher.
 */
export function SignIn({ first, onGuest }: { first: boolean; onGuest: () => void }) {
  const [step, setStep] = useState<'start' | 'code'>('start');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  useEffect(() => {
    if (step === 'code') codeRef.current?.focus();
  }, [step]);

  // Escape closes the dialog; from the code step it only steps back, so a stray key never throws away a code that is on its way.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      if (step === 'code') {
        setStep('start');
        setErr('');
      } else onGuest();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onGuest, step, busy]);

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setErr('');
    const e = await fn().catch(() => "Can't reach the server. Check your connection.");
    setBusy(false);
    if (e) setErr(e);
    return !e;
  };

  const send = async (ev?: Event) => {
    ev?.preventDefault();
    const e = email.trim();
    if (!e) return setErr('Type your email address first.');
    if (!EMAIL.test(e)) return setErr("That doesn't look like an email address.");
    if (await run(() => lib().then((m) => m.sendCode(e)))) {
      setStep('code');
      setCode('');
      setWait(RESEND_AFTER);
    }
  };

  const verify = async (value = code, ev?: Event) => {
    ev?.preventDefault();
    if (value.length < 6) return setErr('Enter the 6-digit code from the email.');
    if (!/^\d{6,10}$/.test(value)) return setErr('Enter the code from the email (digits only).');
    await run(() => lib().then((m) => m.verifyCode(email.trim(), value)));
  };

  return (
    <div class="signin" role="dialog" aria-modal="true" aria-labelledby="signin-title">
      <div class="signin-body">
        <div class="signin-intro">
          <div class="signin-mark" aria-hidden="true">
            <i class="ivory" />
            <i class="ebony" />
            <i class="gold" />
          </div>
          <p class="signin-brand">
            Shesh Besh <span>Tour</span>
          </p>
          <h2 id="signin-title">{first ? 'Welcome' : 'Keep your progress'}</h2>
          <p class="signin-lead">{first ? 'Play right away, or sign in to save your coins, unlocks and stats to an account and use them on any device.' : 'Sign in to save your coins, unlocks, stats and mistakes to an account and use them on any device.'}</p>
        </div>

        {step === 'start' ? (
          <>
            {googleAvailable() && (
              <>
                <button class="google" disabled={busy} onClick={() => run(() => lib().then((m) => m.signInWithGoogle()))}>
                  <GoogleG />
                  Continue with Google
                </button>
                <div class="signin-or">
                  <span>or</span>
                </div>
              </>
            )}
            <form onSubmit={send}>
              <label class="signin-label" for="signin-email">
                Email
              </label>
              <input
                id="signin-email"
                class="signin-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellcheck={false}
                placeholder="you@example.com"
                value={email}
                onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
              />
              <button class="primary signin-go" type="submit" disabled={busy} aria-busy={busy}>
                {busy && <span class="signin-spin" aria-hidden="true" />}
                {busy ? 'Sending…' : 'Email me a code'}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={(e) => verify(code, e)}>
            <label class="signin-label" for="signin-code">
              Enter the code we sent to <b>{email.trim()}</b>
            </label>
            <input
              id="signin-code"
              ref={codeRef}
              class="signin-input signin-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={10}
              placeholder="••••••••"
              value={code}
              onInput={(e) => {
                setCode((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10));
              }}
            />
            <button class="primary signin-go" type="submit" disabled={busy} aria-busy={busy}>
              {busy && <span class="signin-spin" aria-hidden="true" />}
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <p class="signin-links">
              <button type="button" class="linkish" disabled={busy || wait > 0} onClick={() => send()}>
                {wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                class="linkish"
                onClick={() => {
                  setStep('start');
                  setErr('');
                }}
              >
                Use a different email
              </button>
            </p>
          </form>
        )}

        <p class="signin-fine">Signing in also shares which modes you play and whether you win, linked to your account. Turn it off any time in Me › Privacy.</p>

        <p class="signin-err" role="alert" key={err}>
          {err}
        </p>

        <div class="signin-guest">
          <button class="secondary signin-guest-btn" onClick={onGuest}>
            {first ? 'Play as guest' : 'Not now'}
          </button>
          <small>{first ? 'No account needed. Your progress stays on this device, and you can sign in later from Me.' : 'Your progress stays on this device.'}</small>
        </div>
      </div>
    </div>
  );
}

/** Google's "G" mark, as their sign-in branding asks. */
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
