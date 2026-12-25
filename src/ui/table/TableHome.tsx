/** Home of The Table: "Today at the table". */
import type { Bot } from '../../economy';
import type { DailyResult, DayKey, TableRef, TableSeat } from '../../table/types';
import { IconDice, IconShare } from '../icons';
import { Seal, Seat, dayLabel, resultLabel, timeLabel } from './parts';

export interface TableHomeProps {
  /** The table shown (null = you sit at no table yet: the solo path). */
  table: TableRef | null;
  /** Every table you sit at, for the switcher. */
  tables: TableRef[];
  myName: string;
  myId: string;
  today: DayKey;
  house: Bot;
  /** Today's seats at `table`; 'loading' while fetching, 'offline' when the fetch failed. Empty array with table null. */
  seats: TableSeat[] | 'loading' | 'offline';
  /** Your game today, once played. */
  playedToday: DailyResult | null;
  /** Today's game is half played. */
  resume: boolean;
  /** Your game hasn't reached this table yet. */
  unsent: boolean;
  /** Yesterday at this table, when you and someone else played: the scores line. */
  yesterday: string | null;
  onYesterday: () => void;
  /** Who played since you last opened the reveal. */
  news: string[];
  /** Primary action before playing: start today's daily game. */
  onPlay: () => void;
  /** Primary action after playing: open the reveal. */
  onReveal: () => void;
  /** Share the invite link for `table` (creates a table first when table is null). */
  onInvite: () => void;
  onSwitchTable: (code: string) => void;
  onNewTable: () => void;
  /** Leave to the regular lobby (bots, lessons, shop...). */
  onMore: () => void;
  onRetry: () => void;
}

export function TableHome(p: TableHomeProps) {
  const { table, tables, house, playedToday } = p;
  const played = !!playedToday;
  return (
    <div class="tb-home">
      <header class="tb-head">
        <div class="tb-brand">
          <span class="tb-brand-en">The Table</span>
          <span class="tb-brand-he" lang="he" dir="rtl">
            השולחן
          </span>
        </div>
        {table ? (
          <div class="tb-title-row">
            {tables.length > 1 ? (
              <label class="tb-switch">
                <select value={table.code} onChange={(e) => p.onSwitchTable((e.target as HTMLSelectElement).value)} aria-label="Switch table">
                  {tables.map((t) => (
                    <option value={t.code} dir="auto">
                      {t.name}
                    </option>
                  ))}
                </select>
                <svg class="tb-switch-caret" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </label>
            ) : (
              <h1 class="tb-name">
                <bdi>{table.name}</bdi>
              </h1>
            )}
            <button class="ghost tb-new" onClick={p.onNewTable}>
              + New table
            </button>
          </div>
        ) : (
          <h1 class="tb-name">Today's dice</h1>
        )}
        <p class="tb-date">Today · {dayLabel(p.today)}</p>
      </header>

      <div class="tb-house">
        <div class="avatar" aria-hidden="true">
          {house.initial}
        </div>
        <div class="tb-house-txt">
          <strong>Today {house.name} deals</strong>
          <span>{table ? 'Everyone at the table rolls the same dice against the House.' : 'Everyone who plays today rolls these same dice.'}</span>
        </div>
      </div>

      <div class="tb-main">
        {p.yesterday && (
          <button class="secondary tb-yesterday" onClick={p.onYesterday}>
            <strong>Yesterday's reveal</strong>
            <span dir="auto">{p.yesterday}</span>
          </button>
        )}
        {table ? <Seats {...p} played={played} /> : <SoloHero />}
      </div>

      <footer class="tb-actions">
        {played && !table ? (
          // Solo and already played: the next step is bringing someone to the same dice.
          <>
            <button class="primary big tb-primary" onClick={p.onNewTable}>
              <IconShare size={18} />
              Invite someone to these dice
            </button>
            <button class="secondary tb-secondary" onClick={p.onReveal}>
              See the reveal
            </button>
          </>
        ) : played ? (
          <>
            {p.news.length > 0 && (
              <p class="tb-news" role="status">
                New: <bdi>{p.news.join(', ')}</bdi> played since you looked
              </p>
            )}
            <button class="primary big tb-primary" onClick={p.onReveal}>
              See the reveal
            </button>
          </>
        ) : (
          <button class="primary big tb-primary" onClick={p.onPlay}>
            <IconDice size={18} />
            {p.resume ? "Resume today's dice" : "Play today's dice"}
          </button>
        )}
        {played && !table ? null : table ? (
          <button class="secondary tb-secondary" onClick={p.onInvite}>
            <IconShare size={16} />
            Invite to the table
          </button>
        ) : (
          <button class="secondary tb-secondary" onClick={p.onNewTable}>
            Start a table
          </button>
        )}
        <button class="linkish tb-more" onClick={p.onMore}>
          More games
        </button>
      </footer>
    </div>
  );
}

function SoloHero() {
  return (
    <section class="tb-solo" aria-label="How the table works">
      <div class="tb-solo-dice" aria-hidden="true">
        <i />
        <i />
      </div>
      <h2>Same dice for everyone, every day.</h2>
      <p>Play today's game, then invite your family to play the same dice. After everyone plays, the reveal shows who played them best, and the exact move where your games split.</p>
    </section>
  );
}

function Seats(p: TableHomeProps & { played: boolean }) {
  const { seats, myId, myName, played, playedToday } = p;
  if (seats === 'loading')
    return (
      <ul class="tb-seats is-loading" aria-busy="true" aria-label="Loading the table">
        {[0, 1, 2].map(() => (
          <li class="tb-seat skel">
            <span class="tb-ini" />
            <span class="tb-skel-line" />
          </li>
        ))}
      </ul>
    );
  if (seats === 'offline')
    return (
      <div class="tb-offline" role="status">
        <p>Can't reach the table right now. Your game still counts; it posts when you're back online.</p>
        <button class="secondary small" onClick={p.onRetry}>
          Retry
        </button>
      </div>
    );
  // You first, then whoever played (earliest first), then those still to play.
  const list = [...seats];
  if (!list.some((s) => s.playerId === myId)) list.push({ playerId: myId, name: myName, playedAt: playedToday?.at ?? null, result: playedToday });
  list.sort((a, b) => (a.playerId === myId ? -1 : b.playerId === myId ? 1 : (a.playedAt ?? Infinity) - (b.playedAt ?? Infinity)));
  const done = list.filter((s) => (s.playerId === myId ? played && !p.unsent : s.playedAt !== null)).length;
  return (
    <section class="tb-seats-wrap" aria-label="Seats at the table">
      <h3 class="tb-sub">
        At the table <span>{done} of {list.length} played</span>
      </h3>
      <ul class="tb-seats">
        {list.map((s) => {
          const me = s.playerId === myId;
          const res = me ? playedToday ?? s.result : s.result;
          const hasPlayed = me ? played : s.playedAt !== null;
          let state;
          if (me && p.unsent) state = <span class="tb-state wait">Not sent yet</span>;
          else if (!hasPlayed) state = <span class="tb-state wait">{me ? 'Your turn' : 'Still to play'}</span>;
          else if (!played && !me)
            state = (
              <span class="tb-state sealed">
                <Seal />
                Played · {timeLabel(s.playedAt!)}
              </span>
            );
          else
            state = (
              <span class="tb-state open">
                <b>{res?.accuracy ?? '–'}</b>
                <small>{res ? resultLabel(res.won, res.points, res.resigned) : 'Played'}</small>
              </span>
            );
          return <Seat name={me ? myName || s.name : s.name} you={me} done={hasPlayed}>{state}</Seat>;
        })}
      </ul>
      {!played && done > 0 && <p class="tb-hint">Scores stay sealed until you play.</p>}
    </section>
  );
}
