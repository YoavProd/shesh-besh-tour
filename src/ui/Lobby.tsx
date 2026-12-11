import { Fragment } from 'preact';
import { SPEEDS, toSpeed } from '../gameSpeed';
import type { ComponentChildren } from 'preact';
import { Tween } from './Tween';
import { AccountGroup } from './Account';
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
import { fmt } from './GameScreen';
import { LessonList } from './Lessons';
import pkg from '../../package.json';
import {
  Glyph,
  IconBag,
  IconBook,
  IconChart,
  IconCheck,
  IconClipboard,
  IconCoin,
  IconDice,
  IconLock,
  IconMedal,
  IconPlay,
  IconTarget,
  IconTrophy,
  IconXCircle,
  IconComponent,
  levelIcon,
  tierIcon,
  venueIcon,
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
  openLesson: (id: string) => void;
  resume: () => void;
  startChampMatch: () => void;
  cloud: Cloud;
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
  const where = ctx.type === 'table' ? TABLES.find((t) => t.id === ctx.id)!.name : ctx.type === 'train' ? 'Training' : 'Championship';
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

function PlayTab(props: LobbyProps) {
  const drillable = drillCount(props.profile.blunders);
  const dueCount = dueNow(props.profile.blunders, props.profile.drill, Date.now()).length;
  const { profile, update, startTable, startTraining, startFromIds, reviewLast, openLog, openHistory, openDrill } = props;
  const [err, setErr] = useState<string | null>(null);
  const [training, setTraining] = useState(false);
  return (
    <>
      <ResumeBanner {...props} />
      <div class={`segmented${training ? ' is-training' : ''}`} role="tablist">
        <button role="tab" aria-selected={!training} class={training ? '' : 'on'} onClick={() => setTraining(false)}>
          <IconCoin size={16} /> Competitive
        </button>
        <button role="tab" aria-selected={training} class={training ? 'on' : ''} onClick={() => setTraining(true)}>
          <IconBook size={16} /> Training
        </button>
      </div>
        {profile.lastReview && (
          <button class="tile" onClick={reviewLast}>
            <TileIcon icon={IconChart} />
            <span class="tile-main">
              <strong>Review last game</strong>
              <small>vs {botById(profile.lastReview.botId).name} · {profile.lastReview.entries.length} moves rated</small>
            </span>
            <span class="tile-side">Open ›</span>
          </button>
        )}
        {profile.history.length > 0 && (
          <button class="tile" onClick={openHistory}>
            <TileIcon icon={IconChart} />
            <span class="tile-main">
              <strong>Past games</strong>
              <small>{profile.history.length} {profile.history.length === 1 ? 'game' : 'games'}</small>
            </span>
            <span class="tile-side">Open ›</span>
          </button>
        )}
        <button class="tile" onClick={openLog}>
          <TileIcon icon={IconBook} />
          <span class="tile-main">
            <strong>Blunder log</strong>
            <small>{profile.blunders.length ? `${profile.blunders.length} mistakes from your games` : 'Every mistake you make lands here'}</small>
          </span>
          <span class="tile-side">Open ›</span>
        </button>
      {training ? (
        <>
          <button class="tile" disabled={drillable < DRILL_MIN} onClick={openDrill}>
            <TileIcon icon={IconTarget} />
            <span class="tile-main">
              <strong>Drill your mistakes</strong>
              <small>{drillable < DRILL_MIN ? unlockText(drillable) : dueCount ? `${dueCount} due now` : 'All caught up'}</small>
            </span>
            <span class="tile-side">{drillable < DRILL_MIN ? <IconLock size={16} /> : 'Start ›'}</span>
          </button>
          <Group>
            <Row title="Match length" hint="Money game, or first to 1 to 25 points.">
              <select class="set-select" value={profile.trainLength} onChange={(e) => update((p) => ({ ...p, trainLength: Number((e.target as HTMLSelectElement).value) }))}>
                <option value="0">Money</option>
                {Array.from({ length: 25 }, (_, i) => i + 1).map((n) => (
                  <option value={n}>{n === 1 ? '1 point' : `${n} points`}</option>
                ))}
              </select>
            </Row>
          </Group>
          <p class="fine">Practice against any level. No coins at stake, free hints, and after every move GNU Backgammon tells you how good it was.</p>
          {([1, 2, 3, 4] as Level[]).map((lv) => (
            <button class="tile" disabled={!!profile.game} onClick={() => startTraining(lv)}>
              <TileIcon icon={levelIcon(lv)} />
              <span class="tile-main">
                <strong>{LEVEL_NAMES[lv]}</strong>
                <small>{['', 'Gentle, makes mistakes', 'Solid club player', 'Sharp and tactical', 'Looks ahead, rarely errs'][lv]}</small>
              </span>
              <span class="tile-side">Train ›</span>
            </button>
          ))}
          <button
            class="tile"
            disabled={!!profile.game}
            onClick={() => {
              const text = prompt('Paste an XGID, or a gnubg Position ID:Match ID');
              if (text) setErr(startFromIds(text));
            }}
          >
            <TileIcon icon={IconClipboard} />
            <span class="tile-main">
              <strong>Paste position</strong>
              <small>XGID or gnubg ID</small>
            </span>
            <span class="tile-side">Load ›</span>
          </button>
          {err && <p class="error">{err}</p>}
        </>
      ) : (
        <CompetitiveTables profile={profile} update={update} startTable={startTable} err={err} setErr={setErr} />
      )}
    </>
  );
}

function CompetitiveTables({ profile, update, startTable, err, setErr }: Pick<LobbyProps, 'profile' | 'update' | 'startTable'> & { err: string | null; setErr: (e: string | null) => void }) {
  return (
    <>
      {canLoan(profile) && (
        <div class="notice">
          <span>Out of coins? The house will spot you {LOAN}. Once a day.</span>
          <button
            class="primary small"
            onClick={() => {
              sfx('coin');
              update((p) => takeLoan(p));
            }}
          >
            Take {LOAN}
          </button>
        </div>
      )}
      <h3>Tables</h3>
      {TABLES.map((t) => {
        const open = profile.unlocked.includes(t.id);
        const next = !open && t.id === TABLES.find((x) => !profile.unlocked.includes(x.id))?.id;
        return (
          <button class={`tile venue${open ? '' : ' locked'}${next ? ' next' : ''}`} disabled={!open || !!profile.game} onClick={() => setErr(startTable(t.id))}>
            <TileIcon icon={venueIcon(t.id)} />
            <span class="tile-main">
              <strong>{t.name}</strong>
              <small>
                {fmt(t.stake)} coins per point · {LEVEL_NAMES[t.level]} opponents
              </small>
              {!open && <Meter ratio={profile.coins / t.unlock} label={`${next ? 'Next unlock · ' : ''}${fmt(t.unlock - profile.coins)} to go`} />}
            </span>
            <span class="tile-side">
              {open ? (
                'Play ›'
              ) : (
                <>
                  <IconLock size={16} />
                  {fmt(t.unlock)}
                </>
              )}
            </span>
          </button>
        );
      })}
      {err && <p class="error">{err}</p>}
      <details class="explain">
        <summary>How stakes work</summary>
        <ul>
          <li>A win scores 1 point, a gammon 2, a backgammon 3.</li>
          <li>The doubling cube multiplies those points.</li>
          <li>You win or lose the table's stake for each point.</li>
          <li>Reach the coin total shown to unlock a table.</li>
        </ul>
      </details>
    </>
  );
}

const ROUND_NAMES = ['Quarter-finals', 'Semi-finals', 'Final'];

function TourTab(props: LobbyProps) {
  const { profile, update, startChampMatch } = props;
  const c = profile.champ;
  const name = (id: string) => (id === 'you' ? 'You' : botById(id).name);

  if (c) {
    const tier = tierById(c.tier);
    const roundNo = c.rounds.length - 1;
    const blocked = !!profile.game && profile.game.ctx.type !== 'champ';
    return (
      <>
        <div class="champ-head">
          <TileIcon icon={tierIcon(tier.id)} />
          <div>
            <strong>{tier.name}</strong>
            <small>
              First to {tier.length} · prize {fmt(prizes(tier).first)}
            </small>
          </div>
        </div>
        {c.result === 'playing' ? (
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
            <button class="primary" onClick={() => update((p) => ({ ...p, champ: null }))}>
              Leave championship
            </button>
          </div>
        )}
        <div class="bracket">
          {c.rounds.slice(0, 3).map((r, ri) => (
            <section>
              <h4>{ROUND_NAMES[ri]}</h4>
              {pairs(r).map(([a, b]) => {
                const w = c.rounds[ri + 1];
                const cls = (id: string) => `${id === 'you' ? 'me ' : ''}${w ? (w.includes(id) ? 'won' : 'lost') : ''}`;
                return (
                  <div class="match">
                    <span class={cls(a)}>{name(a)}</span>
                    <span class="vs">vs</span>
                    <span class={cls(b)}>{name(b)}</span>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <ResumeBanner {...props} />
      <h3>Championships</h3>
      <p class="fine">8 players, knockout. Win the cup to unlock the next one. The winner takes 70% of the entry fees, the runner-up 30%.</p>
      {TIERS.map((t, i) => {
        const open = profile.unlocked.includes(t.id);
        const afford = profile.coins >= t.fee;
        const next = !open && t.id === TIERS.find((x) => !profile.unlocked.includes(x.id))?.id;
        return (
          <button
            class={`tile venue${open ? '' : ' locked'}${next ? ' next' : ''}`}
            disabled={!open || !afford}
            onClick={() => {
              sfx('coin');
              track('champ_entered', { tier: t.id });
              update((p) => enterChamp(p, t));
            }}
          >
            <TileIcon icon={tierIcon(t.id)} />
            <span class="tile-main">
              <strong>{t.name}</strong>
              <small>
                Entry {fmt(t.fee)} · first to {t.length} · win {fmt(prizes(t).first)}
              </small>
              <small>{open ? `${t.levels.map((l) => LEVEL_NAMES[l]).join(' & ')} field` : `Win the ${TIERS[i - 1].name} to unlock`}</small>
              {open && !afford && <Meter ratio={profile.coins / t.fee} label={`${fmt(t.fee - profile.coins)} more to enter`} />}
            </span>
            <span class="tile-side">
              {!open ? (
                <IconLock size={16} />
              ) : afford ? (
                'Enter ›'
              ) : (
                'Need coins'
              )}
            </span>
          </button>
        );
      })}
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
  const [confirming, setConfirming] = useState<string | null>(null); // the item waiting for "Confirm"
  const [fresh, setFresh] = useState<string | null>(null); // the item just bought or used: its card acknowledges it once
  const equip = (kind: ItemKind, id: string) => {
    setFresh(id);
    update((p) => ({ ...p, equip: { ...p.equip, [kind]: id } }));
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
                    ) : confirming === item.id ? (
                      <div class="shop-confirm" role="group" aria-label={`Confirm buying ${item.name}`}>
                        <button
                          class="price small"
                          onClick={() => {
                            sfx('coin');
                            setConfirming(null);
                            setFresh(item.id);
                            update((p) => ({ ...p, coins: p.coins - item.price, owned: [...p.owned, item.id], equip: { ...p.equip, [kind]: item.id } }));
                          }}
                        >
                          Confirm · {fmt(item.price)}
                        </button>
                        <button class="secondary small" onClick={() => setConfirming(null)}>
                          Cancel
                        </button>
                      </div>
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
    </>
  );
}

function MeTab({ profile, update, cloud, setTab }: LobbyProps) {
  const s = profile.stats;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [share, setShare] = useState(getConsent() === 'on');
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
    if (confirm(`Replace your progress with this backup (${fmt(p.coins)} coins)?`)) {
      update((cur) => ({ ...p, history: carryHistory(cur, p) })); // a backup has no past games: keep this device's
      setCode('');
      setMsg('Progress restored.');
    }
  };

  const pct = s.games ? Math.round((100 * s.wins) / s.games) : 0;
  const tours = Object.values(s.titles).reduce((a, b) => a + b, 0);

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
        <Row title="Text size" hint="Makes text larger across the whole app." as="div">
          <div class="set-seg" role="radiogroup" aria-label="Text size" style="--n:3" data-i={Math.max(0, [100, 118, 136].indexOf(profile.textSize))}>
            {([[100, 'Normal'], [118, 'Large'], [136, 'Larger']] as const).map(([v, name]) => (
              <button role="radio" aria-checked={profile.textSize === v} class={profile.textSize === v ? 'on' : ''} onClick={() => update((p) => ({ ...p, textSize: v }))}>
                {name}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Game speed" hint="How fast the bot plays and the dice and checkers move." as="div">
          <div class="set-seg" role="radiogroup" aria-label="Game speed">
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

      <h3>Backup</h3>
      <p class="fine">Progress lives on this phone. A backup code lets you restore it if the app's data gets cleared.</p>
      <div class="row">
        <button class="secondary" onClick={copy}>
          Copy backup code
        </button>
        <button class="secondary" onClick={restore} disabled={!code.trim()}>
          Restore
        </button>
      </div>
      <textarea placeholder="Paste a backup code to restore" value={code} onInput={(e) => setCode((e.target as HTMLTextAreaElement).value)} />
      {msg && <p class="fine">{msg}</p>}
      <button
        class="danger"
        onClick={() => {
          if (confirm('Erase all progress and start over with 1,000 coins? This cannot be undone.')) update(() => newProfile());
        }}
      >
        Reset progress
      </button>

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
function Group({ title, children }: { title?: string; children: ComponentChildren }) {
  return (
    <>
      {title && <h3>{title}</h3>}
      <div class="set-group">{children}</div>
    </>
  );
}

/** One setting: a title, an optional line of explanation, and its control on the right. A label, so tapping anywhere on the row flips its switch. */
function Row({ title, hint, sub, as, children }: { title: string; hint?: string; sub?: boolean; as?: 'div'; children: ComponentChildren }) {
  const Tag = as ?? 'label';
  return (
    <Tag class={`set-row${sub ? ' sub' : ''}`}>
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
