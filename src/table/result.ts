/** Your finished daily game, as it is kept on this device and posted to your tables. */
import { accuracy, type LastReview } from '../review';
import type { DailyResult, DayKey } from './types';

/** The day's result from the finished game's review (entries in the order they were rated: checker plays and cube decisions). */
export function dailyResultFrom(lr: LastReview, day: DayKey, houseId: string, resigned = false): DailyResult {
  return {
    v: 1,
    day,
    seed: lr.seed ?? '',
    houseId,
    won: lr.won,
    points: lr.points ?? (lr.won ? 1 : -1),
    accuracy: accuracy(lr.entries),
    ...(resigned ? { resigned: true } : {}),
    entries: lr.entries,
    at: lr.at,
  };
}
