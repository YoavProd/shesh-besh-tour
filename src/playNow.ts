import type { Level } from './bots';

const LEVELS: Level[] = [1, 2, 3, 4];

/** The level "Play now" starts: the last level the player trained against, else Rookie (1) for new players or a bad save. */
export function playNowLevel(lastTrainLevel: unknown): Level {
  return LEVELS.find((l) => l === lastTrainLevel) ?? 1;
}
