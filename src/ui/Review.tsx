import { useEffect, useRef, useState } from 'preact/hooks';
import { applyStep, Move, Position } from '../engine/board';
import { diceToUse } from '../engine/moves';
import { botById } from '../economy';
import { explain, type Explanation } from '../explain';
import { LastReview, type Alt, accuracy, chancesCost, brief, countTones, errorRates, notate, pointsOf, prBand, PR_LEGEND, ReviewEntry, TONE_LABEL, TONES, toneOf } from '../review';
import { Board, Flight, lift, topSpot } from './Board';
import { CubeReview } from './CubeReview';
import { PipLine } from './PipLine';
import { ToneMark, WhyDetails } from './WhyCard';
import { IconChevronLeft, IconChevronRight, IconPlay, IconShare } from './icons';
import { shareReview } from '../cloud/share';

const noop = () => {};

/** Good (best + good) against bad (doubtful, error, blunder) moves: a thin bar and two counts, for the end-of-game card. */
export function ReviewTally({ entries }: { entries: ReviewEntry[] }) {
  const c = countTones(entries);
  const good = c.best + c.good;
  const bad = c.doubtful + c.error + c.blunder;
  if (good + bad === 0) return null;
  return (
    <div class="tally" role="img" aria-label={`${good} good ${good === 1 ? 'move' : 'moves'}, ${bad} ${bad === 1 ? 'mistake' : 'mistakes'}`}>
      <div class="tally-bar" aria-hidden="true">
        <i class="g" style={{ flexGrow: good }} />
        <i class="b" style={{ flexGrow: bad }} />
      </div>
      <div class="tally-nums" aria-hidden="true">
        <span class="g">
          <ToneMark tone="good" /> {good} good
        </span>
        <span class="b">
          <ToneMark tone={c.blunder ? 'blunder' : c.error ? 'error' : 'doubtful'} /> {bad} {bad === 1 ? 'mistake' : 'mistakes'}
        </span>
      </div>
    </div>
  );
}

const pctOf = (x: number) => Math.round(x * 100);

/** The play tapped in the list, shown in the top panel in place of your move: its odds, its cost and why #1 ranks higher. */
function SelectedPlay({ k, a, best, played, text, why, onBack }: { k: number; a: Alt; best: Alt; played: boolean; text: string; why: Explanation | null; onBack: () => void }) {
  const isBest = k === 0;
  return (
    <div class="sel-play">
      <p class={`verdict ${isBest ? 'best' : played ? 'played' : 'alt'}`}>
        <b>#{k + 1}</b> <span class="mv">{text}</span>
        {isBest && <em class="tag best">Best</em>}
        {played && <em class="tag you">You</em>}
        <button type="button" class="sel-back" onClick={onBack} aria-label="Back to your move">
          Your move
        </button>
        <small>
          {isBest ? 'The engine\'s top play' : `Costs ${chancesCost(best.equity - a.equity).replace('−', '')} winning chances against #1`}
          {' · '}
          <span class="sel-odds">
            Win {pctOf(a.probs[0])}% · gammon {pctOf(a.probs[1])}% · opp. {pctOf(1 - a.probs[0])}% / {pctOf(a.probs[3])}%
          </span>
        </small>
      </p>
      {why && <p class="why-line">{isBest ? 'Why it is best: ' : 'Why #1 ranks higher: '}{why.headline}</p>}
      {why && (
        <details class="why-more">
          <summary>{why.theme}: the numbers</summary>
          <WhyDetails more={why.details} />
        </details>
      )}
    </div>
  );
}

/** Score ring, PR and tone counts; used on the review screen and the end-of-game card. */
export function ReviewSummary({ entries, compact = false, onOpen }: { entries: ReviewEntry[]; compact?: boolean; onOpen?: () => void }) {
  const acc = accuracy(entries);
  if (acc === null) return null;
  const { pr, checker, cube } = errorRates(entries);
  const c = countTones(entries);
  const f = (x: number | null) => (x === null ? '–' : x.toFixed(1));
  if (compact && onOpen)
    return (
      <button type="button" class="summary compact sum-cta" onClick={onOpen} aria-label={`Game stats: score ${acc}${pr !== null ? `, PR ${f(pr)}` : ''}. Open the full stats`}>
        <span class="score-ring" aria-hidden="true">
          <strong>{acc}</strong>
        </span>
        <span class="sum-line" aria-hidden="true">
          {pr !== null && (
            <b>
              PR {f(pr)} <span class="band">{prBand(pr)}</span>
            </b>
          )}
        </span>
        <span class="sum-go" aria-hidden="true">
          Stats
          <IconChevronRight size={16} />
        </span>
      </button>
    );
  if (compact)
    return (
      <div class="summary compact">
        <div class="score-ring">
          <strong>{acc}</strong>
        </div>
        <div class="sum-line">
          {pr !== null && (
            <b>
              PR {f(pr)} <span class="band">{prBand(pr)}</span>
            </b>
          )}
          <span class="sum-sub">
            <span class="sum-pair">Checker plays {f(checker)}</span>
            {cube !== null && <> · <span class="sum-pair">Cube decisions {f(cube)}</span></>}
          </span>
        </div>
        <div class="chips">
          {TONES.filter((t) => c[t]).map((t) => (
            <span class={`chip ${t}`}>
              <ToneMark tone={t} /> {c[t]}
            </span>
          ))}
        </div>
        <details class="pr-pop">
          <summary aria-label="What is PR?">?</summary>
          <div>{PR_LEGEND}</div>
        </details>
      </div>
    );
  return (
    <div class="summary">
      <div class="score-ring">
        <strong>{acc}</strong>
        <small>/ 100</small>
      </div>
      <div class="sum-body">
        {pr !== null && (
          <div class="pr-line">
            PR {f(pr)} <span class="band">{prBand(pr)}</span>
          </div>
        )}
        <div class="sum-sub">
          <span class="sum-pair">Checker plays {f(checker)}</span> · <span class="sum-pair">Cube decisions {f(cube)}</span>
        </div>
        <div class="chips">
          {TONES.filter((t) => c[t]).map((t) => (
            <span class={`chip ${t}`}>
              <ToneMark tone={t} /> {c[t]} {TONE_LABEL[t]}
            </span>
          ))}
        </div>
      </div>
      <details class="pr-help">
        <summary>What is PR?</summary>
        {PR_LEGEND}
      </details>
    </div>
  );
}

import { DiceCard } from './DiceCard';

/** Hand a link to the system share sheet, or copy it where there is none. Returns what to tell the player. */
async function sendLink(url: string): Promise<string> {
  if (navigator.share) {
    try {
      await navigator.share({ title: 'My backgammon game', text: 'See how I played this game', url });
      return '';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return ''; // they closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'Link copied. Paste it to share this game.';
  } catch {
    return `Copy this link to share the game: ${url}`; // last resort: show it so it can be copied by hand
  }
}

/**
 * The move-by-move review of a game. `shared` is someone else's game opened from a link: read-only, no share button.
 */
export function Review({ lr, mirror, onExit, shared = false }: { lr: LastReview; mirror: boolean; onExit: () => void; shared?: boolean }) {
  const bot = botById(lr.botId);
  const [i, setI] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  // Replaying one play on the board: the moving position, the checker in flight, and which row is playing.
  const [playPos, setPlayPos] = useState<Position | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const playToken = useRef(0);
  const stopPlay = () => {
    playToken.current++;
    setPlayPos(null);
    setFlight(null);
    setPlaying(null);
  };
  const [showStats, setShowStats] = useState(false);
  const [link, setLink] = useState<string | null>(null); // made once per review, reused when shared again
  const [sharing, setSharing] = useState(false);
  const [note, setNote] = useState('');
  const share = async () => {
    if (sharing) return;
    setSharing(true);
    setNote('');
    try {
      const url = link ?? (await shareReview(lr));
      setLink(url);
      setNote(await sendLink(url));
    } catch {
      setNote("Couldn't make a link. Check your connection and try again.");
    } finally {
      setSharing(false);
    }
  };
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(''), 4000);
    return () => clearTimeout(t);
  }, [note]);
  const stripRef = useRef<HTMLDivElement>(null);
  const e = lr.entries[i];
  const tone = toneOf(e.loss);
  const counts = countTones(lr.entries);
  const go = (j: number) => (stopPlay(), setI(j), setSel(null));
  const nextMistake = () => {
    const n = lr.entries.length;
    for (let k = 1; k <= n; k++) {
      const j = (i + k) % n;
      if (toneOf(lr.entries[j].loss) !== 'best' && toneOf(lr.entries[j].loss) !== 'good') return go(j);
    }
  };
  useEffect(() => {
    (stripRef.current?.children[i] as HTMLElement | undefined)?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [i]);
  const m = e.kind === 'cube' ? null : e; // the checker play, absent for a cube decision
  const values = m ? diceToUse(m.dice) : [];
  const alts = m?.alts;
  const shown = sel !== null && alts?.[sel];
  // Why a tapped play ranks where it does: only worked out for the one open row (each run searches every roll).
  const altWhy = alts && sel !== null && alts[sel] && alts.length > 1 && e
    ? sel === 0
      ? explain(e.start, alts[0], alts[1], bot.name, 'the runner-up')
      : explain(e.start, alts[0], alts[sel], bot.name, 'this play')
    : null;
  /** Animate a play from the position before it, one checker at a time, then settle back to the arrows. */
  const replay = async (k: number, moves: Move[]) => {
    const token = ++playToken.current;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const live = () => playToken.current === token;
    setSel(k);
    setPlaying(k);
    let p = e.start;
    setPlayPos(p);
    await wait(250);
    for (const mv of moves) {
      if (!live()) return;
      const after = applyStep(p, 0, mv.from, mv.die).pos;
      setPlayPos(lift(p, 0, mv.from));
      setFlight({ key: token * 10 + moves.indexOf(mv), owner: 0, from: topSpot(p, 0, mv.from), to: topSpot(after, 0, mv.to), ms: 450 });
      await wait(450);
      if (!live()) return;
      setFlight(null);
      setPlayPos(after);
      p = after;
      await wait(180);
    }
    await wait(1100);
    if (live()) stopPlay();
  };
  const key = (mv: Move[]) => notate(mv).split(' ').sort().join(' ');
  const pct = (x: number) => Math.round(x * 100);
  const playedKey = m ? key(m.played) : '';
  const last = lr.entries.length - 1;
  // One display order everywhere (the bot's lists and the played move order steps differently); arrows keep the real step order.
  const show = (mv: Move[]) => brief([...mv].sort((a, b) => b.from - a.from || b.to - a.to));

  return (
    <div class="review">
      <header class="topbar">
        <button class="icon" aria-label="Close review" onClick={onExit}>
          <IconChevronLeft size={22} />
        </button>
        <div class="ctx">
          {shared ? 'Shared game' : 'Game review'} · vs {bot.name}
        </div>
        <div class="rv-tools">
          {!shared && (
            <button type="button" class="icon rv-share-btn" aria-label="Share this game" title="Share this game" disabled={sharing} onClick={share}>
              <IconShare size={20} />
            </button>
          )}
        </div>
      </header>
      {note && (
        <p class="rv-note" role="status">
          {note}
        </p>
      )}
      {showStats && (
        <div class="overlay" onClick={() => setShowStats(false)}>
          <div class="card rv-stats" role="dialog" aria-label="Game stats" onClick={(ev) => ev.stopPropagation()}>
            <h2>Game stats</h2>
            <ReviewSummary entries={lr.entries} />
            <DiceCard lr={lr} bot={bot.name} />
            <div class="row">
              <button class="secondary" onClick={() => setShowStats(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div class="rv-sum">
        <ReviewSummary entries={lr.entries} compact onOpen={() => setShowStats(true)} />
        {shared && <p class="rv-shared">Shared game · {lr.won ? 'won' : 'lost'} against {bot.name}</p>}
      </div>

      <div class="strip" role="tablist" aria-label="Your moves" ref={stripRef}>
        {lr.entries.map((x, k) => (
          <button style={`--k:${k}`} class={`dot ${toneOf(x.loss)}${k === i ? ' on' : ''}`} aria-label={`Move ${k + 1}: ${TONE_LABEL[toneOf(x.loss)]}`} aria-current={k === i ? 'true' : undefined} onClick={() => go(k)}>
            {k + 1}
          </button>
        ))}
      </div>

      {m ? (
        <div class="review-text rv-info" key={`m${i}`}>
          <div class="review-head">
            <strong>
              Move {i + 1} of {lr.entries.length} · rolled {m.dice[0]}-{m.dice[1]}
            </strong>
            <span class={`chip ${tone}`}>
              <ToneMark tone={tone} /> {TONE_LABEL[tone]}
            </span>
          </div>
          {shown && sel !== null ? (
            <SelectedPlay k={sel} a={shown} best={alts![0]} played={key(shown.moves) === playedKey} text={show(shown.moves)} why={altWhy} onBack={() => setSel(null)} />
          ) : (
          <>
          <PipLine start={e.start} opp={bot.name} />
          {tone === 'best' ? (
            <>
              <p class="verdict best">
                <ToneMark tone="best" /> <b>Best move</b> <span class="mv">{show(m.played)}</span>
                {alts && alts.length > 1 && m.why && <small>{m.why.replace(/^Why: /, '')}</small>}
              </p>
              {alts && alts.length > 1 && m.more && m.more.length > 0 && (
                <details class="why-more">
                  <summary>{m.theme ? `${m.theme}: the numbers` : 'The numbers'}</summary>
                  <WhyDetails more={m.more} />
                </details>
              )}
            </>
          ) : (
            <>
              <p class={`verdict ${tone}`}>
                <ToneMark tone={tone} /> <b>You</b> <span class="mv">{show(m.played)}</span> <small>costs {chancesCost(m.loss).replace('−', '')} winning chances</small>
              </p>
              <p class="verdict best">
                <ToneMark tone="best" /> <b>Best</b> <span class="mv">{show(m.best)}</span> <small>{m.why.replace(/^Why: /, '')}</small>
              </p>
              {m.more && m.more.length > 0 && (
                <details class="why-more">
                  <summary>{m.theme ? `${m.theme}: the numbers` : 'The numbers'}</summary>
                  <WhyDetails more={m.more} />
                </details>
              )}
            </>
          )}
          </>
          )}
        </div>
      ) : (
        e.kind === 'cube' && <CubeReview key={`c${i}`} e={e} i={i} n={lr.entries.length} bot={bot.name} />
      )}

      <div class="boardwrap">
        <Board
          mirror={mirror}
          pos={playPos ?? e.start}
          movable={[]}
          selected={null}
          dests={[]}
          dice={m ? { owner: 0, values, used: values.map(() => false), still: true } : null}
          cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
          flight={flight}
          plays={playPos ? [] : m ? (shown ? [{ start: e.start, moves: shown.moves, kind: 'best' as const }] : [{ start: e.start, moves: m.best, kind: 'best' as const }, ...(tone === 'best' ? [] : [{ start: e.start, moves: m.played, kind: 'played' as const }])]) : []}
          marks={playPos ? [] : m ? pointsOf(shown ? shown.moves : m.best) : []}
          onTap={noop}
          onDragStart={noop}
          onDrop={noop}
        />
      </div>

      {alts && m && (
        <div class="alts" key={`a${i}`}>
          <div class="alts-head">
            GNU Backgammon 2-ply · tap a play to read it above, ▶ to watch it
            <small class="alts-legend">Cost: winning chances given up against #1, gammons included</small>
          </div>
          <div class="alts-cols" aria-hidden="true">
            <span class="rk">#</span>
            <span class="pl">Play</span>
            <span class="wn">Win</span>
            <span class="ls">Cost</span>
            <span class="go" />
          </div>
          <ol>
            {alts.map((a, k) => {
              const played = key(a.moves) === playedKey;
              const ref = alts[0];
              return (
                <li style={`--k:${k}`} class={`${k === 0 ? 'best' : ''}${played ? ' played' : ''}${k === sel ? ' sel' : ''}`}>
                  <button type="button" onClick={() => setSel(k === sel ? null : k)} aria-pressed={k === sel}>
                    <span class="rk">{k + 1}</span>
                    <span class="pl">
                      {show(a.moves)}
                      {(k === 0 || played) && (
                        <span class="tags">
                          {k === 0 && <em class="tag best">Best</em>}
                          {played && <em class="tag you">You</em>}
                        </span>
                      )}
                    </span>
                    <span class="wn">{pct(a.probs[0])}%</span>
                    <span class="ls">{a === ref ? '–' : chancesCost(ref.equity - a.equity)}</span>
                  </button>
                  <button type="button" class={`alt-play${playing === k ? ' on' : ''}`} aria-label={`Watch play ${k + 1}`} onClick={() => (playing === k ? stopPlay() : replay(k, a.moves))}>
                    <IconPlay size={14} />
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <nav class="actions rv-nav" aria-label="Move navigation">
        <button class="secondary" onClick={() => go(Math.max(0, i - 1))} disabled={i === 0}>
          <IconChevronLeft size={16} />
          Prev
        </button>
        <button class="secondary" onClick={nextMistake} disabled={counts.best + counts.good === lr.entries.length}>
          Next mistake
        </button>
        <button class="primary" onClick={() => go(Math.min(last, i + 1))} disabled={i === last}>
          Next
          <IconChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}
