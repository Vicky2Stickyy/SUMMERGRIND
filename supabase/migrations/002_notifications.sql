-- ============================================================================
-- Arc 365 reminders — tables + row-level security
-- Run in Supabase: Dashboard → SQL Editor → paste → Run. Safe to re-run.
--
-- Who can touch what:
--   • push_subscriptions / notification_prefs / scheduled_pushes:
--     a signed-in user can only see and change their OWN rows (auth.uid()).
--   • notification_log: no client access at all (RLS on, no policies). Only the
--     `notify` Edge Function, which runs server-side with the service role, uses it.
-- ============================================================================

-- One row per device that allowed notifications.
create table if not exists public.push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  endpoint     text not null unique,
  p256dh       text not null,
  auth         text not null,
  created_at   timestamptz not null default now(),
  constraint push_endpoint_https check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  constraint push_keys_format    check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$' and auth ~ '^[A-Za-z0-9_-]{16,32}$')
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- One row per user: which reminders, when, in which time zone.
create table if not exists public.notification_prefs (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  enabled        boolean not null default true,
  tz             text    not null default 'UTC',
  morning_on     boolean not null default true,
  morning_time   time    not null default '07:30',
  sleep_on       boolean not null default true,
  sleep_time     time    not null default '09:00',
  streak_on      boolean not null default true,
  streak_time    time    not null default '20:30',
  timer_on       boolean not null default true,
  weekly_on      boolean not null default true,
  weekly_time    time    not null default '18:00',
  quiet_start    time    not null default '22:30',
  quiet_end      time    not null default '07:00',
  updated_at     timestamptz not null default now(),
  constraint prefs_tz_format check (tz ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$' and length(tz) <= 64)
);

-- One-off pushes the app asks for (quest timer reaching its target, test message).
create table if not exists public.scheduled_pushes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  send_at    timestamptz not null,
  title      text not null,
  body       text not null default '',
  quest_id   text,
  sent_at    timestamptz,
  created_at timestamptz not null default now(),
  constraint sched_kind      check (kind in ('timer', 'test')),
  constraint sched_text_len  check (length(title) between 1 and 80 and length(body) <= 160),
  constraint sched_quest_id  check (quest_id is null or quest_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  constraint sched_window    check (send_at <= created_at + interval '12 hours')
);
create index if not exists scheduled_pushes_due_idx on public.scheduled_pushes (send_at) where sent_at is null;

-- What was already sent, so each daily reminder goes out at most once per local day.
create table if not exists public.notification_log (
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  local_date date not null,
  sent_at    timestamptz not null default now(),
  primary key (user_id, kind, local_date)
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.push_subscriptions enable row level security;
alter table public.push_subscriptions force row level security;
alter table public.notification_prefs  enable row level security;
alter table public.notification_prefs  force row level security;
alter table public.scheduled_pushes    enable row level security;
alter table public.scheduled_pushes    force row level security;
alter table public.notification_log    enable row level security;   -- no policies: clients get nothing
alter table public.notification_log    force row level security;

drop policy if exists "push_subscriptions: owner select" on public.push_subscriptions;
drop policy if exists "push_subscriptions: owner insert" on public.push_subscriptions;
drop policy if exists "push_subscriptions: owner delete" on public.push_subscriptions;
create policy "push_subscriptions: owner select" on public.push_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
create policy "push_subscriptions: owner insert" on public.push_subscriptions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "push_subscriptions: owner delete" on public.push_subscriptions for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "notification_prefs: owner select" on public.notification_prefs;
drop policy if exists "notification_prefs: owner insert" on public.notification_prefs;
drop policy if exists "notification_prefs: owner update" on public.notification_prefs;
drop policy if exists "notification_prefs: owner delete" on public.notification_prefs;
create policy "notification_prefs: owner select" on public.notification_prefs for select to authenticated using ((select auth.uid()) = user_id);
create policy "notification_prefs: owner insert" on public.notification_prefs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "notification_prefs: owner update" on public.notification_prefs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "notification_prefs: owner delete" on public.notification_prefs for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "scheduled_pushes: owner select" on public.scheduled_pushes;
drop policy if exists "scheduled_pushes: owner insert" on public.scheduled_pushes;
drop policy if exists "scheduled_pushes: owner delete" on public.scheduled_pushes;
create policy "scheduled_pushes: owner select" on public.scheduled_pushes for select to authenticated using ((select auth.uid()) = user_id);
create policy "scheduled_pushes: owner insert" on public.scheduled_pushes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "scheduled_pushes: owner delete" on public.scheduled_pushes for delete to authenticated using ((select auth.uid()) = user_id);

-- Least-privilege column grants (blocks mass assignment of server-owned columns)
revoke all on public.push_subscriptions, public.notification_prefs, public.scheduled_pushes, public.notification_log from anon, authenticated;
grant select (id, endpoint, created_at)                      on public.push_subscriptions to authenticated;
grant insert (user_id, endpoint, p256dh, auth)                on public.push_subscriptions to authenticated;
grant delete                                                  on public.push_subscriptions to authenticated;
grant select, insert, delete                                  on public.notification_prefs to authenticated;
grant update (user_id, enabled, tz, morning_on, morning_time, sleep_on, sleep_time, streak_on, streak_time,
              timer_on, weekly_on, weekly_time, quiet_start, quiet_end) on public.notification_prefs to authenticated;
grant select (id, kind, send_at, sent_at)                     on public.scheduled_pushes to authenticated;
grant insert (user_id, kind, send_at, title, body, quest_id)  on public.scheduled_pushes to authenticated;
grant delete                                                  on public.scheduled_pushes to authenticated;

-- The `notify` Edge Function runs as service_role (server-side only). Newer projects don't
-- always grant it table access automatically, so grant exactly what it needs.
grant select, insert, update, delete on public.push_subscriptions, public.notification_prefs,
  public.scheduled_pushes, public.notification_log to service_role;
grant select on public.user_state to service_role;

-- Server-set timestamps; abuse limits enforced in the database.
create or replace function public.notification_prefs_touch() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin new.updated_at := now(); return new; end; $$;
drop trigger if exists notification_prefs_touch on public.notification_prefs;
create trigger notification_prefs_touch before insert or update on public.notification_prefs
  for each row execute function public.notification_prefs_touch();

-- security definer: the caller can't read these columns (by design), so the limit check
-- runs as the table owner. It only ever counts rows for new.user_id, which RLS has already
-- pinned to the caller.
create or replace function public.scheduled_pushes_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  new.sent_at := null;
  if new.send_at < now() - interval '1 minute' then new.send_at := now(); end if;
  if (select count(*) from public.scheduled_pushes where user_id = new.user_id and sent_at is null) >= 10 then
    raise exception 'too_many_pending' using errcode = 'P0001';
  end if;
  if new.kind = 'test' and exists (select 1 from public.scheduled_pushes
       where user_id = new.user_id and kind = 'test' and created_at > now() - interval '30 seconds') then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end; $$;
drop trigger if exists scheduled_pushes_guard on public.scheduled_pushes;
create trigger scheduled_pushes_guard before insert on public.scheduled_pushes
  for each row execute function public.scheduled_pushes_guard();

-- security definer: the caller can't read these columns (by design), so the limit check
-- runs as the table owner. It only ever counts rows for new.user_id, which RLS has already
-- pinned to the caller.
create or replace function public.push_subscriptions_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  if (select count(*) from public.push_subscriptions where user_id = new.user_id) >= 5 then
    raise exception 'too_many_devices' using errcode = 'P0001';
  end if;
  return new;
end; $$;
drop trigger if exists push_subscriptions_guard on public.push_subscriptions;
create trigger push_subscriptions_guard before insert on public.push_subscriptions
  for each row execute function public.push_subscriptions_guard();
revoke all on function public.scheduled_pushes_guard(), public.push_subscriptions_guard() from public, anon, authenticated;
