import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadNets } from './gnubg';
import { initialPosition, Position } from './board';
import { positionId } from './ids';
import { engineBestAfter } from './luckEngine';
import { logLuck, rollLuck } from '../luck';

beforeAll(() => {
  const b = readFileSync('src/engine/gnubg-nets.bin');
  loadNets(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
});

describe('luck with the real engine', () => {
  it('rates strong opening rolls lucky and weak ones unlucky', () => {
    const f = engineBestAfter(positionId(initialPosition(), 0), 0, null);
    expect(rollLuck(f, [3, 1], true)).toBeGreaterThan(0.05);
    expect(rollLuck(f, [5, 4], true)).toBeLessThan(0);
  });

  it('a dance against a closed board costs nothing extra when every roll dances', () => {
    const points = new Array(24).fill(0);
    for (let i = 18; i < 24; i++) points[i] = -2;
    points[17] = -3;
    points[0] = 5;
    points[1] = 5;
    points[2] = 4;
    const pos: Position = { points, bar: [1, 0], off: [0, 0] };
    const f = engineBestAfter(positionId(pos, 0), 0, null);
    expect(rollLuck(f, [6, 6])).toBeCloseTo(0, 9);
  });

  it('measures a game-length log quickly', () => {
    const pid = positionId(initialPosition(), 0);
    const log = Array.from({ length: 60 }, (_, i) => ({ by: (i % 2) as 0 | 1, d: [1 + (i % 6), 1 + ((i * 5) % 6)] as [number, number], pid: positionId(initialPosition(), (i % 2) as 0 | 1) }));
    log[0].pid = pid;
    const t = performance.now();
    const out = logLuck(log, engineBestAfter);
    expect(out.every(Number.isFinite)).toBe(true);
    expect(performance.now() - t).toBeLessThan(10000);
    console.info('luck for 60 rolls:', Math.round(performance.now() - t), 'ms');
  });
});
