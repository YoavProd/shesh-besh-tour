import { speedFactor } from '../gameSpeed';
import { useEffect, useRef, useState } from 'preact/hooks';
import { botById, BOTS, champOpponent, GameCtx, loadProfile, newGame, Profile, saveProfile, TABLES, tableBuyIn, tierById } from '../economy';
import type { Level } from '../bots';
import { parseIds } from '../engine/ids';
import type { Player, Position } from '../engine/board';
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
import { ScanBoard } from './ScanBoard';
import { useCloud } from './useCloud';
import { SignIn } from './SignIn';
import { SyncChoice } from './Account';
import { clearSharedFromUrl, loadShared, sharedIdFromUrl } from '../cloud/share';
import type { LastReview } from '../review';
import { carryHistory } from '../history';
import { isFresh } from '../cloud/sync';
import { PastGames } from './PastGames';

const BUSY = 'Finish your current game first.';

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
  const ref = useRef<Profile>(loadProfile());
  const [profile, setProfile] = useState(ref.current);
  // Opened from a shared-game link: show that game first (the player's own game, if any, waits in the lobby).
  const [sharedId] = useState(sharedIdFromUrl);
  const [shared, setShared] = useState<LastReview | null | undefined | 'offline'>(undefined); // undefined = loading
  const [screen, setScreen] = useState<'lobby' | 'game' | 'review' | 'blunders' | 'drill' | 'lesson' | 'puzzle' | 'shared' | 'history' | 'coach' | 'scan'>(sharedId ? 'shared' : ref.current.game ? 'game' : 'lobby');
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
    ref.current = { ...p, history: isFresh(p) ? [] : carryHistory(ref.current, p) }; // the cloud copy has no past games: keep this device's (a blank profile, as after signing out, starts clean)
    saveProfile(ref.current);
    setProfile(ref.current);
    return true;
  };
  const cloud = useCloud(() => ref.current, applyCloud);
  const [welcome, setWelcome] = useState(firstLaunch && cloud.enabled && !sharedId); // a friend's link opens straight to the game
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
    setScreen(ref.current.game ? 'game' : 'lobby');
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

  const play = () => {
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
    if (ref.current.game) return;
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
    if (s.doubled) return "Can't load a position with an open double offer.";
    const opp = BOTS.find((b) => b.level === 2)!;
    const g = { ...newGame({ type: 'train', level: 2 }, opp.id, s.match.length), match: s.match, cube: s.cube, pos: s.pos, toAct: s.onRoll, dice: s.onRoll === 0 ? s.dice : null, fresh: false };
    update((p) => ({ ...p, game: g }));
    track('game_start', { mode: 'train', level: 2 });
    play();
    return null;
  };

  /** Training game from a scanned board: your position, who rolls next, and the bot level you picked. */
  const startFromScan = (pos: Position, onRoll: Player, level: Level) => {
    if (ref.current.game) return;
    const pool = BOTS.filter((b) => b.level === level);
    const opp = pool[Math.floor(Math.random() * pool.length)];
    const g = { ...newGame({ type: 'train', level }, opp.id, ref.current.trainLength), pos, toAct: onRoll, dice: null, fresh: false };
    update((p) => ({ ...p, game: g }));
    track('game_start', { mode: 'train', level, scan: true });
    play();
  };

  /** Result card's Rematch: the same bot, mode and length as the game just played. */
  const rematch = (ctx: GameCtx, botId: string, length: number): string | null => {
    if (ref.current.game) return BUSY;
    if (ctx.type === 'champ') return 'A championship match is played from the bracket.';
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
      ) : screen === 'scan' ? (
        <ScanBoard
          signedIn={!!cloud.account}
          onSignIn={cloud.openSignIn}
          onExit={() => {
            setTab('play');
            setScreen('lobby');
          }}
          onPlay={startFromScan}
          onPaste={startFromIds}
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
      ) : screen === 'game' ? (
        <GameScreen
          key={gameKey}
          profile={profile}
          update={update}
          onExit={(t) => {
            if (t) setTab(t);
            setScreen('lobby');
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
          openScan={() => setScreen('scan')}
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
          resume={play}
          startChampMatch={startChampMatch}
          cloud={cloud}
        />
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
