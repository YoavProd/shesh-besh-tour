/** Pacing of the bot's turn, dice and checker animations. Normal is the original timing. */
export type GameSpeed = 'relaxed' | 'normal' | 'quick';

export const SPEEDS: { id: GameSpeed; name: string; factor: number }[] = [
  { id: 'relaxed', name: 'Relaxed', factor: 1.5 },
  { id: 'normal', name: 'Normal', factor: 1 },
  { id: 'quick', name: 'Quick', factor: 0.5 },
];

/** A known speed, or Normal for anything else (old saves, corrupt data). */
export const toSpeed = (v: unknown): GameSpeed => (SPEEDS.some((s) => s.id === v) ? (v as GameSpeed) : 'normal');

export const speedFactor = (speed: unknown): number => SPEEDS.find((s) => s.id === speed)?.factor ?? 1;

/** Scale a duration. Zero (no animation) stays zero; anything positive stays at least 1 ms. */
export function scaleMs(ms: number, speed: unknown): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.max(1, Math.round(ms * speedFactor(speed)));
}

/** A pause that lets the player read a message on screen: scaled like any other, but Quick never cuts it below one second (or below the original, if that was shorter). */
export function scaleReadMs(ms: number, speed: unknown): number {
  const scaled = scaleMs(ms, speed);
  return scaled >= ms ? scaled : Math.max(scaled, Math.min(Math.round(ms), 1000));
}
