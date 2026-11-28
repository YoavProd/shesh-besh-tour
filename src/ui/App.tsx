import { useRef, useState } from 'preact/hooks';
import { botById, BOTS, champOpponent, loadProfile, newGame, Profile, saveProfile, TABLES, tierById } from '../economy';
import type { Level } from '../bots';
import { parseIds } from '../engine/ids';
import { setSoundEnabled } from '../sound';
import { GameScreen } from './GameScreen';
import { Lobby, Tab } from './Lobby';
import { Review } from './Review';
import { BlunderLog } from './BlunderLog';

const BUSY = 'Finish your current game first.';

export function App() {
  const ref = useRef<Profile>(loadProfile());
  const [profile, setProfile] = useState(ref.current);
  const [screen, setScreen] = useState<'lobby' | 'game' | 'review' | 'blunders'>(ref.current.game ? 'game' : 'lobby');
  const [tab, setTab] = useState<Tab>('play');
  const [gameKey, setGameKey] = useState(0);
  setSoundEnabled(profile.sound);

  /** Synchronous update: returns the new profile and saves it. */
  const update = (fn: (p: Profile) => Profile): Profile => {
    ref.current = fn(ref.current);
    saveProfile(ref.current);
    setProfile(ref.current);
    return ref.current;
  };

  const play = () => {
    setGameKey((k) => k + 1);
    setScreen('game');
  };

  const startTable = (tableId: string): string | null => {
    const t = TABLES.find((x) => x.id === tableId)!;
    if (ref.current.game) return BUSY;
    if (ref.current.coins < t.stake) return `You need ${t.stake} coins to sit at this table.`;
    const pool = BOTS.filter((b) => b.level === t.level);
    const opp = pool[Math.floor(Math.random() * pool.length)];
    update((p) => ({ ...p, game: newGame({ type: 'table', id: t.id }, opp.id, 0) }));
    play();
    return null;
  };

  const startTraining = (level: Level) => {
    if (ref.current.game) return;
    const pool = BOTS.filter((b) => b.level === level);
    const opp = pool[Math.floor(Math.random() * pool.length)];
    update((p) => ({ ...p, game: newGame({ type: 'train', level }, opp.id, 0) }));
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
    play();
    return null;
  };

  const startChampMatch = () => {
    const c = ref.current.champ!;
    if (!ref.current.game) {
      const opp = botById(champOpponent(c));
      update((p) => ({ ...p, game: newGame({ type: 'champ' }, opp.id, tierById(c.tier).length) }));
    }
    play();
  };

  const theme = `app ${profile.equip.board} ${profile.equip.checkers} ${profile.equip.dice}`;

  return (
    <div class={theme}>
      {screen === 'blunders' ? (
        <BlunderLog profile={profile} onExit={() => setScreen('lobby')} onReviewLast={() => setScreen('review')} />
      ) : screen === 'review' && profile.lastReview ? (
        <Review profile={profile} onExit={() => setScreen('lobby')} />
      ) : screen === 'game' ? (
        <GameScreen
          key={gameKey}
          profile={profile}
          update={update}
          onExit={(t) => {
            if (t) setTab(t);
            setScreen('lobby');
          }}
          onReview={() => setScreen('review')}
          onAgain={(id) => {
            if (typeof id === 'number') return startTraining(id);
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
          reviewLast={() => setScreen('review')}
          openLog={() => setScreen('blunders')}
          resume={play}
          startChampMatch={startChampMatch}
        />
      )}
    </div>
  );
}
