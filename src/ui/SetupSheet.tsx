import { useState } from 'preact/hooks';
import type { Level } from '../bots';
import { LEVEL_NAMES, TABLES } from '../economy';
import { fmt } from './GameScreen';
import { levelIcon } from './icons';

export const LEVEL_BLURB = ['', 'Gentle, makes mistakes', 'Solid club player', 'Sharp and tactical', 'Looks ahead, rarely errs'];

/** "Money game", "1-point match", "5-point match". */
export const lengthLabel = (n: number) => (n === 0 ? 'Money game' : `${n}-point match`);

/** Start button text: training is free, tables name their stake. */
export function startLabel(kind: 'train' | 'table', length: number, stake = 0) {
  return kind === 'train' ? `Start ${lengthLabel(length).toLowerCase()}` : `Sit down · ${fmt(stake)} a point`;
}

type Props =
  | { kind: 'train'; level: Level; length: number; setLength: (n: number) => void; onStart: (level: Level) => void; onClose: () => void; busy?: boolean }
  | { kind: 'table'; tableId: string; onStart: () => void; onClose: () => void; busy?: boolean };

/** One-card game setup (UX-19): opponent, length and the cost line right above Start. Rules stay standard and are not asked. */
export function SetupSheet(props: Props) {
  const [level, setLevel] = useState<Level>(props.kind === 'train' ? props.level : 1);
  const table = props.kind === 'table' ? TABLES.find((t) => t.id === props.tableId)! : null;
  const lv = (table ? table.level : level) as Level;
  const length = props.kind === 'train' ? props.length : 0;
  const Icon = levelIcon(lv);
  return (
    <div class="overlay setup-overlay" onClick={props.onClose}>
      <div class="setup-sheet" role="dialog" aria-modal="true" aria-label={table ? table.name : 'Training game'} onClick={(e) => e.stopPropagation()}>
        <div class="setup-grab" aria-hidden="true" />
        <div class="setup-hd">
          <h2>{table ? table.name : 'Training'}</h2>
          <span>{table ? 'Money table' : 'Unrated · hints on'}</span>
        </div>

        <section>
          <div class="setup-lab">
            Opponent<em>{LEVEL_NAMES[lv]}</em>
          </div>
          {props.kind === 'train' ? (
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
          ) : (
            <div class="setup-fixed">
              <i>
                <Icon size={22} />
              </i>
              <span>
                {LEVEL_NAMES[lv]} opponents<small>{LEVEL_BLURB[lv]}</small>
              </span>
            </div>
          )}
          {props.kind === 'train' && <p class="setup-blurb">{LEVEL_BLURB[level]}</p>}
        </section>

        <section>
          <label class="setup-lab" for="setup-len">
            Length<em>{lengthLabel(length)}</em>
          </label>
          {props.kind === 'train' ? (
            <>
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
                <span>Money</span>
                <span>25</span>
              </div>
            </>
          ) : (
            <p class="setup-blurb">Single games, played for the stake per point.</p>
          )}
        </section>

        <div class="setup-cost">
          {table ? (
            <>
              <span>
                <b>Stake</b>
                <small>Per point won or lost, times the cube</small>
              </span>
              <span class="setup-coin">{fmt(table.stake)}</span>
            </>
          ) : (
            <>
              <span>
                <b class="free">Free</b>
                <small>Training never costs coins</small>
              </span>
            </>
          )}
        </div>
        <button class="primary setup-start" disabled={props.busy} onClick={() => (props.kind === 'train' ? props.onStart(level) : props.onStart())}>
          {startLabel(props.kind, length, table?.stake)}
        </button>
      </div>
    </div>
  );
}
