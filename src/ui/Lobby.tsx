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
import type { Level } from '../bots';
import { MET_NAMES, MetId } from '../engine/met';
import { sfx } from '../sound';
import { fmt } from './GameScreen';
import pkg from '../../package.json';
import {
  Glyph,
  IconBag,
  IconBook,
  IconChart,
  IconClipboard,
  IconCoin,
  IconDice,
  IconLock,
  IconMedal,
  IconPlay,
  IconTrophy,
  IconXCircle,
  IconComponent,
  levelIcon,
  tierIcon,
  venueIcon,
} from './icons';

/** A crest-ringed icon for a tile row. */
function TileIcon({ icon }: { icon: IconComponent }) {
  return (
    <span class="tile-icon">
      <Glyph icon={icon} size={24} />
    </span>
  );
}

const REPO = 'https://github.com/YoavProd/shesh-besh-tour';

export type Tab = 'play' | 'tour' | 'shop' | 'me';

interface LobbyProps {
  profile: Profile;
  update: (fn: (p: Profile) => Profile) => Profile;
  tab: Tab;
  setTab: (t: Tab) => void;
  startTable: (id: string) => string | null;
  startTraining: (level: Level) => void;
  startFromIds: (text: string) => string | null;
  reviewLast: () => void;
  resume: () => void;
  startChampMatch: () => void;
}

export function Lobby(props: LobbyProps) {
  const { profile, tab, setTab } = props;
  const tabs: [Tab, IconComponent, string][] = [
    ['play', IconDice, 'Play'],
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
          {fmt(profile.coins)}
        </div>
      </header>
      <main class="tab-body">
        {tab === 'play' && <PlayTab {...props} />}
        {tab === 'tour' && <TourTab {...props} />}
        {tab === 'shop' && <ShopTab {...props} />}
        {tab === 'me' && <MeTab {...props} />}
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
          vs {b.emoji} {b.name} · {where}
        </small>
      </span>
      <span class="tile-side">Go ›</span>
    </button>
  );
}

function PlayTab(props: LobbyProps) {
  const { profile, update, startTable, startTraining, startFromIds, reviewLast } = props;
  const [err, setErr] = useState<string | null>(null);
  const [training, setTraining] = useState(false);
  return (
    <>
      <ResumeBanner {...props} />
      <div class="segmented" role="tablist">
        <button role="tab" aria-selected={!training} class={training ? '' : 'on'} onClick={() => setTraining(false)}>
          <IconCoin size={16} /> Competitive
        </button>
        <button role="tab" aria-selected={training} class={training ? 'on' : ''} onClick={() => setTraining(true)}>
          <IconBook size={16} /> Training
        </button>
      </div>
      {training ? (
        <>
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
        return (
          <button class={`tile venue${open ? '' : ' locked'}`} disabled={!open || !!profile.game} onClick={() => setErr(startTable(t.id))}>
            <TileIcon icon={venueIcon(t.id)} />
            <span class="tile-main">
              <strong>{t.name}</strong>
              <small>
                {fmt(t.stake)} coins per point · {LEVEL_NAMES[t.level]} opponents
              </small>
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
      <p class="fine">
        Each game is worth points: 1 for a win, 2 for a gammon, 3 for a backgammon, multiplied by the doubling cube. You win or lose the
        table's stake per point. Reach the coin total shown to unlock a table.
      </p>
    </>
  );
}

const ROUND_NAMES = ['Quarter-finals', 'Semi-finals', 'Final'];

function TourTab(props: LobbyProps) {
  const { profile, update, startChampMatch } = props;
  const c = profile.champ;
  const name = (id: string) => (id === 'you' ? '🙂 You' : `${botById(id).emoji} ${botById(id).name}`);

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
                  <IconTrophy size={28} /> You are the champion!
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
        return (
          <button
            class={`tile venue${open ? '' : ' locked'}`}
            disabled={!open || !afford}
            onClick={() => {
              sfx('coin');
              update((p) => enterChamp(p, t));
            }}
          >
            <TileIcon icon={tierIcon(t.id)} />
            <span class="tile-main">
              <strong>{t.name}</strong>
              <small>
                Entry {fmt(t.fee)} · first to {t.length} · win {fmt(prizes(t).first)}
              </small>
              <small>{t.levels.map((l) => LEVEL_NAMES[l]).join(' & ')} field</small>
            </span>
            <span class="tile-side">
              {!open ? (
                <>
                  <IconLock size={16} />
                  Win {TIERS[i - 1].name}
                </>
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

function Swatch({ item }: { item: Item }) {
  const s = item.swatch;
  if (item.kind === 'board')
    return (
      <svg class="swatch" viewBox="0 0 60 40">
        <rect width="60" height="40" rx="5" fill={s[0]} />
        <rect x="4" y="4" width="52" height="32" rx="2" fill={s[1]} />
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <polygon points={`${6 + k * 8},4 ${14 + k * 8},4 ${10 + k * 8},18`} fill={k % 2 ? s[2] : s[3]} />
        ))}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <polygon points={`${6 + k * 8},36 ${14 + k * 8},36 ${10 + k * 8},22`} fill={k % 2 ? s[3] : s[2]} />
        ))}
      </svg>
    );
  if (item.kind === 'checkers')
    return (
      <svg class="swatch" viewBox="0 0 60 40">
        <circle cx="20" cy="20" r="13" fill={s[0]} class="swatch-edge" />
        <circle cx="40" cy="20" r="13" fill={s[1]} class="swatch-edge" />
      </svg>
    );
  return (
    <svg class="swatch" viewBox="0 0 60 40">
      <rect x="16" y="6" width="28" height="28" rx="6" fill={s[0]} class="swatch-edge" />
      {[[-1, -1], [0, 0], [1, 1]].map(([x, y]) => (
        <circle cx={30 + x * 8} cy={20 + y * 8} r="2.6" fill={s[1]} />
      ))}
    </svg>
  );
}

function ShopTab({ profile, update }: LobbyProps) {
  const groups: [ItemKind, string][] = [
    ['board', 'Boards'],
    ['checkers', 'Checkers'],
    ['dice', 'Dice'],
  ];
  return (
    <>
      {groups.map(([kind, title]) => (
        <>
          <h3>{title}</h3>
          <div class="shop-grid">
            {ITEMS.filter((i) => i.kind === kind).map((item) => {
              const owned = profile.owned.includes(item.id);
              const on = profile.equip[kind] === item.id;
              return (
                <div class={`shop-item${on ? ' on' : ''}`}>
                  <Swatch item={item} />
                  <strong>{item.name}</strong>
                  {owned ? (
                    <button
                      class={on ? 'secondary small' : 'primary small'}
                      disabled={on}
                      onClick={() => update((p) => ({ ...p, equip: { ...p.equip, [kind]: item.id } }))}
                    >
                      {on ? 'In use' : 'Use'}
                    </button>
                  ) : (
                    <button
                      class="primary small"
                      disabled={profile.coins < item.price}
                      onClick={() => {
                        sfx('coin');
                        update((p) => ({ ...p, coins: p.coins - item.price, owned: [...p.owned, item.id], equip: { ...p.equip, [kind]: item.id } }));
                      }}
                    >
                      <IconCoin size={14} /> {fmt(item.price)}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ))}
    </>
  );
}

function MeTab({ profile, update }: LobbyProps) {
  const s = profile.stats;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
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
    if (!p) return setMsg("That code doesn't look right.");
    if (confirm(`Replace your progress with this backup (${fmt(p.coins)} coins)?`)) {
      update(() => p);
      setCode('');
      setMsg('Restored!');
    }
  };

  return (
    <>
      <h3>Your record</h3>
      <div class="stats">
        <div>
          <strong>{s.games}</strong>games
        </div>
        <div>
          <strong>{s.games ? Math.round((100 * s.wins) / s.games) : 0}%</strong>won
        </div>
        <div>
          <strong>{s.gammons}</strong>gammons
        </div>
        <div>
          <strong>{fmt(s.biggestWin)}</strong>best pot
        </div>
      </div>
      {Object.keys(s.titles).length > 0 && (
        <p class="titles">
          {TIERS.filter((t) => s.titles[t.id]).map((t) => (
            <span>
              <Glyph icon={tierIcon(t.id)} size={16} /> {t.name} ×{s.titles[t.id]}
            </span>
          ))}
        </p>
      )}
      {records.length > 0 && (
        <div class="records">
          {records.map(([id, [w, l]]) => (
            <div>
              <span>
                {botById(id).emoji} {botById(id).name}
              </span>
              <span>
                {w}–{l}
              </span>
            </div>
          ))}
        </div>
      )}

      <h3>Settings</h3>
      <label class="toggle">
        <span>Sound</span>
        <input type="checkbox" checked={profile.sound} onChange={(e) => update((p) => ({ ...p, sound: (e.target as HTMLInputElement).checked }))} />
      </label>

      <label class="toggle">
        <span>Match equity table</span>
        <select value={profile.met} onChange={(e) => update((p) => ({ ...p, met: (e.target as HTMLSelectElement).value as MetId }))}>
          {(Object.keys(MET_NAMES) as MetId[]).map((id) => (
            <option value={id}>{MET_NAMES[id]}</option>
          ))}
        </select>
      </label>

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
