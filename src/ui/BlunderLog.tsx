import { useMemo, useState } from 'preact/hooks';
import type { Move } from '../engine/board';
import { diceToUse } from '../engine/moves';
import { applyFilters, activeFilters, DEFAULT_FILTERS, Filters, kindOf, PHASE_LABEL, PHASES, SIZES, LogEntry } from '../blunderLog';
import { BOTS, LEVEL_NAMES, Profile } from '../economy';
import { brief, notate, pointsOf, TONE_LABEL, toneOf } from '../review';
import { Board } from './Board';
import { IconChevronLeft, IconChevronRight } from './icons';
import { WhyDetails } from './WhyCard';
import { deliver, exportFileName, toCsv, toXgidList } from '../blunderExport';

const noop = () => {};
const minus = (x: number) => `−${x.toFixed(3)}`;
const show = (mv: Move[]) => brief([...mv].sort((a, b) => b.from - a.from || b.to - a.to));

/** One line naming the decision: the played and best plays, or the cube label. */
const title = (l: LogEntry) => (l.entry.kind === 'cube' ? (l.entry.label ?? 'Cube decision') : `${notate(l.entry.played)} · best ${notate(l.entry.best)}`);

const toggle = <T,>(xs: T[], x: T): T[] => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

type Sheet = 'none' | 'filters' | 'list';

/** The blunder log: the board is the screen; filters and the list are sheets over its lower half. */
export function BlunderLog({ profile, onExit, onReviewLast }: { profile: Profile; onExit: () => void; onReviewLast: () => void }) {
  const [f, setF] = useState<Filters>(DEFAULT_FILTERS);
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState<Sheet>('none');
  const all = profile.blunders;
  const list = useMemo(() => applyFilters(all, f), [all, f]);
  const i = Math.min(idx, Math.max(0, list.length - 1));
  const l = list[i];
  const filters = activeFilters(f);
  const change = (next: Filters) => (setF(next), setIdx(0));
  const [exported, setExported] = useState('');
  /** Exports what the filters show, worst first (DI-9). Local only: share sheet or a download. */
  const exportAs = async (kind: 'csv' | 'xgid') => {
    const name = exportFileName(kind === 'csv' ? 'csv' : 'txt');
    const r = await deliver(kind === 'csv' ? toCsv(list) : toXgidList(list), name, kind === 'csv' ? 'text/csv' : 'text/plain');
    setExported(r === 'cancelled' ? '' : r === 'shared' ? `Shared ${name}` : `Saved ${name}`);
  };

  const header = (
    <header class="topbar">
      <button class="icon" aria-label="Close blunder log" onClick={onExit}>
        <IconChevronLeft size={22} />
      </button>
      <div class="ctx">{l ? `Mistake ${i + 1} of ${list.length}` : 'Blunder log'}</div>
      {all.length > 0 && (
        <>
          <button class="bl-tool" aria-expanded={sheet === 'list'} onClick={() => setSheet(sheet === 'list' ? 'none' : 'list')}>
            List
          </button>
          <button class={`bl-tool${filters ? ' on' : ''}`} aria-expanded={sheet === 'filters'} onClick={() => setSheet(sheet === 'filters' ? 'none' : 'filters')}>
            Filters{filters ? ` · ${filters}` : ''}
          </button>
        </>
      )}
    </header>
  );

  if (!all.length)
    return (
      <div class="blog">
        {header}
        <div class="bl-empty">
          <h2>Start your log</h2>
          <p>Finish a training game and every mistake you make lands here, with the board as it was and the better play.</p>
          <button class="primary" onClick={profile.lastReview ? onReviewLast : onExit}>
            {profile.lastReview ? 'Review last game' : 'Play a training game'}
          </button>
        </div>
      </div>
    );

  if (!l)
    return (
      <div class="blog">
        {header}
        {sheet === 'filters' ? (
          <FilterSheet f={f} change={change} close={() => setSheet('none')} count={0} />
        ) : (
          <div class="bl-empty">
            <h2>Nothing matches</h2>
            <p>No mistakes fit these filters. The log has {all.length} in total.</p>
            <button class="primary" onClick={() => change(DEFAULT_FILTERS)}>
              Reset filters
            </button>
          </div>
        )}
      </div>
    );

  const e = l.entry;
  const m = e.kind === 'cube' ? null : e;
  const tone = toneOf(e.loss);
  const values = m ? diceToUse(m.dice) : [];
  const botName = BOTS.find((b) => b.id === l.botId)?.name ?? 'a bot';
  const seen = l.seenIn.length;

  return (
    <div class="blog">
      {header}
      <div class={`boardwrap bl-board${sheet === 'none' ? '' : ' shrunk'}`}>
        <Board
          mirror={profile.bearOff === 'left'}
          pos={e.start}
          movable={[]}
          selected={null}
          dests={[]}
          dice={m ? { owner: 0, values, used: values.map(() => false), still: true } : null}
          cube={e.kind === 'cube' ? e.cube : { value: 1, owner: null }}
          flight={null}
          plays={m ? [{ start: e.start, moves: m.best, kind: 'best' as const }, { start: e.start, moves: m.played, kind: 'played' as const }] : []}
          marks={m ? pointsOf(m.best) : []}
          onTap={noop}
          onDragStart={noop}
          onDrop={noop}
        />
      </div>

      {sheet === 'filters' ? (
        <FilterSheet f={f} change={change} close={() => setSheet('none')} count={list.length} />
      ) : sheet === 'list' ? (
        <section class="bl-sheet" aria-label="All mistakes">
          <div class="bl-sheet-head">
            <strong>{list.length} mistakes</strong>
            <span class="fine">Worst first</span>
          </div>
          <div class="bl-export" role="group" aria-label="Export these mistakes">
            <span class="fine">{exported || `Export these ${list.length}`}</span>
            <button class="fchip" onClick={() => exportAs('csv')}>
              Spreadsheet (CSV)
            </button>
            <button class="fchip" onClick={() => exportAs('xgid')} title="One XGID per line, for GNU Backgammon, XG or AnkiGammon">
              XGID list
            </button>
          </div>
          <ol class="bl-list">
            {list.map((x, k) => (
              <li>
                <button class={k === i ? 'on' : ''} onClick={() => (setIdx(k), setSheet('none'))}>
                  <span class={`chip ${toneOf(x.entry.loss)}`}>
                    <i /> {minus(x.entry.loss)}
                  </span>
                  <span class="bl-what">
                    <b>{title(x)}</b>
                    <small>
                      {PHASE_LABEL[x.phase]} · vs {LEVEL_NAMES[x.level] || 'a bot'}
                      {x.seenIn.length > 1 ? ` · seen ${x.seenIn.length}×` : ''}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section class="bl-panel" aria-label="This mistake">
          {m ? (
            <>
              <p class={`verdict ${tone}`}>
                <b>You</b> <span class="mv">{show(m.played)}</span> <small>loses {m.loss.toFixed(3)}</small>
              </p>
              <p class="verdict best">
                <b>Best</b> <span class="mv">{show(m.best)}</span> <small>{m.why.replace(/^Why: /, '')}</small>
              </p>
              {m.more && m.more.length > 0 && (
                <details class="why-more">
                  <summary>{m.theme ? `${m.theme}: the numbers` : 'The numbers'}</summary>
                  <WhyDetails more={m.more} />
                </details>
              )}
            </>
          ) : (
            e.kind === 'cube' && (
              <>
              <p class={`verdict ${tone}`}>
                <b>{e.label ?? 'Cube decision'}</b> <small>loses {e.loss.toFixed(3)}</small> <small>{e.why}</small>
              </p>
              {e.more && e.more.length > 0 && (
                <details class="why-more">
                  <summary>{e.theme ? `${e.theme}: the numbers` : 'The numbers'}</summary>
                  <WhyDetails more={e.more} />
                </details>
              )}
              </>
            )
          )}
          <p class="bl-meta">
            <span class={`chip ${tone}`}>
              <i /> {TONE_LABEL[tone]}
            </span>
            {PHASE_LABEL[l.phase]} · {kindOf(e) === 'cube' ? 'Cube' : 'Checker'} · vs {botName}
            {seen > 1 ? ` · seen ${seen}×` : ''}
          </p>
        </section>
      )}

      {sheet === 'none' && (
        <nav class="actions bl-nav" aria-label="Mistake navigation">
          <button class="secondary" onClick={() => setIdx(Math.max(0, i - 1))} disabled={i === 0}>
            <IconChevronLeft size={16} />
            Prev
          </button>
          <button class="primary" onClick={() => setIdx(Math.min(list.length - 1, i + 1))} disabled={i === list.length - 1}>
            Next
            <IconChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}

function Group<T extends string | number>({ label, options, on, onToggle }: { label: string; options: [T, string][]; on: T[]; onToggle: (x: T) => void }) {
  return (
    <div class="bl-group" role="group" aria-label={label}>
      <span class="bl-glabel">{label}</span>
      <div class="bl-chips">
        {options.map(([v, text]) => (
          <button class={`fchip${on.includes(v) ? ' on' : ''}`} aria-pressed={on.includes(v)} onClick={() => onToggle(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function FilterSheet({ f, change, close, count }: { f: Filters; change: (f: Filters) => void; close: () => void; count: number }) {
  return (
    <section class="bl-sheet" aria-label="Filters">
      <div class="bl-sheet-head">
        <strong>Filters</strong>
        <span class="fine">{count} shown</span>
      </div>
      <Group label="Size" options={SIZES.map((t) => [t, TONE_LABEL[t]] as [typeof t, string])} on={f.sizes} onToggle={(t) => change({ ...f, sizes: toggle(f.sizes, t) })} />
      <Group label="Type" options={[['checker', 'Checker plays'], ['cube', 'Cube decisions']]} on={f.types} onToggle={(t) => change({ ...f, types: toggle(f.types, t) })} />
      <Group label="Phase" options={PHASES.map((p) => [p, PHASE_LABEL[p]] as [typeof p, string])} on={f.phases} onToggle={(p) => change({ ...f, phases: toggle(f.phases, p) })} />
      <Group label="Opponent" options={[1, 2, 3, 4].map((n) => [n, LEVEL_NAMES[n]] as [number, string])} on={f.levels} onToggle={(n) => change({ ...f, levels: toggle(f.levels, n) })} />
      <div class="actions">
        <button class="secondary" onClick={() => change(DEFAULT_FILTERS)}>
          Reset
        </button>
        <button class="primary" onClick={close}>
          Show {count}
        </button>
      </div>
    </section>
  );
}
