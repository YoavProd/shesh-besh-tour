-- Board photo scans (the scan-board edge function): one row per scan, only to enforce a weekly limit per player.
-- No policies: only the function (service role) reads or writes it.
create table if not exists public.bg_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists bg_scans_user_time on public.bg_scans (user_id, created_at desc);
alter table public.bg_scans enable row level security;
