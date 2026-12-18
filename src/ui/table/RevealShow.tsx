/** The reveal: lineup, the split (VAR style), the blunder of the day, then the poster. */
import type { Reveal, Split } from '../../table/types';

export interface RevealShowProps {
  reveal: Reveal;
  tableName: string;
  /** The table's invite link, for the share message ('' when solo). */
  link: string;
  /** Board orientation preference (profile.bearOff === 'left'). */
  mirror: boolean;
  /** Replay my split: play on from the split position, with the other player's choice. */
  onReplaySplit: (split: Split, side: 'a' | 'b') => void;
  /** Share the poster/result to WhatsApp (or the system share sheet). */
  onShared: () => void;
  onDone: () => void;
}

export function RevealShow(props: RevealShowProps) {
  void props;
  return null;
}
