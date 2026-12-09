-- Shared game reviews: a player shares the review of a finished game and gets a link anyone can open.
-- The table is reachable only through the two functions below: nobody can list or change shared games,
-- you can only create one and read one whose id you were given.
create table if not exists public.bg_shared_reviews (
  id text primary key,
  data jsonb not null,
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint bg_shared_reviews_size check (octet_length(data::text) < 1000000),
  -- coalesce: a missing field makes the test null, which a check would otherwise let through
  constraint bg_shared_reviews_shape check (coalesce(jsonb_typeof(data -> 'entries') = 'array' and jsonb_typeof(data -> 'botId') = 'string', false))
);
alter table public.bg_shared_reviews enable row level security;
revoke all on public.bg_shared_reviews from public, anon, authenticated;

-- Store a review and return its short id (10 letters and digits). Guests can share too; a signed-in sharer is remembered.
create or replace function public.bg_share_review(p_data jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  new_id text;
begin
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into new_id from generate_series(1, 10);
    begin
      insert into public.bg_shared_reviews (id, data, user_id) values (new_id, p_data, auth.uid());
      return new_id;
    exception when unique_violation then
      -- astronomically unlikely: pick another id
    end;
  end loop;
end;
$$;

-- Read one shared review by its id; null when there is no such link.
create or replace function public.bg_get_shared_review(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select data from public.bg_shared_reviews where id = p_id;
$$;

revoke all on function public.bg_share_review(jsonb) from public;
revoke all on function public.bg_get_shared_review(text) from public;
grant execute on function public.bg_share_review(jsonb) to anon, authenticated;
grant execute on function public.bg_get_shared_review(text) to anon, authenticated;
