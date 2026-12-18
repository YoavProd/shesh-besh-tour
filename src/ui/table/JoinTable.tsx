/** Sitting down: from an invite link, or creating a new table. Asks for your name the first time. */
export interface JoinTableProps {
  mode: 'invite' | 'create';
  /** Invite: the table's label from the link. Create: empty, the player names it. */
  tableName: string;
  /** Your saved name, prefilled ('' the first time). */
  myName: string;
  /** Create mode returns the table name typed; invite mode returns tableName unchanged. */
  onDone: (myName: string, tableName: string) => void;
  onCancel: () => void;
}

export function JoinTable(props: JoinTableProps) {
  void props;
  return null;
}
