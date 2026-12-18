/** Home of The Table: "Today at the table". */
import type { Bot } from '../../economy';
import type { DailyResult, DayKey, TableRef, TableSeat } from '../../table/types';

export interface TableHomeProps {
  /** The table shown (null = you sit at no table yet: the solo path). */
  table: TableRef | null;
  /** Every table you sit at, for the switcher. */
  tables: TableRef[];
  myName: string;
  myId: string;
  today: DayKey;
  house: Bot;
  /** Today's seats at `table`; 'loading' while fetching, 'offline' when the fetch failed. Empty array with table null. */
  seats: TableSeat[] | 'loading' | 'offline';
  /** Your game today, once played. */
  playedToday: DailyResult | null;
  /** Primary action before playing: start today's daily game. */
  onPlay: () => void;
  /** Primary action after playing: open the reveal. */
  onReveal: () => void;
  /** Share the invite link for `table` (creates a table first when table is null). */
  onInvite: () => void;
  onSwitchTable: (code: string) => void;
  onNewTable: () => void;
  /** Leave to the regular lobby (bots, lessons, shop...). */
  onMore: () => void;
  onRetry: () => void;
}

export function TableHome(props: TableHomeProps) {
  void props;
  return null;
}
