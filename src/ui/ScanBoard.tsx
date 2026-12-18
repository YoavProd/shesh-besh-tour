import { useEffect, useRef, useState } from 'preact/hooks';
import { Player, Position } from '../engine/board';
import { Level } from '../bots';
import { LEVEL_NAMES } from '../economy';
import { readBoard, shrinkPhoto } from '../scan/api';
import { BoardRead, Colour, Corner, borneOff, counts, nudge, problems, slotPip, startingRead, toPosition } from '../scan/read';
import { IconCamera, IconChevronLeft } from './icons';

type Pick = { kind: 'slot'; row: 'top' | 'bottom'; col: number } | { kind: 'bar' };
const CORNERS: [Corner, string][] = [
  ['tl', 'Top left'],
  ['tr', 'Top right'],
  ['bl', 'Bottom left'],
  ['br', 'Bottom right'],
];
const LEVELS: Level[] = [1, 2, 3, 4];

/**
 * Play from a photo of a real board. Take or choose a photo, it is read by a vision model on the server, and you check the read on a
 * board you can correct (tap a point, add or remove checkers), say which side is yours and who rolls next, pick a bot
 * level and play on from there. Setting the board up by hand is always there if the photo can't be read.
 */
export function ScanBoard({
  signedIn,
  onSignIn,
  onExit,
  onPlay,
  onPaste,
}: {
  signedIn: boolean;
  onSignIn: () => void;
  onExit: () => void;
  onPlay: (pos: Position, onRoll: Player, level: Level) => void;
  /** Start from a pasted XGID or gnubg ID; returns an error message, or null when the game started. */
  onPaste: (text: string) => string | null;
}) {
  const [step, setStep] = useState<'pick' | 'reading' | 'review'>('pick');
  const [err, setErr] = useState('');
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [secs, setSecs] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const [photo, setPhoto] = useState('');
  const [read, setRead] = useState<BoardRead>(startingRead);
  const [sel, setSel] = useState<Pick | null>(null);
  const [mine, setMine] = useState<Colour>('light');
  const [corner, setCorner] = useState<Corner>('br');
  const [onRoll, setOnRoll] = useState<Player>(0);
  const [level, setLevel] = useState<Level>(2);
  const urlRef = useRef('');
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      abort.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );
  // How long the read has been going, so the wait can say what is happening and own up when it runs long.
  useEffect(() => {
    if (step !== 'reading') return;
    const t0 = Date.now();
    setSecs(0);
    const id = setInterval(() => setSecs(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [step]);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setErr('');
    setNeedsSignIn(false);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(file);
    setPhoto(urlRef.current);
    setStep('reading');
    const ctl = new AbortController();
    abort.current = ctl;
    let res;
    try {
      res = await readBoard(await shrinkPhoto(file), ctl.signal);
    } catch {
      res = { ok: false as const, error: "Couldn't open that photo." };
    }
    if (ctl.signal.aborted) return; // cancelled: the screen has already gone back to the picker
    abort.current = null;
    if (res.ok) {
      setRead(res.read);
      setSel(null);
      setStep('review');
    } else {
      setErr(res.error);
      setNeedsSignIn(!!res.needsSignIn);
      setStep('pick');
    }
  };
  const cancel = () => {
    abort.current?.abort();
    abort.current = null;
    setStep('pick');
  };
  const byHand = () => {
    setRead(startingRead());
    setPhoto('');
    setSel(null);
    setErr('');
    setStep('review');
  };

  const setSlot = (row: 'top' | 'bottom', col: number, v: number) => setRead((r) => ({ ...r, [row]: r[row].map((x, i) => (i === col ? v : x)) }));
  const add = (colour: Colour, delta: 1 | -1) => {
    if (!sel) return;
    if (sel.kind === 'slot') setSlot(sel.row, sel.col, nudge(read[sel.row][sel.col], colour, delta));
    else setRead((r) => ({ ...r, bar: { ...r.bar, [colour]: Math.max(0, Math.min(15, r.bar[colour] + delta)) } }));
  };

  const bad = problems(read);
  const c = counts(read);
  const off = borneOff(read);
  const canPlay = bad.length === 0;

  const header = (back: () => void, label: string) => (
    <header class="topbar">
      <button class="icon" aria-label={label} onClick={back}>
        <IconChevronLeft size={22} />
      </button>
      <div class="ctx">Scan a board</div>
    </header>
  );

  if (step !== 'review') {
    return (
      <div class="blog scan">
        {header(onExit, 'Back to the lobby')}
        <input ref={cam} hidden type="file" accept="image/*" capture="environment" onChange={(e) => take((e.target as HTMLInputElement).files?.[0])} />
        <input ref={lib} hidden type="file" accept="image/*" onChange={(e) => take((e.target as HTMLInputElement).files?.[0])} />
        <div class="scan-pick">
          <span class="scan-crest" aria-hidden="true">
            <IconCamera size={28} />
          </span>
          <h2>Play on from a real board</h2>
          <p>Photograph a backgammon game in progress. The app reads where the checkers are, you check it, and you play on from there against a bot.</p>
          {step === 'reading' ? (
            <div class="scan-reading">
              <div class="scan-frame">
                {photo && <img src={photo} alt="Your photo of the board" />}
                <span class="scan-sweep" aria-hidden="true" />
                <i class="scan-corner tl" aria-hidden="true" />
                <i class="scan-corner tr" aria-hidden="true" />
                <i class="scan-corner bl" aria-hidden="true" />
                <i class="scan-corner br" aria-hidden="true" />
              </div>
              <div class="scan-stacks" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5, 6].map((c) => (
                  <span key={c} style={{ '--c': c }}>
                    <i />
                    <i />
                    <i />
                  </span>
                ))}
              </div>
              <span class="scan-track" aria-hidden="true" />
              <b role="status" aria-live="polite">
                {secs < 2 ? 'Sending your photo…' : secs < 6 ? 'Finding the checkers…' : secs < 12 ? 'Counting each stack…' : secs < 25 ? 'Still on it. Tall stacks take a little longer.' : 'Taking longer than usual…'}
              </b>
              <small>{secs < 25 ? 'This takes a few seconds.' : 'You can wait, or cancel and try again.'}</small>
              <button class="scan-link" onClick={cancel}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              {err && (
                <p class="scan-err" role="alert">
                  {err}
                </p>
              )}
              {!signedIn && !import.meta.env.DEV ? (
                <button class="primary scan-go" onClick={onSignIn}>
                  Sign in to scan
                </button>
              ) : (
                <>
                  <button class="primary scan-go" onClick={() => cam.current?.click()}>
                    <IconCamera size={20} /> Take a photo
                  </button>
                  <button class="secondary scan-go" onClick={() => lib.current?.click()}>
                    Choose a photo
                  </button>
                </>
              )}
              {needsSignIn && signedIn && (
                <button class="secondary scan-go" onClick={onSignIn}>
                  Sign in again
                </button>
              )}
              <button class="scan-link" onClick={byHand}>
                Set the board up by hand
              </button>
              <button
                class="scan-link"
                onClick={() => {
                  const text = prompt('Paste an XGID, or a gnubg Position ID:Match ID');
                  if (text) setErr(onPaste(text) ?? '');
                }}
              >
                Paste a position (XGID or gnubg ID)
              </button>
              <small class="scan-tip">Shoot from above, with the whole board in the frame and the checkers in focus. Scans are read by an AI service; the photo isn't kept.</small>
            </>
          )}
        </div>
      </div>
    );
  }

  const cell = (row: 'top' | 'bottom', col: number) => {
    const v = read[row][col];
    const pip = slotPip(corner, row, col);
    const on = sel?.kind === 'slot' && sel.row === row && sel.col === col;
    const who = v > 0 ? 'light' : v < 0 ? 'dark' : 'empty';
    return (
      <button
        key={col}
        class={`scan-cell ${who}${on ? ' on' : ''}${pip <= 6 ? ' home' : ''}`}
        aria-pressed={on}
        aria-label={`Your point ${pip}: ${v === 0 ? 'empty' : `${Math.abs(v)} ${who}`}`}
        onClick={() => setSel({ kind: 'slot', row, col })}
      >
        <i aria-hidden="true">{pip}</i>
        <b>{v === 0 ? '' : Math.abs(v)}</b>
      </button>
    );
  };
  const selLabel = !sel ? '' : sel.kind === 'bar' ? 'The bar' : `Point ${slotPip(corner, sel.row, sel.col)}`;
  const selVal = !sel ? 0 : sel.kind === 'bar' ? 0 : read[sel.row][sel.col];

  return (
    <div class="blog scan">
      {header(() => setStep('pick'), 'Back to the photo')}
      <div class="scan-body">
        {read.confidence !== 'high' && !!photo && (
          <p class="scan-warn" role="status">
            {read.confidence === 'low' ? 'Not sure about this read.' : 'A count or two may be off.'} {read.note ?? ''} Check each stack against your board.
          </p>
        )}
        {photo && <img class="scan-photo" src={photo} alt="Your photo of the board" />}
        <div class="scan-board" role="group" aria-label="The board as photographed. Tap a point to change it.">
          <div class="scan-row">{Array.from({ length: 12 }, (_, i) => cell('top', i))}</div>
          <div class="scan-bar">
            <button class={`scan-barbtn${sel?.kind === 'bar' ? ' on' : ''}`} aria-pressed={sel?.kind === 'bar'} onClick={() => setSel({ kind: 'bar' })}>
              On the bar: <span class="dot light" aria-hidden="true" /> {read.bar.light} <span class="dot dark" aria-hidden="true" /> {read.bar.dark}
            </button>
          </div>
          <div class="scan-row">{Array.from({ length: 12 }, (_, i) => cell('bottom', i))}</div>
        </div>

        <div class="scan-edit" aria-live="polite">
          {sel ? (
            <>
              <b>{selLabel}</b>
              <div class="scan-steps">
                {(['light', 'dark'] as Colour[]).map((k) => (
                  <div class={`scan-step ${k}`} key={k}>
                    <button aria-label={`Remove a ${k} checker`} onClick={() => add(k, -1)}>
                      −
                    </button>
                    <span>
                      <span class={`dot ${k}`} aria-hidden="true" /> {sel.kind === 'bar' ? read.bar[k] : k === 'light' ? Math.max(0, selVal) : Math.max(0, -selVal)}
                    </span>
                    <button aria-label={`Add a ${k} checker`} onClick={() => add(k, 1)}>
                      +
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <small>Tap a point to add or remove checkers.</small>
          )}
        </div>

        <p class={`scan-count${canPlay ? '' : ' bad'}`} role="status">
          Light {c.light} on the board{off.light ? `, ${off.light} borne off` : ''} · Dark {c.dark}
          {off.dark ? `, ${off.dark} borne off` : ''}
          {bad.map((b) => (
            <span key={b} class="scan-problem">
              {b}
            </span>
          ))}
        </p>

        <fieldset class="scan-set">
          <legend>You play</legend>
          {(['light', 'dark'] as Colour[]).map((k) => (
            <button key={k} class={`fchip${mine === k ? ' on' : ''}`} aria-pressed={mine === k} onClick={() => setMine(k)}>
              <span class={`dot ${k}`} aria-hidden="true" /> {k === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </fieldset>
        <fieldset class="scan-set scan-corners">
          <legend>Your home board (points 1 to 6, tinted) is</legend>
          {CORNERS.map(([k, label]) => (
            <button key={k} class={`fchip${corner === k ? ' on' : ''}`} aria-pressed={corner === k} onClick={() => setCorner(k)}>
              {label}
            </button>
          ))}
        </fieldset>
        <fieldset class="scan-set">
          <legend>Next to roll</legend>
          <button class={`fchip${onRoll === 0 ? ' on' : ''}`} aria-pressed={onRoll === 0} onClick={() => setOnRoll(0)}>
            You
          </button>
          <button class={`fchip${onRoll === 1 ? ' on' : ''}`} aria-pressed={onRoll === 1} onClick={() => setOnRoll(1)}>
            Opponent
          </button>
        </fieldset>
        <fieldset class="scan-set">
          <legend>Play against</legend>
          {LEVELS.map((l) => (
            <button key={l} class={`fchip${level === l ? ' on' : ''}`} aria-pressed={level === l} onClick={() => setLevel(l)}>
              {LEVEL_NAMES[l]}
            </button>
          ))}
        </fieldset>
        <button class="primary scan-play" disabled={!canPlay} onClick={() => onPlay(toPosition(read, mine, corner), onRoll, level)}>
          Play on from here
        </button>
      </div>
    </div>
  );
}
