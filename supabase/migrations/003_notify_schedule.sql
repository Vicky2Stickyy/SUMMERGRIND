-- ============================================================================
-- Arc 365 reminders — run the `notify` Edge Function every minute.
-- Run AFTER deploying the function (setup steps in SECURITY.md / chat).
--
-- Before running, replace PASTE_CRON_SECRET_HERE with the same CRON_SECRET you
-- saved as an Edge Function secret. The secret is stored in Supabase Vault
-- (encrypted), not in the cron job's text.
-- ============================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Store / replace the shared secret in Vault.
do $$
begin
  if exists (select 1 from vault.secrets where name = 'arc365_cron_secret') then
    perform vault.update_secret((select id from vault.secrets where name = 'arc365_cron_secret'), 'PASTE_CRON_SECRET_HERE');
  else
    perform vault.create_secret('PASTE_CRON_SECRET_HERE', 'arc365_cron_secret');
  end if;
end $$;

-- (Re)create the every-minute job.
select cron.unschedule('arc365-notify') where exists (select 1 from cron.job where jobname = 'arc365-notify');
select cron.schedule(
  'arc365-notify',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://hseuzhbtlbkherbodewn.supabase.co/functions/v1/notify',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'arc365_cron_secret')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- Housekeeping: drop sent one-off pushes and old log rows once a day.
select cron.unschedule('arc365-notify-cleanup') where exists (select 1 from cron.job where jobname = 'arc365-notify-cleanup');
select cron.schedule('arc365-notify-cleanup', '17 4 * * *', $$
  delete from public.scheduled_pushes where (sent_at is not null and sent_at < now() - interval '2 days') or send_at < now() - interval '2 days';
  delete from public.notification_log where sent_at < now() - interval '30 days';
$$);

-- Check it's scheduled:   select jobname, schedule, active from cron.job;
-- Recent runs:            select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
