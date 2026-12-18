-- The Table: allow its usage events in bg_events. Safe to run twice.
-- After applying, set TABLE_EVENTS_LIVE = true in src/analytics.ts (until then the client never sends them,
-- because one refused row would drop the whole batch).
alter table public.bg_events drop constraint if exists bg_events_name_check;
alter table public.bg_events add constraint bg_events_name_check check (name = any (array[
  'app_open', 'consent_on', 'game_start', 'game_end', 'hint_used', 'review_opened', 'champ_entered',
  'table_created', 'table_joined', 'daily_done', 'reveal_viewed', 'table_shared'
]));
