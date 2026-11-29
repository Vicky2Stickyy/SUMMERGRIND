-- ============================================================================
-- SummerGrind cloud sync — schema + row-level security
-- Run once in Supabase: Dashboard → SQL Editor → paste → Run.
-- Safe to re-run (idempotent).
--
-- Model: one row per user holding that user's app state as JSON.
-- The browser talks to this table directly with the PUBLIC anon key + the
-- user's own JWT. Everything below is what makes that safe:
--   1. RLS is enabled AND forced: no row is visible or writable unless a policy
--      allows it, and there are no allow-all / USING (true) policies.
--   2. Every policy is scoped to auth.uid() = user_id, so a user can only touch
--      their own row. The owner is derived from the verified JWT on the server,
--      never from anything the client says.
--   3. Column privileges: clients may only write `data` and `client_version`
--      (plus user_id on insert, which the policy forces to equal auth.uid()).
--      `updated_at` / `created_at` are set by the database.
--   4. CHECK constraints validate type and size server-side.
--   5. A trigger rate-limits writes per user.
-- ============================================================================

create table if not exists public.user_state (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  data           jsonb        not null,
  client_version text,
  created_at     timestamptz  not null default now(),
  updated_at     timestamptz  not null default now(),
  constraint user_state_data_is_object  check (jsonb_typeof(data) = 'object'),
  constraint user_state_data_size       check (pg_column_size(data) <= 1500000),   -- ~1.5 MB cap
  constraint user_state_version_format  check (client_version is null or client_version ~ '^[0-9]{1,3}(\.[0-9]{1,3}){0,2}$')
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.user_state enable row level security;
alter table public.user_state force row level security;

drop policy if exists "user_state: owner can read"   on public.user_state;
drop policy if exists "user_state: owner can insert" on public.user_state;
drop policy if exists "user_state: owner can update" on public.user_state;
drop policy if exists "user_state: owner can delete" on public.user_state;

create policy "user_state: owner can read" on public.user_state
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_state: owner can insert" on public.user_state
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_state: owner can update" on public.user_state
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_state: owner can delete" on public.user_state
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Least-privilege grants (blocks mass assignment of server-owned columns)
-- ---------------------------------------------------------------------------
revoke all on public.user_state from anon, authenticated;
grant select (user_id, data, client_version, updated_at) on public.user_state to authenticated;
grant insert (user_id, data, client_version)             on public.user_state to authenticated;
grant update (user_id, data, client_version)             on public.user_state to authenticated;  -- user_id: needed by upsert; trigger + policy pin it to the owner
grant delete                                             on public.user_state to authenticated;

-- ---------------------------------------------------------------------------
-- Server-managed timestamps + per-user write rate limit
-- ---------------------------------------------------------------------------
create or replace function public.user_state_before_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- Rate limit: at most one write per user every 2 seconds.
    -- The app batches changes and pushes every few seconds, so this only trips on abuse.
    if old.updated_at > now() - interval '2 seconds' then
      raise exception 'rate_limited' using errcode = 'P0001', hint = 'Too many writes, slow down.';
    end if;
    new.user_id    := old.user_id;      -- primary key can never be reassigned
    new.created_at := old.created_at;
  else
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists user_state_before_write on public.user_state;
create trigger user_state_before_write
  before insert or update on public.user_state
  for each row execute function public.user_state_before_write();

-- ---------------------------------------------------------------------------
-- Verification queries (run these after the migration; all should pass)
-- ---------------------------------------------------------------------------
-- 1) RLS on, and forced:
--    select relname, relrowsecurity, relforcerowsecurity from pg_class where relname = 'user_state';
--    → relrowsecurity = true, relforcerowsecurity = true
-- 2) No permissive "true" policies anywhere in public:
--    select tablename, policyname, qual, with_check from pg_policies where schemaname = 'public';
--    → every qual / with_check mentions auth.uid()
-- 3) Every table in public has RLS enabled:
--    select tablename from pg_tables where schemaname = 'public' and not rowsecurity;
--    → zero rows
