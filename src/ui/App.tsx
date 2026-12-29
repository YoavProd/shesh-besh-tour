import { speedFactor } from '../gameSpeed';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type GameSave, botById, BOTS, champOpponent, GameCtx, loadProfile, newGame, Profile, saveProfile, TABLES, tableBuyIn, tierById } from '../economy';
import type { Level } from '../bots';
import { parseIds } from '../engine/ids';
import { setSoundEnabled } from '../sound';
import { getConsent, setConsent, track } from '../analytics';
import { GameScreen } from './GameScreen';
import { Lobby, Tab } from './Lobby';
import { Review } from './Review';
import { Drill } from './Drill';
import { BlunderLog } from './BlunderLog';
import { Coach } from './Coach';
import { Lesson } from './Lesson';
import { PuzzleScreen } from './Puzzle';
import { useCloud } from './useCloud';
import { SignIn } from './SignIn';
import { SyncChoice } from './Account';
import { clearSharedFromUrl, loadShared, sharedIdFromUrl } from '../cloud/share';
import type { LastReview } from '../review';
import { carryHistory } from '../history';
import { isFresh } from '../cloud/sync';
import { PastGames } from './PastGames';
import type { TodayDice } from './Lobby';
import { TableHome } from './table/TableHome';
import { JoinTable } from './table/JoinTable';
import { RevealShow } from './table/RevealShow';
import { appLink, clearTableFromUrl, joinTable, loadSavedInvite, loadTableState, markPosted, markSeen, queuePlayed, newIdentity, newTableCode, recordPlayed, saveInvite, saveTableState, tableFromUrl, tableLink, type TableInvite } from '../table/store';
import { dailySeed, dayKey, houseFor } from '../table/daily';
import { getSeats, joinRemote, postResult } from '../table/api';
import { buildReveal } from '../table/reveal';
import { dayBefore, dayClosed, loadDailyGame, saveDailyGame, takeDaily } from '../table/slot';
import { shareOut } from '../table/invite';
import { replayStart } from '../table/replay';
import type { DailyResult, Reveal, RevealStatus, Split, TableIdentity, TableSeat, TableState } from '../table/types';

const BUSY = 'Finish your current game first.';
/** Who you are in a reveal when you sit at no table yet. */
const SOLO: TableIdentity = { playerId: 'me', name: 'You' };
const inviteText = (tableName: string) => `I saved you a seat at ${tableName || 'my table'}. Same dice for everyone today, one game, then we see who played them better:`;

const scoreOf = (r: DailyResult) => `${r.accuracy ?? '–'}${r.resigned ? ' (resigned)' : ''}`;

const WELCOMED = 'sbt.welcome';
/** A brand-new install: nothing saved yet (checked before the first save). */
const isFirstLaunch = () => {
  try {
    return localStorage.getItem('sbt.profile.v1') === null && localStorage.getItem(WELCOMED) === null;
  } catch {
    return false;
  }
};

export function App() {
  const [firstLaunch] = useState(isFirstLaunch);
  const ref = useRef<Profile>(null as unknown as Profile);
  if (!ref.current) ref.current = takeDaily(loadProfile());
  const [profile, setProfile] = useState(ref.current);
  // Opened from a shared-game link: show that game first (the player's own game, if any, waits in the lobby).
  const [sharedId] = useState(sharedIdFromUrl);
  const [shared, setShared] = useState<LastReview | null | undefined | 'offline'>(undefined); // undefined = loading
  // The Table: your tables and daily games on this device, and an invite link this page was opened from (handled once no game is in the way).
  const tableRef = useRef<TableState>(null as unknown as TableState);
  if (!tableRef.current) tableRef.current = loadTableState();
  const [tables, setTables] = useState(tableRef.current);
  const [invite, setInvite] = useState<TableInvite | null>(() => tableFromUrl());
  const sitsAt = (code: string) => tableRef.current.tables.find((t) => t.code === code);
  // An invite not taken yet ("Not now", or the app closed on the join card): kept on the device, a banner in the lobby reopens it.
  const [savedInvite, setSavedInvite] = useState<TableInvite | null>(() => {
    const s = invite ?? loadSavedInvite();
    return s && !sitsAt(s.code) ? s : null;
  });
  const keepInvite = (inv: TableInvite | null) => {
    saveInvite(inv);
    setSavedInvite(inv);
  };
  const [join, setJoin] = useState<{ mode: 'invite' | 'create'; name: string; by?: string }>(() => ({ mode: 'invite', name: invite?.name ?? '', by: invite?.by }));
  // The daily game and a "play it their way" replay live beside your saved game, never in its place.
  const [dailyAtStart] = useState(() => {
    const g = loadDailyGame();
    return g?.ctx.type === 'daily' && !tableRef.current.played[g.ctx.day] && !dayClosed(g.ctx.day) ? g : null;
  });
  const dailyRef = useRef(loadDailyGame());
  const replayRef = useRef<GameSave | null>(null);
  const [slot, setSlot] = useState<'main' | 'daily' | 'replay'>(!ref.current.game && dailyAtStart ? 'daily' : 'main');
  const [screen, setScreen] = useState<'lobby' | 'game' | 'review' | 'blunders' | 'drill' | 'lesson' | 'puzzle' | 'shared' | 'history' | 'coach' | 'table' | 'join' | 'reveal'>(
    sharedId ? 'shared' : invite ? (sitsAt(invite.code) ? 'table' : 'join') : ref.current.game || dailyAtStart ? 'game' : tableRef.current.tables.length ? 'table' : 'lobby',
  );
  const [tab, setTab] = useState<Tab>('play');
  const [gameKey, setGameKey] = useState(0);
  const [lessonId, setLessonId] = useState('');
  const [puzzleDay, setPuzzleDay] = useState('');
  // Coach's notes: where it was opened from (Back returns there), and the positions of a "Drill these N" in progress.
  const [coachFrom, setCoachFrom] = useState<'lobby' | 'blunders'>('lobby');
  const [drillIds, setDrillIds] = useState<string[] | null>(null);
  const [lessonFromCoach, setLessonFromCoach] = useState(false);
  const openCoach = (from: 'lobby' | 'blunders') => (setCoachFrom(from), setScreen('coach'));
  const [consent, setConsentState] = useState(getConsent());
  setSoundEnabled(profile.sound);
  const screenRef = useRef(screen);
  screenRef.current = screen;

  /** The cloud copy replaces this device's profile (never mid-game: it waits for the next pull). */
  const applyCloud = (p: Profile): boolean => {
    if (screenRef.current === 'game') return false;
    p = takeDaily(p);
    ref.current = { ...p, history: isFresh(p) ? [] : carryHistory(ref.current, p) }; // the cloud copy has no past games: keep this device's (a blank profile, as after signing out, starts clean)
    saveProfile(ref.current);
    setProfile(ref.current);
    return true;
  };
  const cloud = useCloud(() => ref.current, applyCloud);
  const [welcome, setWelcome] = useState(firstLaunch && cloud.enabled && !sharedId && !invite); // a friend's link (a shared game or a table) opens straight to it
  const dismissWelcome = () => {
    try {
      localStorage.setItem(WELCOMED, '1');
    } catch {
      /* fine: worst case it shows once more */
    }
    setWelcome(false);
    cloud.closeSignIn();
  };
  useEffect(() => {
    if (welcome) cloud.openSignIn(); // starts listening for the sign-in
  }, []);
  const fetchShared = () => {
    if (!sharedId) return;
    setShared(undefined);
    loadShared(sharedId).then(setShared, () => setShared('offline'));
  };
  useEffect(() => {
    if (!sharedId) return;
    fetchShared();
    track('review_opened', { source: 'link' });
  }, []);
  const closeShared = () => {
    clearSharedFromUrl();
    setScreen(invite ? openInvite(invite) : ref.current.game ? 'game' : 'lobby');
  };
  useEffect(() => {
    if (!cloud.account) return;
    if (welcome) dismissWelcome();
    // Signing in turns usage sharing on unless they already chose (the sign-in screen says so; Me › Privacy turns it off).
    if (getConsent() === null) answerConsent(true);
  }, [cloud.account]);

  /** Synchronous update: returns the new profile and saves it. */
  const update = (fn: (p: Profile) => Profile): Profile => {
    const before = ref.current;
    ref.current = fn(ref.current);
    saveProfile(ref.current);
    setProfile(ref.current);
    cloud.noteChange(!!before.game && !ref.current.game); // a finished game goes to the account right away
    return ref.current;
  };

  const play = (from: 'main' | 'daily' | 'replay' = 'main') => {
    setSlot(from);
    setGameKey((k) => k + 1);
    setScreen('game');
  };

  const [picked, setPicked] = useState<LastReview | null>(null); // a game opened from Past games
  const openReview = () => {
    setPicked(null);
    track('review_opened');
    setScreen('review');
  };

  const answerConsent = (on: boolean) => {
    const st = ref.current.stats;
    setConsent(on, { games: st.games, wins: st.wins, gammons: st.gammons, titles: Object.values(st.titles).reduce((a, b) => a + b, 0) });
    setConsentState(on ? 'on' : 'off');
  };

  const startTable = (tableId: string): string | null => {
    const t = TABLES.find((x) => x.id === tableId)!;
    if (ref.current.game) return BUSY;
    const len = ref.current.tableLength ?? 0;
    const need = tableBuyIn(t.stake, len);
    if (ref.current.coins < need) return `You need ${need} coins to ${len ? `play a ${len}-point match` : 'sit'} at this table.`;
    const pool = BOTS.filter((b) => b.level === t.level);
    const opp = pool[Math.floor(Math.random() * pool.length)];
    update((p) => ({ ...p, game: newGame({ type: 'table', id: t.id }, opp.id, len) }));
    track('game_start', { mode: 'table', level: t.level });
    play();
    return null;
  };

  const startTraining = (level: Level, seed?: string) => {
    if (ref.current.game) return setNotice(BUSY);
    const pool = BOTS.filter((b) => b.level === level);
    const opp = pool[Math.floor(Math.random() * pool.length)];
    update((p) => ({ ...p, game: newGame({ type: 'train', level }, opp.id, ref.current.trainLength, seed) }));
    track('game_start', { mode: 'train', level });
    play();
  };

  /** Training game from a pasted XGID or "PositionID:MatchID"; returns an error message, or null when started. */
  const startFromIds = (text: string): string | null => {
    if (ref.current.game) return BUSY;
    const s = parseIds(text);
    if (!s) return "Couldn't read that position. Paste an XGID or a Position ID:Match ID.";
    if (s.doubled) return "Can't load a position with an open double offer."; // shortcut: no mid-double state in GameSave, upgrade if asked
    const opp = BOTS.find((b) => b.level === 2)!; // shortcut: fixed Solid opponent, add a picker if wanted
    const g = { ...newGame({ type: 'train', level: 2 }, opp.id, s.match.length), match: s.match, cube: s.cube, pos: s.pos, toAct: s.onRoll, dice: s.onRoll === 0 ? s.dice : null, fresh: false };
    update((p) => ({ ...p, game: g }));
    track('game_start', { mode: 'train', level: 2 });
    play();
    return null;
  };

  /** Result card's Rematch: the same bot, mode and length as the game just played. */
  const rematch = (ctx: GameCtx, botId: string, length: number): string | null => {
    if (ref.current.game) return BUSY;
    if (ctx.type === 'champ') return 'A championship match is played from the bracket.';
    if (ctx.type === 'daily') return "Today's dice are played once a day.";
    if (ctx.type === 'table') {
      const t = TABLES.find((x) => x.id === ctx.id)!;
      const need = tableBuyIn(t.stake, length);
      if (ref.current.coins < need) return `You need ${need} coins to sit at this table.`;
    }
    update((p) => ({ ...p, game: newGame(ctx, botId, length) }));
    track('game_start', { mode: ctx.type, level: botById(botId).level, rematch: true });
    play();
    return null;
  };

  // "Drill misses" on the result card: only that game's (or match's) mistakes.
  const [drillGames, setDrillGames] = useState<number[] | undefined>();

  const startChampMatch = () => {
    const c = ref.current.champ!;
    if (!ref.current.game) {
      const opp = botById(champOpponent(c));
      update((p) => ({ ...p, game: newGame({ type: 'champ' }, opp.id, tierById(c.tier).length) }));
      track('game_start', { mode: 'champ', level: opp.level });
    }
    play();
  };

  // ---- The Table ------------------------------------------------------

  /** Synchronous update of the table state: returns it and saves it. */
  const updateTables = (fn: (s: TableState) => TableState): TableState => {
    tableRef.current = fn(tableRef.current);
    saveTableState(tableRef.current);
    setTables(tableRef.current);
    return tableRef.current;
  };
  const today = dayKey();
  const house = houseFor(today);
  const currentTable = tables.tables.find((t) => t.code === tables.current) ?? null;
  const [notice, setNotice] = useState<string | null>(null);

  /** Where an invite link leads: your table if you already sit there (made current), else the join screen. */
  function openInvite(inv: TableInvite): 'table' | 'join' {
    const t = sitsAt(inv.code);
    if (t) {
      updateTables((s) => joinTable(s, t));
      setInvite(null);
      if (loadSavedInvite()?.code === inv.code) keepInvite(null);
      return 'table';
    }
    setJoin({ mode: 'invite', name: inv.name, by: inv.by });
    return 'join';
  }
  useEffect(() => {
    if (!invite) return;
    clearTableFromUrl();
    if (screen === 'table') openInvite(invite); // already sitting there: just make it current
    else keepInvite(invite); // the address bar no longer has it: keep it until they sit down
  }, []);

  /** Post every finished daily game still waiting for a table (offline when it ended). One flush at a time. */
  const flushing = useRef<Promise<void>>(Promise.resolve());
  const flushPending = (): Promise<void> => {
    flushing.current = flushing.current.then(async () => {
      const me = tableRef.current.identity;
      if (!me) return;
      for (const [day, codes] of Object.entries(tableRef.current.pending)) {
        const r = tableRef.current.played[day];
        if (!r) continue;
        if (dayClosed(day)) {
          // The server only takes today and yesterday: stop retrying, and say so.
          for (const code of codes) updateTables((s) => markPosted(s, day, code));
          setNotice("An earlier day's game couldn't be sent to the table: that day has closed.");
          continue;
        }
        for (const code of codes) {
          try {
            await postResult(code, me, r);
            updateTables((s) => markPosted(s, day, code));
          } catch {
            /* offline: it stays pending for the next try */
          }
        }
      }
    });
    return flushing.current;
  };

  /** Today's game ended: keep it (once) and post it to your tables in the background. */
  const recordDaily = (r: DailyResult) => {
    if (tableRef.current.played[r.day]) return;
    updateTables((s) => recordPlayed(s, r));
    track('daily_done', { won: r.won, solo: tableRef.current.tables.length === 0 });
    void flushPending();
  };

  // The reveal: null while the table's games load.
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [revealStatus, setRevealStatus] = useState<RevealStatus>('ok');
  const revealing = useRef(false);
  const openReveal = async (r: DailyResult) => {
    if (revealing.current) return;
    revealing.current = true;
    setReveal(null);
    setScreen('reveal');
    await flushPending();
    const s = tableRef.current;
    const me = s.identity ?? SOLO;
    const code = s.identity ? s.current : null;
    let seats: TableSeat[] = [];
    let status: RevealStatus = code ? 'ok' : 'solo';
    if (code && s.identity) {
      try {
        seats = await getSeats(code, r.day, s.identity.playerId);
        if (s.pending[r.day]?.includes(code)) status = 'unposted';
        // Older than the server accepts, and not there: it never will be.
        else if (dayClosed(r.day) && !seats.some((x) => x.playerId === s.identity!.playerId && x.playedAt !== null)) status = 'closed';
      } catch {
        status = 'offline'; // still show your own game; the post waits in pending
      }
    }
    revealing.current = false;
    const built = buildReveal(me, r, seats);
    // Past days: today's members weren't necessarily at the table then.
    setReveal(r.day === today ? built : { ...built, waiting: [] });
    setRevealStatus(status);
    if (code && status === 'ok') updateTables((x) => markSeen(x, r.day, code, built.ranking.filter((row) => !row.you).map((row) => row.playerId)));
    track('reveal_viewed', { solo: !code, offline: status === 'offline' });
  };

  /** Play today's dice: resumes today's game, or opens the reveal once played. An earlier day's leftover is dropped. */
  const startDaily = () => {
    const mine = tableRef.current.played[today];
    if (mine) return void openReveal(mine);
    const g = dailyRef.current;
    if (g?.ctx.type === 'daily' && g.ctx.day === today) return play('daily');
    dailyRef.current = newGame({ type: 'daily', day: today }, house.id, 0, dailySeed(today));
    saveDailyGame(dailyRef.current);
    track('game_start', { mode: 'daily', level: house.level });
    play('daily');
  };

  /** GameScreen on a side slot: it sees that game as the profile's, and your saved game stays as it was. */
  const slotRef = slot === 'daily' ? dailyRef : replayRef;
  const updateSlot = (fn: (p: Profile) => Profile): Profile => {
    const out = fn({ ...ref.current, game: slotRef.current });
    slotRef.current = out.game;
    if (slot === 'daily') saveDailyGame(out.game);
    update(() => ({ ...out, game: ref.current.game }));
    return out;
  };

  /** Share a table's invite link. Called straight from the tap: the share sheet needs it. */
  const shareInvite = (code: string, name: string, from: 'create' | 'table') => {
    shareOut({ title: name || 'Shesh Besh', text: inviteText(name), url: tableLink(code, name, tableRef.current.identity?.name) })
      .then((how) => how !== 'cancelled' && track('table_shared', { from, how }))
      .catch(() => {});
  };
  const openJoin = (mode: 'invite' | 'create', name = '') => {
    setJoin({ mode, name });
    setScreen('join');
  };
  const joined = (myName: string, tableName: string) => {
    const s = tableRef.current;
    const me: TableIdentity = s.identity ? { ...s.identity, name: myName.trim().slice(0, 20) || s.identity.name } : newIdentity(myName);
    const code = join.mode === 'create' || !invite ? newTableCode() : invite.code;
    const create = join.mode === 'create' || !invite;
    updateTables((x) => queuePlayed(joinTable({ ...x, identity: me }, { code, name: tableName, joinedAt: Date.now() }), today, code));
    if (tableRef.current.pending[today]?.includes(code)) void flushPending(); // already played today: post it here too (that seats you)
    else joinRemote(code, me).catch(() => {}); // best effort: posting the day's game seats you too
    track(create ? 'table_created' : 'table_joined', { via: create ? 'create' : 'invite' });
    if (!create) keepInvite(null);
    setInvite(null);
    setScreen('table');
    if (create) shareInvite(code, tableName, 'create');
  };

  // Today's seats at the current table: pending posts go first, so your own game is in.
  const [seats, setSeats] = useState<TableSeat[] | 'loading' | 'offline'>('loading');
  const [yesterdaySeats, setYesterdaySeats] = useState<TableSeat[]>([]);
  const seatsReq = useRef(0);
  const loadSeats = async () => {
    const req = ++seatsReq.current;
    const s = tableRef.current;
    if (!s.current || !s.identity) return setSeats([]);
    setSeats('loading');
    setYesterdaySeats([]);
    await flushPending();
    const before = dayBefore(dayKey());
    if (tableRef.current.played[before])
      getSeats(s.current, before, s.identity.playerId).then(
        (got) => req === seatsReq.current && setYesterdaySeats(got),
        () => {}, // the card just doesn't show
      );
    try {
      const got = await getSeats(s.current, dayKey(), s.identity.playerId);
      if (req === seatsReq.current) setSeats(got);
    } catch {
      if (req === seatsReq.current) setSeats('offline');
    }
  };
  useEffect(() => {
    if (screen !== 'table') return;
    void loadSeats();
    const onShow = () => document.visibilityState === 'visible' && void loadSeats();
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [screen, tables.current]);

  /** Replay a split: a training game vs the day's House from the position after that side's choice. */
  const replaySplit = (split: Split, side: 'a' | 'b') => {
    const r = reveal;
    const opp = r ? houseFor(r.day) : house;
    const { pos, toAct, cube } = replayStart(split, side);
    const g = { ...newGame({ type: 'train', level: 3 }, opp.id, 0), pos, cube, toAct, dice: null, fresh: false };
    replayRef.current = g;
    track('game_start', { mode: 'train', level: 3, replay: true });
    play('replay');
  };

  /** Leaving a game: a waiting invite goes first; a daily game goes back to your table. */
  const afterGame = (): 'lobby' | 'table' | 'join' => {
    if (invite) return openInvite(invite);
    return slot !== 'main' && tableRef.current.tables.length ? 'table' : 'lobby';
  };

  const resumeDaily = dailyRef.current?.ctx.type === 'daily' && dailyRef.current.ctx.day === today;
  const yesterday = dayBefore(today);
  const mineBefore = tables.played[yesterday];
  const theirsBefore = yesterdaySeats.filter((s) => s.playerId !== tables.identity?.playerId && s.result);
  const yesterdayLine =
    mineBefore && theirsBefore.length
      ? [...theirsBefore.map((s) => `${s.name} ${scoreOf(s.result!)}`), `You ${scoreOf(mineBefore)}`].join(' · ')
      : null;
  const seenToday = tables.seen?.[`${today}|${tables.current}`];
  const news = seenToday && Array.isArray(seats) ? seats.filter((s) => s.playedAt !== null && s.playerId !== tables.identity?.playerId && !seenToday.includes(s.playerId)).map((s) => s.name) : [];

  const todayDice: TodayDice = {
    house: house.name,
    played: !!tables.played[today],
    resume: resumeDaily,
    atTable: tables.tables.length > 0,
    onPlay: startDaily,
    onTable: () => (tables.tables.length ? setScreen('table') : openJoin('create')),
  };

  useEffect(() => {
    document.documentElement.style.setProperty('--fs', String((profile.textSize ?? 100) / 100));
    // CSS can't compare a custom property, so layouts that change at large text read this instead.
    document.documentElement.toggleAttribute('data-large-text', (profile.textSize ?? 100) > 100);
  }, [profile.textSize]);
  useEffect(() => {
    document.documentElement.style.setProperty('--gspeed', String(speedFactor(profile.gameSpeed)));
  }, [profile.gameSpeed]);

  const theme = `app ${profile.equip.board} ${profile.equip.checkers} ${profile.equip.dice}`;

  return (
    <div class={theme}>
      {screen === 'lesson' ? (
        <Lesson
          key={lessonId}
          id={lessonId}
          profile={profile}
          update={update}
          onExit={() => {
            if (lessonFromCoach) return (setLessonFromCoach(false), setScreen('coach'));
            setTab('learn');
            setScreen('lobby');
          }}
          onOpen={setLessonId}
        />
      ) : screen === 'puzzle' ? (
        <PuzzleScreen
          key={puzzleDay}
          day={puzzleDay}
          profile={profile}
          update={update}
          onExit={() => {
            setTab('play');
            setScreen('lobby');
          }}
        />
      ) : screen === 'drill' ? (
        <Drill
          key={drillIds ? drillIds.join() : drillGames ? drillGames.join() : 'due'}
          profile={profile}
          update={update}
          games={drillGames}
          only={drillIds ?? undefined}
          onExit={() => (setScreen(drillIds ? 'coach' : 'lobby'), setDrillIds(null))}
        />
      ) : screen === 'blunders' ? (
        <BlunderLog profile={profile} onExit={() => setScreen('lobby')} onReviewLast={openReview} onCoach={() => openCoach('blunders')} />
      ) : screen === 'coach' ? (
        <Coach
          profile={profile}
          onExit={() => setScreen(coachFrom)}
          onDrill={(ids) => (setDrillGames(undefined), setDrillIds(ids), setScreen('drill'))}
          onLesson={(id) => (setLessonId(id), setLessonFromCoach(true), setScreen('lesson'))}
        />
      ) : screen === 'history' ? (
        <PastGames
          history={profile.history}
          onExit={() => setScreen('lobby')}
          onOpen={(lr) => {
            track('review_opened', { source: 'history' });
            setPicked(lr);
            setScreen('review');
          }}
          onClear={() => update((p) => ({ ...p, history: [] }))}
        />
      ) : screen === 'review' && (picked ?? profile.lastReview) ? (
        <Review lr={(picked ?? profile.lastReview)!} mirror={profile.bearOff === 'left'} onExit={() => setScreen(picked ? 'history' : 'lobby')} />
      ) : screen === 'shared' ? (
        shared && shared !== 'offline' ? (
          <Review lr={shared} mirror={profile.bearOff === 'left'} onExit={closeShared} shared />
        ) : (
          <div class="blog">
            <div class="bl-empty">
              <h2>{shared === undefined ? 'Opening the game…' : shared === 'offline' ? "Can't load this game" : 'Game not found'}</h2>
              {shared !== undefined && (
                <p>{shared === 'offline' ? 'Check your connection and try again.' : 'This link does not lead to a shared game. Ask for a new link.'}</p>
              )}
              {shared === 'offline' && (
                <button class="secondary" onClick={fetchShared}>
                  Try again
                </button>
              )}
              {shared !== undefined && (
                <button class="primary" onClick={closeShared}>
                  Go to the game
                </button>
              )}
            </div>
          </div>
        )
      ) : screen === 'join' ? (
        <JoinTable
          mode={join.mode}
          tableName={join.name}
          by={join.mode === 'invite' ? join.by : undefined}
          myName={tables.identity?.name ?? ''}
          onDone={joined}
          onCancel={() => {
            if (join.mode === 'invite' && invite) {
              // "Not now": the seat stays saved; the lobby's Play tab shows it.
              keepInvite(invite);
              setInvite(null);
              setTab('play');
              return setScreen('lobby');
            }
            setInvite(null);
            setScreen(tableRef.current.tables.length ? 'table' : 'lobby');
          }}
        />
      ) : screen === 'reveal' ? (
        reveal ? (
          <RevealShow
            reveal={reveal}
            tableName={currentTable?.name ?? ''}
            link={currentTable ? tableLink(currentTable.code, currentTable.name, tables.identity?.name) : appLink()}
            mirror={profile.bearOff === 'left'}
            status={revealStatus}
            past={reveal.day !== today}
            onRetry={() => {
              const mine = tableRef.current.played[reveal.day];
              if (mine) void openReveal(mine);
            }}
            onReplaySplit={replaySplit}
            onShared={() => track('table_shared', { from: 'reveal' })}
            onDone={() => setScreen(invite ? openInvite(invite) : 'table')}
          />
        ) : (
          <div class="blog">
            <div class="bl-empty">
              <h2>Opening the reveal…</h2>
            </div>
          </div>
        )
      ) : screen === 'table' ? (
        <TableHome
          table={currentTable}
          tables={tables.tables}
          myName={tables.identity?.name ?? ''}
          myId={tables.identity?.playerId ?? ''}
          today={today}
          house={house}
          seats={currentTable ? seats : []}
          playedToday={tables.played[today] ?? null}
          resume={resumeDaily}
          unsent={!!currentTable && !!tables.pending[today]?.includes(currentTable.code)}
          yesterday={yesterdayLine}
          onYesterday={() => mineBefore && void openReveal(mineBefore)}
          news={news}
          onPlay={startDaily}
          onReveal={() => {
            const mine = tableRef.current.played[today];
            if (mine) void openReveal(mine);
          }}
          onInvite={() => (currentTable ? shareInvite(currentTable.code, currentTable.name, 'table') : openJoin('create'))}
          onSwitchTable={(code) => updateTables((s) => ({ ...s, current: code }))}
          onNewTable={() => openJoin('create')}
          onMore={() => {
            setTab('play');
            setScreen('lobby');
          }}
          onRetry={() => void loadSeats()}
        />
      ) : screen === 'game' ? (
        <GameScreen
          key={gameKey}
          profile={slot === 'main' ? profile : { ...profile, game: slotRef.current }}
          update={slot === 'main' ? update : updateSlot}
          onExit={(t) => {
            if (t) setTab(t);
            setScreen(afterGame());
          }}
          onDailyEnd={recordDaily}
          onDailyDone={(r) => {
            recordDaily(r);
            void openReveal(r);
          }}
          onReview={openReview}
          onRematch={rematch}
          onDrill={(games) => {
            setDrillGames(games);
            setScreen('drill');
          }}
          onAgain={(id, seed) => {
            if (typeof id === 'number') return startTraining(id, seed);
            const err = startTable(id);
            if (err) {
              setTab('play');
              setScreen('lobby');
            }
          }}
        />
      ) : (
        <Lobby
          profile={profile}
          update={update}
          tab={tab}
          setTab={setTab}
          startTable={startTable}
          startTraining={startTraining}
          startFromIds={startFromIds}
          reviewLast={openReview}
          openLog={() => setScreen('blunders')}
          openHistory={() => setScreen('history')}
          openDrill={() => {
            setDrillGames(undefined);
            setScreen('drill');
          }}
          openCoach={() => openCoach('lobby')}
          openPuzzle={(day) => {
            setPuzzleDay(day);
            setScreen('puzzle');
          }}
          openLesson={(id) => {
            setLessonId(id);
            setScreen('lesson');
          }}
          resume={() => play()}
          startChampMatch={startChampMatch}
          cloud={cloud}
          today={todayDice}
          seat={
            savedInvite && !invite
              ? {
                  tableName: savedInvite.name,
                  onSit: () => {
                    setInvite(savedInvite);
                    setScreen(openInvite(savedInvite));
                  },
                }
              : undefined
          }
        />
      )}
      {notice && (
        <div class="overlay">
          <div class="card">
            <p>{notice}</p>
            <div class="row">
              <button class="secondary" onClick={() => setNotice(null)}>
                Not now
              </button>
              {profile.game && (
                <button class="primary" onClick={() => (setNotice(null), play())}>
                  Resume game
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {cloud.enabled && !cloud.account && (welcome || cloud.signInOpen) && <SignIn first={welcome} onGuest={dismissWelcome} />}
      {cloud.enabled && screen !== 'game' && <SyncChoice cloud={cloud} />}
      {/* Asked once, back in the lobby after the first finished game (tutorialDone flips on any game end). */}
      {consent === null && screen === 'lobby' && profile.tutorialDone && (
        <div class="overlay">
          <div class="card consent-card">
            <h2>Help improve the game?</h2>
            <p>
              {cloud.enabled
                ? "Share usage: which modes you play and whether you win, and nothing from your save beyond a few totals. If you're signed in, it's linked to your account."
                : 'Share anonymous usage: which modes you play and whether you win. No name, no email, nothing from your save beyond a few totals.'}{' '}
              Change it any time in Me → Settings.
            </p>
            <div class="row">
              <button class="secondary" onClick={() => answerConsent(false)}>
                No thanks
              </button>
              <button class="primary" onClick={() => answerConsent(true)}>
                Share anonymously
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
