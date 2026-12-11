import { describe, expect, it } from 'vitest';
import type { LogEntry } from './blunderLog';
import { DAY, DRILL_MIN, drillCount, dueNow, gameMisses, grade, newCard, nextDue, nextInterval } from './drill';

const NOW = 1_000_000_000_000;
const log = (id: string, loss: number) => ({ id, entry: { loss } }) as unknown as LogEntry;

describe('drill scheduling', () => {
  it('a new card grows with Good and Easy, and Again retries in minutes', () => {
    const c = newCard(NOW);
    expect(nextInterval(c, 'good')).toBe(2);
    expect(nextInterval(c, 'easy')).toBeGreaterThan(nextInterval(c, 'good'));
    const a = grade(c, 'again', NOW);
    expect(a.due - NOW).toBeLessThan(DAY);
    expect(a.lapses).toBe(1);
  });
  it('intervals keep growing on success and reset on a lapse', () => {
    let c = newCard(NOW);
    for (let i = 0; i < 4; i++) c = grade(c, 'good', c.due);
    expect(c.interval).toBeGreaterThan(5);
    expect(grade(c, 'again', c.due).reps).toBe(0);
  });
  it('lists new and due cards, hides the rest, worst first among equals', () => {
    const l = [log('a', 0.1), log('b', 0.3), log('c', 0.2), log('d', 0.01)];
    const deck = { c: { ...newCard(NOW), due: NOW + DAY }, a: { ...newCard(NOW), due: NOW - 1 } };
    expect(dueNow(l, deck, NOW).map((x) => x.id)).toEqual(['b', 'a']); // new b first (due 0), then a; c is later, d too small
    expect(nextDue(l, deck)).toBe(NOW - 1);
  });
  it('stays locked until there are enough drillable mistakes', () => {
    const few = Array.from({ length: DRILL_MIN - 1 }, (_, k) => log(`m${k}`, 0.2)).concat(log('small', 0.05));
    expect(drillCount(few)).toBe(DRILL_MIN - 1);
    expect(drillCount([...few, log('x', 0.3)])).toBe(DRILL_MIN);
  });
});

describe('gameMisses', () => {
  it('drills only the given games, worst first, ignoring the schedule and dropping small misses', () => {
    const e = (id: string, loss: number, seenIn: number[]) => ({ id, game: seenIn[0], seenIn, botId: 'x', level: 1, phase: 'midgame', entry: { kind: 'cube', loss } }) as unknown as LogEntry;
    const log = [e('a', 0.1, [1]), e('b', 0.3, [2, 5]), e('c', 0.05, [5]), e('d', 0.2, [3])];
    expect(gameMisses(log, [5, 1]).map((l) => l.id)).toEqual(['b', 'a']);
  });
});
