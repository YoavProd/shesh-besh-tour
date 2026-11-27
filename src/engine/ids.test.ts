import { describe, expect, it } from 'vitest';
import fixture from './ids.fixture.json';
import { decodeMatchId, decodePositionId, IdState, matchId, parseIds, positionId, xgid } from './ids';
import { initialPosition } from './board';

// Reference IDs captured from the real GNU Backgammon 1.08.003 (see fixture "source").
const cases = fixture.cases as unknown as { xgid: string; positionId: string; matchId: string; state: IdState }[];

describe('position strings vs gnubg', () => {
  it('knows the starting Position ID', () => expect(positionId(initialPosition(), 0)).toBe('4HPwATDgc/ABMA'));

  it(`encodes ${cases.length} positions exactly as gnubg shows them`, () => {
    for (const c of cases) {
      expect(positionId(c.state.pos, c.state.onRoll)).toBe(c.positionId);
      expect(matchId(c.state)).toBe(c.matchId);
      expect(xgid(c.state)).toBe(c.xgid);
    }
  });

  it('decodes every form back to the same state', () => {
    for (const c of cases) {
      expect(decodePositionId(c.positionId, c.state.onRoll)).toEqual(c.state.pos);
      const { pos: _, ...match } = c.state;
      expect(decodeMatchId(c.matchId)).toEqual(match);
      expect(parseIds(c.xgid)).toEqual(c.state);
      expect(parseIds(`${c.positionId}:${c.matchId}`)).toEqual(c.state);
    }
  });

  // Not checked against gnubg: its "set matchid" refuses a pending double.
  it('round-trips a pending double', () => {
    const s: IdState = { ...cases[0].state, onRoll: 1, dice: null, doubled: true, cube: { value: 2, owner: 0 } };
    expect(parseIds(xgid(s))).toEqual(s);
    expect(parseIds(`${positionId(s.pos, 1)}:${matchId(s)}`)).toEqual(s);
  });

  it('rejects garbage', () => {
    for (const bad of ['', 'hello', 'XGID=abc', '4HPwATDgc/ABMA', '4HPwATDgc/ABMA:short', 'XGID=-b----E-C---eE---c-e----B-:0:0:1:31:0:0:0:0']) expect(parseIds(bad)).toBeNull();
    // 16 checkers on one side
    expect(parseIds('XGID=-b----E-C---eE---c-e----B-:0:0:1:31:0:0:0:0:10'.replace('B-:', 'BA:'))).toBeNull();
  });
});
