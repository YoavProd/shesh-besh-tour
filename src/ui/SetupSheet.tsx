import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useState } from 'preact/hooks';
import type { Level } from '../bots';
import { LEVEL_NAMES, TABLE_LENGTHS, TABLES } from '../economy';
import { fmt } from './GameScreen';
import { levelIcon } from './icons';

export const LEVEL_BLURB = ['', 'Gentle, makes mistakes', 'Solid club player', 'Sharp and tactical', 'Looks ahead, rarely errs'];

/** A game set up from the lobby: a training level, or a competitive table. */
export type Setup = { kind: 'train'; level: Level } | { kind: 'table'; id: string };

/** "Single game", "1-point match", "5-point match". */
export const lengthLabel = (n: number) => (n === 0 ? 'Single game' : `${n}-point match`);

/** Start button text: training is free, tables name their stake. */
export function startLabel(kind: 'train' | 'table', length: number, stake = 0) {
  return kind === 'train' ? `Start ${lengthLabel(length).toLowerCase()}` : `Sit down · ${fmt(stake)} a point`;
}

/** The first table you have not unlocked yet, if any. */
export const nextTable = (unlocked: string[]) => TABLES.find((t) => !unlocked.includes(t.id));

type Props = {
  initial: Setup;
  coins: number;
  unlocked: string[];
  length: number;
  setLength: (n: number) => void;
  /** Competitive: 0 = a single game, otherwise a match to this many points. */
  tableLength: number;
  setTableLength: (n: number) => void;
  onStart: (s: Setup) => void;
  onClose: () => void;
  /** Shown under the stake on the Competitive side, e.g. the loan offer when you are out of coins. */
  extra?: ComponentChildren;
  busy?: boolean;
};

/** One setup screen (UX-19, UX-12): pick Training or Competitive, then the opponent or table; everything below follows the mode. */
export function SetupSheet(props: Props) {
  const [mode, setMode] = useState<'train' | 'table'>(props.initial.kind);
  const [level, setLevel] = useState<Level>(props.initial.kind === 'train' ? props.initial.level : 1);
  const [tableId, setTableId] = useState(
    props.initial.kind === 'table' ? props.initial.id : (TABLES.find((t) => props.unlocked.includes(t.id)) ?? TABLES[0]).id,
  );
  const table = TABLES.find((t) => t.id === tableId)!;
  const train = mode === 'train';
  const length = train ? props.length : 0;
  // Portalled to the lobby root so the sheet sits above the tab bar and keeps the app theme.
  return createPortal(
    <div class="overlay setup-overlay" onClick={props.onClose}>
      <div class="setup-sheet" role="dialog" aria-modal="true" aria-label="New game" onClick={(e) => e.stopPropagation()}>
        <div class="setup-grab" aria-hidden="true" />
        <h2 class="setup-title">New game</h2>

        <div class="setup-modes" role="radiogroup" aria-label="Mode">
          <button type="button" role="radio" aria-checked={train} class={`setup-mode${train ? ' on' : ''}`} onClick={() => setMode('train')}>
            <b>Training</b>
            <small>Free · any length · hints on</small>
          </button>
          <button type="button" role="radio" aria-checked={!train} class={`setup-mode${train ? '' : ' on'}`} onClick={() => setMode('table')}>
            <b>Competitive</b>
            <small>Play for coins · unlock tables</small>
          </button>
        </div>

        {/* Opponent / table and length. A plain pass-through in portrait; the right column in short landscape. */}
        <div class="setup-right">
        {train ? (
          <section>
            <div class="setup-lab">
              Opponent<em>{LEVEL_NAMES[level]}</em>
            </div>
            <div class="setup-bots" role="radiogroup" aria-label="Opponent">
              {([1, 2, 3, 4] as Level[]).map((l) => {
                const I = levelIcon(l);
                return (
                  <button type="button" role="radio" aria-checked={l === level} class={`setup-bot${l === level ? ' on' : ''}`} onClick={() => setLevel(l)}>
                    <i>
                      <I size={22} />
                    </i>
                    {LEVEL_NAMES[l]}
                  </button>
                );
              })}
            </div>
            <p class="setup-blurb">{LEVEL_BLURB[level]}</p>
          </section>
        ) : (
          <section>
            <div class="setup-lab">
              Table<em>{LEVEL_NAMES[table.level]} opponents</em>
            </div>
            <div class="setup-tables" role="radiogroup" aria-label="Table">
              {TABLES.map((t) => {
                const open = props.unlocked.includes(t.id);
                return (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={t.id === tableId}
                    disabled={!open}
                    class={`setup-table${t.id === tableId ? ' on' : ''}`}
                    onClick={() => setTableId(t.id)}
                  >
                    <b>{t.name}</b>
                    <small>{open ? `${fmt(t.stake)} a point` : `${fmt(Math.max(0, t.unlock - props.coins))} coins to go`}</small>
                  </button>
                );
              })}
            </div>
            <p class="setup-blurb">You win or lose the stake for each point, times the cube.</p>
          </section>
        )}

        {!train && (
          <section>
            <div class="setup-lab">
              Length<em>{props.tableLength ? `${props.tableLength}-point match` : 'Single game'}</em>
            </div>
            <div class="setup-lens" role="radiogroup" aria-label="Length">
              {TABLE_LENGTHS.map((n) => (
                <button type="button" role="radio" aria-checked={n === props.tableLength} class={`setup-len${n === props.tableLength ? ' on' : ''}`} onClick={() => props.setTableLength(n)}>
                  {n ? `${n} pts` : 'Single'}
                </button>
              ))}
            </div>
            {props.tableLength > 0 && (
              <p class="setup-blurb">
                Each game is settled as it ends. Win {props.tableLength} points first; at most {fmt(table.stake * props.tableLength)} coins change hands.
              </p>
            )}
          </section>
        )}

        {train && (
          <section>
            <label class="setup-lab" for="setup-len">
              Length<em>{lengthLabel(length)}</em>
            </label>
            <input
              id="setup-len"
              class="setup-range"
              type="range"
              min={0}
              max={25}
              step={1}
              value={length}
              style={`--p:${(length / 25) * 100}%`}
              aria-valuetext={lengthLabel(length)}
              onInput={(e) => props.setLength(Number((e.target as HTMLInputElement).value))}
            />
            <div class="setup-ticks" aria-hidden="true">
              <span>Single</span>
              <span>25</span>
            </div>
          </section>
        )}
        </div>

        <div class="setup-cost">
          {train ? (
            <span>
              <b class="free">Free</b>
              <small>Training never costs coins</small>
            </span>
          ) : (
            <>
              <span>
                <b>Stake</b>
                <small>Per point won or lost</small>
              </span>
              <span class="setup-coin">{fmt(table.stake)}</span>
            </>
          )}
        </div>
        {!train && props.extra && <div class="setup-extra">{props.extra}</div>}
        <div class="setup-foot">
          <button class="primary setup-start" disabled={props.busy} onClick={() => props.onStart(train ? { kind: 'train', level } : { kind: 'table', id: tableId })}>
            {startLabel(mode, length, table.stake)}
          </button>
        </div>
      </div>
    </div>,
    document.querySelector(".lobby") ?? document.body,
  );
}
