import { Fragment } from 'preact';
import { SPEEDS, toSpeed } from '../gameSpeed';
import type { ComponentChildren } from 'preact';
import { Tween } from './Tween';
import { AccountGroup, Ask } from './Account';
import type { Cloud } from './useCloud';
import { useState } from 'preact/hooks';
import {
  botById,
  canLoan,
  champOpponent,
  enterChamp,
  exportCode,
  importCode,
  Item,
  ITEMS,
  ItemKind,
  LEVEL_NAMES,
  LOAN,
  newProfile,
  prizes,
  Profile,
  TABLES,
  takeLoan,
  tierById,
  TIERS,
} from '../economy';
import { carryHistory } from '../history';
import type { Level } from '../bots';
import { MET_NAMES, MetId } from '../engine/met';
import { sfx } from '../sound';
import { getConsent, setConsent, track } from '../analytics';
import { DRILL_MIN, drillCount, dueNow, unlockText } from '../drill';
import { COACH_MIN } from '../coach';
import { fmt } from './GameScreen';
import { LessonList } from './Lessons';
import { SetupSheet, lengthLabel, nextTable, type Setup } from './SetupSheet';
import { TodayCard } from './TodayCard';
import { PrStats } from './PrStats';
import pkg from '../../package.json';
import {
  Glyph,
  IconAlert,
  IconBag,
  IconBook,
  IconBulb,
  IconChart,
  IconCheck,
  IconClipboard,
  IconCoin,
  IconDice,
  IconLock,
  IconMedal,
  IconPlay,
  IconTrophy,
  IconXCircle,
  IconComponent,
  tierIcon,
} from './icons';

/** A thin gold bar that fills toward a goal, with its label. The fill moves by transform only. */
function Meter({ ratio, label }: { ratio: number; label: string }) {
  const r = Math.max(0, Math.min(1, ratio));
  return (
    <span class="meter">
      <span class="meter-track" aria-hidden="true">
        <span class="meter-fill" style={{ transform: `scaleX(${r})` }} />
      </span>
      <small>{label}</small>
    </span>
  );
}

/** A crest-ringed icon for a tile row. */
function TileIcon({ icon }: { icon: IconComponent }) {
  return (
    <span class="tile-icon">
      <Glyph icon={icon} size={24} />
    </span>
  );
}

const REPO = 'https://github.com/YoavProd/shesh-besh-tour';

export type Tab = 'play' | 'learn' | 'tour' | 'shop' | 'me';

interface LobbyProps {
  profile: Profile;
  update: (fn: (p: Profile) => Profile) => Profile;
  tab: Tab;
  setTab: (t: Tab) => void;
  startTable: (id: string) => string | null;
  startTraining: (level: Level) => void;
  startFromIds: (text: string) => string | null;
  reviewLast: () => void;
  openLog: () => void;
  openHistory: () => void;
  openDrill: () => void;
  openCoach: () => void;
  openLesson: (id: string) => void;
  /** Open the puzzle of the day for a local date key. */
  openPuzzle: (day: string) => void;
  resume: () => void;
  startChampMatch: () => void;
  cloud: Cloud;
  /** The Table: today's dice card on the Play tab. */
  today?: TodayDice;
  /** The Table: an invite you put off ("Not now"); a banner on the Play tab reopens it. */
  seat?: SavedSeat;
}

/** An invite waiting on this device: the table's name and how to sit down. */
export interface SavedSeat {
  tableName: string;
  onSit: () => void;
}

/** "{table} saved you a seat": the invite you said "Not now" to. */
function SeatBanner({ seat }: { seat: SavedSeat }) {
  return (
    <section class="seat-banner" aria-label="Your invitation">
      <p>
        <bdi>{seat.tableName}</bdi> saved you a seat
      </p>
      <button class="primary small" onClick={seat.onSit}>
        Sit down
      </button>
    </section>
  );
}

/** What the lobby's "Today's dice" card needs from The Table. */
export interface TodayDice {
  /** Today's House (the bot everyone plays). */
  house: string;
  /** Today's game is already played: the card opens the reveal. */
  played: boolean;
  /** Today's game is half played. */
  resume: boolean;
  /** You sit at a table: the secondary action goes there instead of starting one. */
  atTable: boolean;
  /** Play today's dice, or open the reveal once played. */
  onPlay: () => void;
  /** Start a table, or go to yours. */
  onTable: () => void;
}

/** The Table in the lobby: the same dice for everyone today. */
function TodayDiceCard({ today }: { today: TodayDice }) {
  return (
    <section class="play-card daily-card" aria-label="Today's dice">
      <div class="daily-head">
        <span class="daily-dice" aria-hidden="true">
          <IconDice size={20} />
        </span>
        <div>
          <h2 class="daily-title">Today's dice</h2>
          <p class="daily-line">
            {today.played ? (
              "You've played today's dice. See how everyone else played them."
            ) : (
              <>
                Everyone gets the same roll. Play whenever you have a few minutes. <b>{today.house}</b> deals today.
              </>
            )}
          </p>
        </div>
      </div>
      <button class="secondary daily-go" onClick={today.onPlay}>
        {today.played ? 'See the reveal' : today.resume ? "Resume today's dice" : "Play today's dice"}
      </button>
      <button class="play-change" onClick={today.onTable}>
        {today.atTable ? 'Go to your table' : 'Start a table with family or friends'}
      </button>
    </section>
  );
}

export function Lobby(props: LobbyProps) {
  const { profile, tab, setTab } = props;
  const tabs: [Tab, IconComponent, string][] = [
    ['play', IconDice, 'Play'],
    ['learn', IconBook, 'Learn'],
    ['tour', IconTrophy, 'Tour'],
    ['shop', IconBag, 'Shop'],
    ['me', IconChart, 'Me'],
  ];
  return (
    <div class="lobby">
      <header class="hero">
        <h1>
          Shesh Besh <span>Tour</span>
        </h1>
        <div class="coins big">
          <IconCoin size={22} />
          <Tween value={profile.coins} />
        </div>
      </header>
      <main class="tab-body">
        <div class={`tab-pane pane-${tab}`} key={tab}>
          {tab === 'play' && <PlayTab {...props} />}
          {tab === 'learn' && <LessonList profile={profile} openLesson={props.openLesson} />}
          {tab === 'tour' && <TourTab {...props} />}
          {tab === 'shop' && <ShopTab {...props} />}
          {tab === 'me' && <MeTab {...props} />}
        </div>
      </main>
      <nav class="tabbar">
        {tabs.map(([id, icon, name]) => (
          <button class={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
            <Glyph icon={icon} size={22} />
            {name}
          </button>
        ))}
      </nav>
    </div>
  );
}

function ResumeBanner({ profile, resume }: LobbyProps) {
  if (!profile.game) return null;
  const b = botById(profile.game.botId);
  const ctx = profile.game.ctx;
  const where = ctx.type === 'table' ? TABLES.find((t) => t.id === ctx.id)!.name : ctx.type === 'train' ? 'Training' : ctx.type === 'daily' ? "Today's dice" : 'Championship';
  return (
    <button class="tile resume" onClick={resume}>
      <TileIcon icon={IconPlay} />
      <span class="tile-main">
        <strong>Resume your game</strong>
        <small>
          vs {b.name} · {where}
        </small>
      </span>
      <span class="tile-side">Resume ›</span>
    </button>
  );
}

/** What the Play card says about a setup: the mode tag, the opponent, and the length and price. */
export function setupSummary(s: Setup, trainLength: number, tableLength = 0) {
  if (s.kind === 'train') return { tag: 'Training match', who: LEVEL_NAMES[s.level], specs: [lengthLabel(trainLength), 'Free'], go: 'Play again' };
  const t = TABLES.find((x) => x.id === s.id)!;
  return { tag: `Competitive · ${t.name}`, who: LEVEL_NAMES[t.level], specs: [tableLength ? `${tableLength}-point match` : 'Single game', `${fmt(t.stake)} coins a point`], go: 'Sit down again' };
}

function PlayTab(props: LobbyProps) {
  const drillable = drillCount(props.profile.blunders);
  const dueCount = dueNow(props.profile.blunders, props.profile.drill, Date.now()).length;
  const { profile, update, startTable, startTraining, startFromIds, reviewLast, openLog, openHistory, openDrill } = props;
  const [err, setErr] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const first = !profile.lastSetup;
  const last: Setup = (profile.lastSetup as Setup | undefined) ?? { kind: 'train', level: 1 };
  // A table you can no longer sit at (e.g. after a reset) falls back to training.
  const usable: Setup = last.kind === 'table' && !profile.unlocked.includes(last.id) ? { kind: 'train', level: 1 } : last;
  const sum = setupSummary(usable, profile.trainLength, profile.tableLength ?? 0);
  const nxt = nextTable(profile.unlocked);
  const start = (s: Setup) => {
    setSheet(false);
    update((p) => ({ ...p, lastSetup: s }));
    if (s.kind === 'train') {
      setErr(null);
      startTraining(s.level);
    } else setErr(startTable(s.id));
  };
  return (
    <>
      {sheet && (
        <SetupSheet
          initial={usable}
          coins={profile.coins}
          unlocked={profile.unlocked}
          length={profile.trainLength}
          setLength={(n) => update((p) => ({ ...p, trainLength: n }))}
          tableLength={profile.tableLength ?? 0}
          setTableLength={(n) => update((p) => ({ ...p, tableLength: n }))}
          busy={!!profile.game}
          onClose={() => setSheet(false)}
          onStart={start}
          extra={
            canLoan(profile) && (
              <div class="setup-loan">
                <span>Out of coins? The house will spot you {LOAN}, once a day.</span>
                <button
                  class="ghost small"
                  onClick={() => {
                    sfx('coin');
                    update((p) => takeLoan(p));
                  }}
                >
                  Take {LOAN}
                </button>
              </div>
            )
          }
        />
      )}
      <ResumeBanner {...props} />
      {props.seat && <SeatBanner seat={props.seat} />}
      {props.today && <TodayDiceCard today={props.today} />}
      <section class={`play-card${usable.kind === 'table' ? ' is-comp' : ''}`}>
        <span class="play-tag">{first ? 'Training match' : sum.tag}</span>
        <h2 class="play-who">{sum.who}</h2>
        <p class="play-specs">
          {sum.specs.map((x, i) => (
            <>
              {i > 0 && <i aria-hidden="true" />}
              <span>{x}</span>
            </>
          ))}
        </p>
        <button class="primary play-go" disabled={!!profile.game} onClick={() => start(usable)}>
          {first ? `Play ${sum.who}` : sum.go}
        </button>
        <button class="play-change" onClick={() => setSheet(true)}>
          Change setup
        </button>
      </section>
      {nxt && (
        <div class="play-next">
          <span>
            Next table · <b>{nxt.name}</b>
          </span>
          <span>{fmt(Math.max(0, nxt.unlock - profile.coins))} coins to go</span>
          <div class="play-bar">
            <b style={`width:${Math.min(100, (profile.coins / nxt.unlock) * 100)}%`} />
          </div>
        </div>
      )}
      {err && <p class="error">{err}</p>}

      <h3 class="play-h">Improve</h3>
      <TodayCard profile={profile} onSolve={props.openPuzzle} />
      <div class="play-cards">
        <button class="play-mini" disabled={drillable < DRILL_MIN} onClick={openDrill}>
          <span class="play-badge">{drillable < DRILL_MIN ? 'Locked' : dueCount ? `${dueCount} due` : 'Done'}</span>
          <b>Drill mistakes</b>
          <small>{drillable < DRILL_MIN ? unlockText(drillable) : dueCount ? 'From your games' : 'All caught up'}</small>
        </button>
        <button
          class="play-mini"
          disabled={!!profile.game}
          onClick={() => {
            const text = prompt('Paste an XGID, or a gnubg Position ID:Match ID');
            if (text) setErr(startFromIds(text));
          }}
        >
          <span class="play-badge">Study</span>
          <b>Paste position</b>
          <small>XGID or gnubg ID</small>
        </button>
      </div>

      <h3 class="play-h">Your games</h3>
      <div class="play-games">
        <button disabled={!profile.lastReview} onClick={reviewLast}>
          Last game<small>{profile.lastReview ? `vs ${botById(profile.lastReview.botId).name}` : 'None yet'}</small>
        </button>
        <button disabled={!profile.history.length} onClick={openHistory}>
          Past games<small>{profile.history.length}</small>
        </button>
        <button onClick={openLog}>
          Blunders<small>{profile.blunders.length}</small>
        </button>
      </div>
    </>
  );
}

const ROUND_NAMES = ['Quarter-finals', 'Semi-finals', 'Final'];

/** Where you stand in each round: won, now, out, or still ahead. */
type StepState = 'won' | 'now' | 'out' | 'ahead';
const STEP_WORD: Record<StepState, string> = { won: 'Won', now: 'Now', out: 'Out', ahead: 'Ahead' };

function TourTab(props: LobbyProps) {
  const { profile, update, startChampMatch } = props;
  const c = profile.champ;
  const name = (id: string) => (id === 'you' ? 'You' : botById(id).name);

  if (c) {
    const tier = tierById(c.tier);
    const finished = c.result !== 'playing';
    const blocked = !!profile.game && profile.game.ctx.type !== 'champ';
    const nextTier = TIERS[TIERS.indexOf(tier) + 1];
    // rounds[0] is the field; each later entry is the winners of a round. So while playing, the current round is the last
    // entry; once finished, the last round you played is the one before the final entry.
    const yourRound = finished ? c.rounds.length - 2 : c.rounds.length - 1;
    const stepState = (ri: number): StepState =>
      ri < yourRound ? 'won' : ri > yourRound ? 'ahead' : !finished ? 'now' : c.result === 'champion' ? 'won' : 'out';
    const roundNo = c.rounds.length - 1;
    const prizeLine =
      c.result === 'champion'
        ? `Prize ${fmt(prizes(tier).first)} coins${nextTier && profile.unlocked.includes(nextTier.id) ? ` · ${nextTier.name} unlocked` : ''}`
        : c.result === 'runnerUp'
          ? `Prize ${fmt(prizes(tier).second)} coins`
          : c.result === 'out'
            ? 'No prize this time.'
            : '';
    return (
      <>
        <div class="champ-head">
          <TileIcon icon={tierIcon(tier.id)} />
          <div>
            <strong>{tier.name}</strong>
            <small>
              First to {tier.length} per match · prize {fmt(prizes(tier).first)}
            </small>
          </div>
        </div>
        {!finished ? (
          <>
            <button class="primary block" disabled={blocked} onClick={startChampMatch}>
              {profile.game?.ctx.type === 'champ' ? 'Resume match' : `Play ${ROUND_NAMES[roundNo]} vs ${name(champOpponent(c))}`}
            </button>
            {blocked && <p class="error">Finish your current game first.</p>}
          </>
        ) : (
          <div class={`result ${c.result}`}>
            <h2>
              {c.result === 'champion' ? (
                <>
                  <IconTrophy size={28} /> Champion
                </>
              ) : c.result === 'runnerUp' ? (
                <>
                  <IconMedal size={28} /> Runner-up
                </>
              ) : (
                <>
                  <IconXCircle size={28} /> Knocked out
                </>
              )}
            </h2>
            <p class="result-prize">{prizeLine}</p>
            <button class="primary" onClick={() => update((p) => ({ ...p, champ: null }))}>
              Leave championship
            </button>
          </div>
        )}
        <ol class="rounds" aria-label="Rounds">
          {ROUND_NAMES.map((rn, ri) => {
            const s = stepState(ri);
            return (
              <li class={`round-step ${s}`} aria-current={s === 'now' ? 'step' : undefined}>
                <strong>{rn}</strong>
                <small>{STEP_WORD[s]}</small>
              </li>
            );
          })}
        </ol>
        <div class="bracket">
          {ROUND_NAMES.map((rn, ri) => {
            const lineup = c.rounds[ri]; // who plays this round, once it is set
            const winners = c.rounds[ri + 1]; // who came through it, once it is played
            const s = stepState(ri);
            return (
              <section class={`round-block ${s}`} key={rn}>
                <h4>
                  {rn}
                  {s === 'now' && <span class="round-tag">Now</span>}
                </h4>
                {lineup
                  ? pairs(lineup).map(([a, b]) => {
                      const cls = (id: string) => `${id === 'you' ? 'me ' : ''}${winners ? (winners.includes(id) ? 'won' : 'lost') : ''}`;
                      return (
                        <div class={`match${a === 'you' || b === 'you' ? ' mine' : ''}`}>
                          <span class={cls(a)}>{name(a)}</span>
                          <span class="vs">vs</span>
                          <span class={cls(b)}>{name(b)}</span>
                        </div>
                      );
                    })
                  : Array.from({ length: 4 >> ri }, () => (
                      <div class="match tbd">
                        <span>TBD</span>
                        <span class="vs">vs</span>
                        <span>TBD</span>
                      </div>
                    ))}
              </section>
            );
          })}
        </div>
      </>
    );
  }

  const won = (id: string) => profile.stats.titles[id] ?? 0;
  const isOpen = (id: string) => profile.unlocked.includes(id);
  // The cup you are working toward: the first one open that you have not won yet.
  const current = TIERS.find((t) => isOpen(t.id) && !won(t.id));
  const cupsWon = TIERS.filter((t) => won(t.id) > 0).length;
  const titleCount = Object.values(profile.stats.titles).reduce((a, b) => a + b, 0);
  const nextLine = !current
    ? 'Every cup won. Enter any of them again for the prize.'
    : profile.coins >= current.fee
      ? `Next: enter the ${current.name} for ${fmt(current.fee)} coins.`
      : `Next: ${fmt(current.fee - profile.coins)} more coins to enter the ${current.name}.`;

  return (
    <>
      <ResumeBanner {...props} />
      <h3>Championships</h3>
      <section class="career" aria-label="Your championships">
        <div class="career-stats">
          <div>
            <small>Cups won</small>
            <strong>
              {cupsWon} of {TIERS.length}
            </strong>
          </div>
          <div>
            <small>Titles</small>
            <strong>{titleCount}</strong>
          </div>
        </div>
        <div class="meter-track career-track" aria-hidden="true">
          <span class="meter-fill" style={{ transform: `scaleX(${cupsWon / TIERS.length})` }} />
        </div>
        <p class="career-next">{nextLine}</p>
      </section>
      {TIERS.map((t, i) => {
        const n = won(t.id);
        const open = isOpen(t.id);
        const afford = profile.coins >= t.fee;
        const state = n ? 'done' : open && t === current ? 'current' : open ? 'open' : 'locked';
        return (
          <button
            key={t.id}
            class={`tile venue tier ${state}${open ? '' : ' locked'}`}
            disabled={!open || !afford}
            onClick={() => {
              sfx('coin');
              track('champ_entered', { tier: t.id });
              update((p) => enterChamp(p, t));
            }}
          >
            <TileIcon icon={tierIcon(t.id)} />
            <span class="tile-main">
              <span class="tier-title">
                <strong>{t.name}</strong>
                {n > 0 && <span class="tier-badge done">{n > 1 ? `Champion ×${n}` : 'Champion'}</span>}
                {state === 'current' && <span class="tier-badge">Next</span>}
              </span>
              <span class="tier-prize">
                <small>Prize</small>
                <b>{fmt(prizes(t).first)}</b>
              </span>
              <small class="tier-facts">
                Entry {fmt(t.fee)} · first to {t.length}
              </small>
              {open ? (
                <small>{t.levels.map((l) => LEVEL_NAMES[l]).join(' & ')} field</small>
              ) : (
                <small>Win the {TIERS[i - 1]?.name} to unlock</small>
              )}
              {open && !afford && <Meter ratio={profile.coins / t.fee} label={`${fmt(t.fee - profile.coins)} more to enter`} />}
            </span>
            <span class="tile-side">
              {!open ? (
                <IconLock size={16} />
              ) : afford ? (
                n ? (
                  'Play again ›'
                ) : (
                  'Enter ›'
                )
              ) : (
                'Need coins'
              )}
            </span>
          </button>
        );
      })}
      <p class="fine">8 players, knockout. Win the cup to unlock the next one. The winner takes 70% of the entry fees, the runner-up 30%.</p>
    </>
  );
}

const pairs = (r: string[]) => r.reduce<string[][]>((acc, id, i) => (i % 2 ? (acc[acc.length - 1].push(id), acc) : [...acc, [id]]), []);

/** Felt and piece gradients for one swatch; ids are per item so swatches don't share each other's colours. */
function SwatchDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-felt`} cx="50%" cy="50%" r="70%">
        <stop offset="0%" class="felt-a" />
        <stop offset="100%" class="felt-b" />
      </radialGradient>
      <radialGradient id={`${id}-g0`} cx="35%" cy="30%" r="75%">
        <stop offset="0%" class="g0a" />
        <stop offset="100%" class="g0b" />
      </radialGradient>
      <radialGradient id={`${id}-g1`} cx="35%" cy="30%" r="75%">
        <stop offset="0%" class="g1a" />
        <stop offset="100%" class="g1b" />
      </radialGradient>
      <linearGradient id={`${id}-die`} x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" class="die-a" />
        <stop offset="45%" class="die-a" />
        <stop offset="100%" class="die-b" />
      </linearGradient>
    </defs>
  );
}

function SwatchChecker({ id, x, y, r, owner }: { id: string; x: number; y: number; r: number; owner: 0 | 1 }) {
  return (
    <g class="sw-piece">
      <circle cx={x} cy={y} r={r} fill={`url(#${id}-g${owner})`} class={`sw-p${owner}`} />
      <circle cx={x} cy={y} r={r * 0.62} class={`sw-ring${owner}`} />
    </g>
  );
}

const DIE_PIPS: Record<number, [number, number][]> = {
  2: [[-1, -1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
};

/**
 * A small board drawn with the same CSS variables as the real one. The svg carries
 * `<kind>-classic <item id>`, so it shows this item's skin whatever is equipped; the other parts
 * (felt under checkers and dice, pieces on a board) follow what you have equipped.
 */
function Swatch({ item }: { item: Item }) {
  const id = `sw-${item.id}`;
  const felt = `url(#${id}-felt)`;
  const cls = `swatch ${item.kind}-classic ${item.id}`;
  if (item.kind === 'board') {
    const W = 25 / 6;
    const half = (x0: number) =>
      [0, 1, 2, 3, 4, 5].flatMap((k) => {
        const x = x0 + k * W;
        return [
          <polygon points={`${x},3 ${x + W},3 ${x + W / 2},17`} class={`point ${k % 2 ? 'b' : 'a'}`} />,
          <polygon points={`${x},37 ${x + W},37 ${x + W / 2},23`} class={`point ${k % 2 ? 'a' : 'b'}`} />,
        ];
      });
    return (
      <svg class={cls} viewBox="0 0 60 40" aria-hidden="true">
        <SwatchDefs id={id} />
        <rect width="60" height="40" rx="3" class="frame" />
        <rect x="3" y="3" width="25" height="34" fill={felt} />
        <rect x="32" y="3" width="25" height="34" fill={felt} />
        <rect x="28" y="3" width="4" height="34" class="bar" />
        {half(3)}
        {half(32)}
        <SwatchChecker id={id} x={3 + W / 2} y={5.2} r={2} owner={1} />
        <SwatchChecker id={id} x={3 + W / 2} y={9.4} r={2} owner={1} />
        <SwatchChecker id={id} x={57 - W / 2} y={34.8} r={2} owner={0} />
        <SwatchChecker id={id} x={57 - W / 2} y={30.6} r={2} owner={0} />
      </svg>
    );
  }
  if (item.kind === 'checkers')
    return (
      <svg class={cls} viewBox="0 0 60 40" aria-hidden="true">
        <SwatchDefs id={id} />
        <rect width="60" height="40" rx="3" class="frame" />
        <rect x="3" y="3" width="54" height="34" fill={felt} />
        <SwatchChecker id={id} x={21} y={20} r={11} owner={0} />
        <SwatchChecker id={id} x={39} y={20} r={11} owner={1} />
      </svg>
    );
  const die = (x: number, v: number) => (
    <g class="sw-piece">
      <rect x={x} y={9} width="20" height="20" rx="4" fill={`url(#${id}-die)`} class="sw-die" />
      {DIE_PIPS[v].map(([dx, dy]) => (
        <circle cx={x + 10 + dx * 5.2} cy={19 + dy * 5.2} r="1.9" class="sw-pip" />
      ))}
    </g>
  );
  return (
    <svg class={cls} viewBox="0 0 60 40" aria-hidden="true">
      <SwatchDefs id={id} />
      <rect width="60" height="40" rx="3" class="frame" />
      <rect x="3" y="3" width="54" height="34" fill={felt} />
      {die(8, 5)}
      {die(32, 2)}
    </svg>
  );
}

function ShopTab({ profile, update }: LobbyProps) {
  const groups: [ItemKind, string][] = [
    ['board', 'Boards'],
    ['checkers', 'Checkers'],
    ['dice', 'Dice'],
  ];
  const [confirming, setConfirming] = useState<string | null>(null); // the item waiting for the buy dialog's answer
  const [fresh, setFresh] = useState<string | null>(null); // the item just bought or used: its card acknowledges it once
  const equip = (kind: ItemKind, id: string) => {
    setFresh(id);
    update((p) => ({ ...p, equip: { ...p.equip, [kind]: id } }));
  };
  const pending = confirming ? ITEMS.find((i) => i.id === confirming) : undefined;
  const buy = (item: Item, kind: ItemKind) => {
    sfx('coin');
    setConfirming(null);
    setFresh(item.id);
    update((p) => ({ ...p, coins: p.coins - item.price, owned: [...p.owned, item.id], equip: { ...p.equip, [kind]: item.id } }));
  };
  return (
    <>
      {groups.map(([kind, title]) => (
        <Fragment key={kind}>
          <h3>{title}</h3>
          <div class="shop-grid">
            {ITEMS.filter((i) => i.kind === kind).map((item) => {
              const owned = profile.owned.includes(item.id);
              const on = profile.equip[kind] === item.id;
              const afford = profile.coins >= item.price;
              return (
                <div key={item.id} class={`shop-item${on ? ' on' : ''}${owned && !on ? ' owned' : ''}${fresh === item.id ? ' fresh' : ''}`}>
                  <div class="shop-stage">
                    <Swatch item={item} />
                  </div>
                  <strong>{item.name}</strong>
                  <div class="shop-action">
                    {on ? (
                      <span class="shop-state">
                        <IconCheck size={14} /> In use
                      </span>
                    ) : owned ? (
                      <button class="secondary small" onClick={() => equip(kind, item.id)}>
                        Use
                      </button>
                    ) : (
                      <button class="price small" disabled={!afford} aria-label={`Buy ${item.name} for ${fmt(item.price)} coins`} onClick={() => setConfirming(item.id)}>
                        {afford ? <IconCoin size={14} /> : <IconLock size={14} />} {fmt(item.price)}
                      </button>
                    )}
                  </div>
                  <div class="shop-foot">
                    {!owned && !afford && <Meter ratio={profile.coins / item.price} label={`${fmt(item.price - profile.coins)} more`} />}
                  </div>
                </div>
              );
            })}
          </div>
        </Fragment>
      ))}
      {pending && (
        <div class="overlay" onClick={() => setConfirming(null)}>
          <div class="card buy-card" role="alertdialog" aria-modal="true" aria-label={`Buy ${pending.name}`} onClick={(e) => e.stopPropagation()}>
            <div class="buy-stage">
              <Swatch item={pending} />
            </div>
            <h2>Buy {pending.name}?</h2>
            <p>
              {fmt(pending.price)} coins. You will have {fmt(profile.coins - pending.price)} left.
            </p>
            <div class="row">
              <button class="secondary" onClick={() => setConfirming(null)}>
                Cancel
              </button>
              <button class="primary" onClick={() => buy(pending, pending.kind)}>
                Buy for {fmt(pending.price)}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MeTab({ profile, update, cloud, setTab, openCoach }: LobbyProps) {
  const s = profile.stats;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [share, setShare] = useState(getConsent() === 'on');
  const [pendingRestore, setPendingRestore] = useState<Profile | null>(null); // a backup waiting for the player's yes
  const [resetAsk, setResetAsk] = useState(false);
  const records = Object.entries(s.vsBot).sort((a, b) => b[1][0] + b[1][1] - (a[1][0] + a[1][1]));

  const copy = async () => {
    const c = exportCode(profile);
    try {
      await navigator.clipboard.writeText(c);
      setMsg('Backup code copied. Paste it somewhere safe (Notes works).');
    } catch {
      setCode(c);
      setMsg('Copy the code below and keep it somewhere safe.');
    }
  };

  const restore = () => {
    const p = importCode(code);
    if (!p) return setMsg("That backup code isn't valid. Make sure you copied all of it.");
    setPendingRestore(p);
  };
  const applyRestore = (p: Profile) => {
    update((cur) => ({ ...p, history: carryHistory(cur, p) })); // a backup has no past games: keep this device's
    setPendingRestore(null);
    setCode('');
    setMsg('Progress restored.');
  };

  const pct = s.games ? Math.round((100 * s.wins) / s.games) : 0;
  const tours = Object.values(s.titles).reduce((a, b) => a + b, 0);
  const speedIndex = SPEEDS.findIndex((x) => x.id === toSpeed(profile.gameSpeed));

  return (
    <>
      <section class="profile" aria-label="Your record">
        <div class="profile-top">
          <div class="win-ring" style={`--p:${pct}`} role="img" aria-label={`Won ${pct}% of ${s.games} games`}>
            <span>
              <strong>{pct}%</strong>
              <small>won</small>
            </span>
          </div>
          <div class="profile-sum">
            {s.games ? (
              <>
                <strong>
                  {s.games} {s.games === 1 ? 'game' : 'games'}
                </strong>
                <small>
                  {s.wins} {s.wins === 1 ? 'win' : 'wins'} · {s.gammons} {s.gammons === 1 ? 'gammon' : 'gammons'}
                </small>
              </>
            ) : (
              <>
                <strong>No games yet</strong>
                <small>Your record starts with your first game.</small>
              </>
            )}
          </div>
        </div>
        {s.games ? (
          <>
            <dl class="ledger">
              <div>
                <dt>Best pot</dt>
                <dd>{fmt(s.biggestWin)}</dd>
              </div>
              <div>
                <dt>Coins earned</dt>
                <dd>{fmt(s.coinsEarned ?? 0)}</dd>
              </div>
              <div>
                <dt>Gammons</dt>
                <dd>{s.gammons}</dd>
              </div>
              <div>
                <dt>Tours won</dt>
                <dd>{tours}</dd>
              </div>
            </dl>
            {Object.keys(s.titles).length > 0 && (
              <p class="titles">
                {TIERS.filter((t) => s.titles[t.id]).map((t) => (
                  <span>
                    <Glyph icon={tierIcon(t.id)} size={16} /> {t.name} ×{s.titles[t.id]}
                  </span>
                ))}
              </p>
            )}
          </>
        ) : (
          <button class="primary small" onClick={() => setTab('play')}>
            Play your first game
          </button>
        )}
      </section>
      <PrStats log={profile.prLog} />
      {records.length > 0 && (
        <>
          <h3>Head to head</h3>
          <div class="records">
            {records.map(([id, [w, l]]) => (
              <div>
                <span>{botById(id).name}</span>
                <span class="rec-bar" aria-hidden="true">
                  <i style={{ transform: `scaleX(${w + l ? w / (w + l) : 0})` }} />
                </span>
                <span class="rec-score">
                  {w}–{l}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <button class="tile co-tile" onClick={openCoach}>
        <TileIcon icon={IconBulb} />
        <span class="tile-main">
          <strong>Coach's notes</strong>
          <small>{profile.blunders.length >= COACH_MIN ? 'Your three costliest habits, and how to fix them' : `Opens after about ${COACH_MIN} logged mistakes (${profile.blunders.length} so far)`}</small>
        </span>
        <span class="tile-side">Open ›</span>
      </button>

      <AccountGroup cloud={cloud} />

      <Group title="Playing">
        <Row title="Confirm my turn" hint="Tap Confirm to end your turn. You can undo until then.">
          <Switch on={profile.commit === 'confirm'} set={(v) => update((p) => ({ ...p, commit: v ? 'confirm' : 'auto' }))} />
        </Row>
        <Row title="Auto-finish races" hint="Once a race is decided, bears off the most checkers for you.">
          <Switch on={profile.autoFinish} set={(v) => update((p) => ({ ...p, autoFinish: v }))} />
        </Row>
        <Row title="Bear-off tray" as="div">
          <div class="set-seg" role="radiogroup" aria-label="Bear-off tray side" style="--n:2" data-i={profile.bearOff === 'right' ? 1 : 0}>
            {(['left', 'right'] as const).map((side) => (
              <button role="radio" aria-checked={profile.bearOff === side} class={profile.bearOff === side ? 'on' : ''} onClick={() => update((p) => ({ ...p, bearOff: side }))}>
                {side === 'left' ? 'Left' : 'Right'}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Text size" hint="Makes text larger across the whole app." as="div" stack>
          <div class="set-seg" role="radiogroup" aria-label="Text size" style="--n:3" data-i={Math.max(0, [100, 118, 136].indexOf(profile.textSize))}>
            {([[100, 'Normal'], [118, 'Large'], [136, 'Larger']] as const).map(([v, name]) => (
              <button role="radio" aria-checked={profile.textSize === v} class={profile.textSize === v ? 'on' : ''} onClick={() => update((p) => ({ ...p, textSize: v }))}>
                {name}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Game speed" hint="How fast the bot plays and the dice and checkers move." as="div" stack>
          <div class="set-seg" role="radiogroup" aria-label="Game speed" style={`--n:${SPEEDS.length}`} data-i={speedIndex}>
            {SPEEDS.map((s) => (
              <button role="radio" aria-checked={toSpeed(profile.gameSpeed) === s.id} class={toSpeed(profile.gameSpeed) === s.id ? 'on' : ''} onClick={() => update((p) => ({ ...p, gameSpeed: s.id }))}>
                {s.name}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Sound">
          <Switch on={profile.sound} set={(v) => update((p) => ({ ...p, sound: v }))} />
        </Row>
      </Group>

      <Group title="Hints and coaching">
        <Row title="Training tutor" hint="Warns before a play that loses this much or more.">
          <select class="set-select" value={String(profile.tutor)} onChange={(e) => update((p) => ({ ...p, tutor: Number((e.target as HTMLSelectElement).value) }))}>
            <option value="0.04">Doubtful +</option>
            <option value="0.08">Errors +</option>
            <option value="0.16">Blunders</option>
            <option value="0">Off</option>
          </select>
        </Row>
        <Row title="Competition mode" hint="Hides hints, ratings, win chance and the tutor while you play. The review shows everything after.">
          <Switch on={profile.competition} set={(v) => update((p) => ({ ...p, competition: v }))} />
        </Row>
        {profile.competition && (
          <Row sub title="Hide pip counts">
            <Switch on={profile.hidePips} set={(v) => update((p) => ({ ...p, hidePips: v }))} />
          </Row>
        )}
      </Group>

      <Group title="Analysis">
        <Row title="Match equity table" hint="Used to judge match-play decisions.">
          <select class="set-select" value={profile.met} onChange={(e) => update((p) => ({ ...p, met: (e.target as HTMLSelectElement).value as MetId }))}>
            {(Object.keys(MET_NAMES) as MetId[]).map((id) => (
              <option value={id}>{MET_NAMES[id]}</option>
            ))}
          </select>
        </Row>
      </Group>

      <Group title="Privacy">
        <Row
          title={cloud.enabled ? 'Share usage' : 'Share anonymous usage'}
          hint={cloud.enabled ? 'Which modes you play and whether you win. Linked to your account while you are signed in.' : 'Which modes you play and whether you win. No name, no email.'}
        >
          <Switch
            on={share}
            set={(on) => {
              setConsent(on, { games: s.games, wins: s.wins, gammons: s.gammons, titles: Object.values(s.titles).reduce((a, b) => a + b, 0) });
              setShare(on);
            }}
          />
        </Row>
      </Group>

      <Group title="Backup">
        <Row title="Backup code" hint="Progress lives on this phone. A backup code lets you restore it if the app's data gets cleared." as="div" stack>
          <button class="secondary small" onClick={copy}>
            Copy backup code
          </button>
        </Row>
        <Row title="Restore" hint="Paste a backup code to replace the progress on this phone." as="div" stack>
          <textarea placeholder="Paste a backup code to restore" aria-label="Backup code" value={code} onInput={(e) => setCode((e.target as HTMLTextAreaElement).value)} />
          <button class="secondary small" onClick={restore} disabled={!code.trim()}>
            Restore
          </button>
        </Row>
      </Group>
      {msg && <p class="fine" role="status">{msg}</p>}

      <Group title="Danger zone" tone="danger">
        <Row title="Reset progress" hint="Erases everything on this phone and starts over with 1,000 coins. This cannot be undone." as="div" stack>
          <button class="danger small" onClick={() => setResetAsk(true)}>
            Reset progress
          </button>
        </Row>
      </Group>
      {pendingRestore && (
        <Ask
          icon={IconClipboard}
          title="Restore backup?"
          body={`Replace your progress with this backup (${fmt(pendingRestore.coins)} coins)?`}
          ok="Restore"
          onOk={() => applyRestore(pendingRestore)}
          onCancel={() => setPendingRestore(null)}
        />
      )}
      {resetAsk && (
        <Ask
          icon={IconAlert}
          title="Reset progress?"
          body="Erase all progress and start over with 1,000 coins? This cannot be undone."
          ok="Erase and start over"
          danger
          onOk={() => {
            setResetAsk(false);
            update(() => newProfile());
          }}
          onCancel={() => setResetAsk(false)}
        />
      )}

      <h3>About</h3>
      <p class="fine">
        Shesh Besh Tour v{pkg.version}. Analysis engine: a port of{' '}
        <a href="https://www.gnubg.org" target="_blank" rel="noopener">GNU Backgammon</a> (gnubg.org), © the GNU Backgammon authors.
      </p>
      <p class="fine">
        This app is free software under the GNU GPL v3 or later; no warranty.{' '}
        <a href={REPO} target="_blank" rel="noopener">Source code</a> ·{' '}
        <a href={`${REPO}/blob/main/COPYING`} target="_blank" rel="noopener">Licence</a>
      </p>
    </>
  );
}

/** A titled card of settings rows. */
function Group({ title, tone, children }: { title?: string; tone?: 'danger'; children: ComponentChildren }) {
  return (
    <>
      {title && <h3 class={tone === 'danger' ? 'danger-title' : undefined}>{title}</h3>}
      <div class={`set-group${tone ? ` ${tone}` : ''}`}>{children}</div>
    </>
  );
}

/** One setting: a title, an optional line of explanation, and its control on the right. A label, so tapping anywhere on the row flips its switch. */
function Row({ title, hint, sub, as, stack, children }: { title: string; hint?: string; sub?: boolean; as?: 'div'; stack?: boolean; children: ComponentChildren }) {
  const Tag = as ?? 'label';
  return (
    <Tag class={`set-row${sub ? ' sub' : ''}${stack ? ' stack' : ''}`}>
      <span class="set-text">
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </Tag>
  );
}

const Switch = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <input type="checkbox" role="switch" class="switch" checked={on} onChange={(e) => set((e.target as HTMLInputElement).checked)} />
);
