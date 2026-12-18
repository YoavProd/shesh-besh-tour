-- The Table (השולחן): a small group plays the same dice each day against the same House bot, then compares games.
-- A table is just a code (8 letters and digits) shared as a link; players are a random id kept on their device plus a name.
-- Both tables are reachable only through the three functions below. Safe to run twice.

create table if not exists public.bg_table_members (
  code text not null,
  player_id uuid not null,
  name text not null,
  joined_at timestamptz not null default now(),
  primary key (code, player_id),
  constraint bg_table_members_code check (code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]{8}$'),
  constraint bg_table_members_name check (char_length(name) between 1 and 20)
);

create table if not exists public.bg_table_results (
  code text not null,
  day date not null,
  player_id uuid not null,
  name text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (code, day, player_id),
  constraint bg_table_results_code check (code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]{8}$'),
  constraint bg_table_results_size check (octet_length(data::text) < 500000)
);

alter table public.bg_table_members enable row level security;
alter table public.bg_table_results enable row level security;
revoke all on public.bg_table_members from public, anon, authenticated;
revoke all on public.bg_table_results from public, anon, authenticated;

-- Shared input checks; raises on bad input.
create or replace function public.bg_table_check(p_code text, p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  n text := btrim(coalesce(p_name, ''));
begin
  if p_code is null or p_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]{8}$' then
    raise exception 'bad table code';
  end if;
  if char_length(n) < 1 or char_length(n) > 20 then
    raise exception 'bad name';
  end if;
  return n;
end;
$$;

-- Sit at a table, or rename yourself there. Idempotent.
create or replace function public.bg_table_join(p_code text, p_player uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n text := public.bg_table_check(p_code, p_name);
begin
  if p_player is null then raise exception 'bad player'; end if;
  insert into public.bg_table_members (code, player_id, name) values (p_code, p_player, n)
    on conflict (code, player_id) do update set name = excluded.name;
end;
$$;

-- Post the day's game to a table (joining it if needed). true = stored, false = this player had already posted that day.
create or replace function public.bg_table_post(p_code text, p_day date, p_player uuid, p_name text, p_data jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n text := public.bg_table_check(p_code, p_name);
  today date := (now() at time zone 'Asia/Jerusalem')::date;
  inserted int;
begin
  if p_player is null then raise exception 'bad player'; end if;
  if p_day is null or p_day < today - 1 or p_day > today + 1 then raise exception 'bad day'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) >= 500000 then raise exception 'bad data'; end if;
  if coalesce(p_data ->> 'day', '') <> to_char(p_day, 'YYYY-MM-DD') then raise exception 'day mismatch'; end if;

  insert into public.bg_table_members (code, player_id, name) values (p_code, p_player, n)
    on conflict (code, player_id) do update set name = excluded.name;
  insert into public.bg_table_results (code, day, player_id, name, data) values (p_code, p_day, p_player, n, p_data)
    on conflict (code, day, player_id) do nothing;
  get diagnostics inserted = row_count;
  return inserted > 0;
end;
$$;

-- The day at a table: every member with their result. Others' games stay sealed (data null) until p_player has posted
-- that day; your own game always comes back. A member's player_id is their only credential, so only the caller's own
-- row carries it: every other member gets a public id ('p_' + 16 hex of sha256(code:player_id)), stable per table,
-- that can't be turned back into the credential.
create or replace function public.bg_table_day(p_code text, p_day date, p_player uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select exists (
      select 1 from public.bg_table_results r where r.code = p_code and r.day = p_day and r.player_id = p_player
    ) as played
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'player_id', case when m.player_id = p_player then m.player_id::text
      else 'p_' || left(encode(pg_catalog.sha256(convert_to(m.code || ':' || m.player_id::text, 'UTF8')), 'hex'), 16) end,
    'name', m.name,
    'played_at', r.created_at,
    'data', case when r.player_id = p_player or (select played from me) then r.data end
  ) order by m.joined_at), '[]'::jsonb)
  from public.bg_table_members m
  left join public.bg_table_results r on r.code = m.code and r.player_id = m.player_id and r.day = p_day
  where m.code = p_code;
$$;

revoke all on function public.bg_table_check(text, text) from public, anon, authenticated;
revoke all on function public.bg_table_join(text, uuid, text) from public;
revoke all on function public.bg_table_post(text, date, uuid, text, jsonb) from public;
revoke all on function public.bg_table_day(text, date, uuid) from public;
grant execute on function public.bg_table_join(text, uuid, text) to anon, authenticated;
grant execute on function public.bg_table_post(text, date, uuid, text, jsonb) to anon, authenticated;
grant execute on function public.bg_table_day(text, date, uuid) to anon, authenticated;

-- ---- Measuring the first slice (run by hand in the SQL editor; not part of the migration) ----------------
--
-- 1) Invite conversion: of the players who joined a table after its first member (i.e. came in through a link),
--    the share who went on to post at least one daily game there.
--
--   with firsts as (
--     select code, min(joined_at) as first_join from public.bg_table_members group by code
--   ), invited as (
--     select m.code, m.player_id
--     from public.bg_table_members m join firsts f using (code)
--     where m.joined_at > f.first_join
--   )
--   select count(*) as invited,
--          count(*) filter (where exists (
--            select 1 from public.bg_table_results r where r.code = i.code and r.player_id = i.player_id)) as posted,
--          round(100.0 * count(*) filter (where exists (
--            select 1 from public.bg_table_results r where r.code = i.code and r.player_id = i.player_id))
--            / nullif(count(*), 0), 1) as pct
--   from invited i;
--
-- 2) Day-7 table return: of tables with at least 2 members, the share where at least 2 members posted
--    on at least 4 of days 2–8 after the table's first post (day 1 = the first post's day).
--
--   with tables as (
--     select code from public.bg_table_members group by code having count(*) >= 2
--   ), first_post as (
--     select code, min(day) as d1 from public.bg_table_results group by code
--   ), active as (
--     select r.code, r.player_id, count(distinct r.day) as days
--     from public.bg_table_results r join first_post f using (code)
--     where r.day between f.d1 + 1 and f.d1 + 7
--     group by r.code, r.player_id
--   ), returning_tables as (
--     select code from active where days >= 4 group by code having count(*) >= 2
--   )
--   select count(*) as tables,
--          count(*) filter (where code in (select code from returning_tables)) as returned,
--          round(100.0 * count(*) filter (where code in (select code from returning_tables)) / nullif(count(*), 0), 1) as pct
--   from tables;
--   -- Only tables whose first post is at least 8 days old can have returned yet: add
--   -- "where code in (select code from first_post where d1 <= (now() at time zone 'Asia/Jerusalem')::date - 8)" to compare like with like.
