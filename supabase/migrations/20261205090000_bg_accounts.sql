-- Shesh Besh Tour accounts: one cloud copy of each signed-in player's save, plus a player row for the data side.
-- Everything is prefixed bg_ because the project may be shared with other apps.
-- Safe to run twice.

-- ---------------------------------------------------------------- players
create table if not exists public.bg_players (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  app_version  text check (char_length(app_version) <= 20),
  platform     text check (platform in ('web', 'ios', 'android'))
);
alter table public.bg_players enable row level security;

drop policy if exists "bg_players read own" on public.bg_players;
create policy "bg_players read own" on public.bg_players
  for select to authenticated using (user_id = (select auth.uid()));
-- Writes go through bg_touch_player only.

-- ---------------------------------------------------------------- saves
-- The whole local profile (the same JSON as sbt.profile.v1 / a backup file), one row per player.
-- rev goes up by one on every write; clients send the rev they last saw (compare-and-set), so two
-- devices can never silently overwrite each other.
create table if not exists public.bg_saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null check (pg_column_size(data) < 2000000),
  schema_v   smallint not null default 1,
  rev        bigint not null default 1,
  device     text check (char_length(device) <= 64),
  updated_at timestamptz not null default now()
);
alter table public.bg_saves enable row level security;

drop policy if exists "bg_saves read own" on public.bg_saves;
create policy "bg_saves read own" on public.bg_saves
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "bg_saves insert own" on public.bg_saves;
create policy "bg_saves insert own" on public.bg_saves
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "bg_saves update own" on public.bg_saves;
create policy "bg_saves update own" on public.bg_saves
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Write the save. p_base_rev = the rev this device last saw (0 = "there is no cloud save yet",
-- -1 = "overwrite whatever is there", used only after the player chose this device's copy).
-- Returns the new rev, or null when the cloud copy changed since p_base_rev (the caller then re-reads).
create or replace function public.bg_put_save(p_data jsonb, p_base_rev bigint, p_device text default null)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_rev bigint;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  if p_base_rev = 0 then
    insert into public.bg_saves (user_id, data, device) values (uid, p_data, p_device)
    on conflict (user_id) do nothing
    returning rev into new_rev;
  elsif p_base_rev = -1 then
    insert into public.bg_saves (user_id, data, device) values (uid, p_data, p_device)
    on conflict (user_id) do update set data = excluded.data, device = excluded.device,
      rev = public.bg_saves.rev + 1, updated_at = now()
    returning rev into new_rev;
  else
    update public.bg_saves set data = p_data, device = p_device, rev = rev + 1, updated_at = now()
    where user_id = uid and rev = p_base_rev
    returning rev into new_rev;
  end if;
  return new_rev;
end;
$$;

-- Record that this player opened the app (creates the row on first sign-in).
create or replace function public.bg_touch_player(p_version text, p_platform text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.bg_players (user_id, app_version, platform)
  values (auth.uid(), left(p_version, 20), p_platform)
  on conflict (user_id) do update set last_seen_at = now(), app_version = excluded.app_version, platform = excluded.platform;
$$;

-- In-app account deletion (required by the App Store once there are accounts).
-- Deletes the auth user; bg_players, bg_saves cascade, bg_events keep their rows with user_id cleared.
-- NOTE: in a project shared with another app this also deletes the person's account in that app.
create or replace function public.bg_delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- Table rights (row-level security above still limits every row to its owner). Explicit, because
-- whether new tables get API grants automatically depends on the project's settings.
revoke all on public.bg_saves, public.bg_players from anon;
grant select, insert, update on public.bg_saves to authenticated;
grant select on public.bg_players to authenticated;

revoke all on function public.bg_put_save(jsonb, bigint, text) from public, anon;
revoke all on function public.bg_touch_player(text, text) from public, anon;
revoke all on function public.bg_delete_account() from public, anon;
grant execute on function public.bg_put_save(jsonb, bigint, text) to authenticated;
grant execute on function public.bg_touch_player(text, text) to authenticated;
grant execute on function public.bg_delete_account() to authenticated;

-- ---------------------------------------------------------------- analytics link
-- Events from a signed-in player who agreed to share usage carry their user id. Anonymous events stay as they are.
alter table public.bg_events add column if not exists user_id uuid references auth.users (id) on delete set null;

drop policy if exists "bg_events insert only" on public.bg_events;
create policy "bg_events insert only" on public.bg_events
  for insert to anon with check (user_id is null);
drop policy if exists "bg_events insert signed in" on public.bg_events;
create policy "bg_events insert signed in" on public.bg_events
  for insert to authenticated with check (user_id is null or user_id = (select auth.uid()));

-- Today only anon may insert events; signed-in players send with their own token, so they need it too.
grant insert on public.bg_events to authenticated;

create index if not exists bg_events_user_id on public.bg_events (user_id) where user_id is not null;
