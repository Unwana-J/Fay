-- Fey Practice, League & Friend Streak Reminders — Supabase pg_cron Scheduler
--
-- Replaces unreliable GitHub Actions cron (which can be throttled to 6–13h gaps)
-- with an exact 5-minute Postgres cron job owned inside Fey's own Supabase database.
--
-- ONE-TIME SETUP (run once in Supabase SQL Editor BEFORE or AFTER this migration):
--   1. Enable the `pg_cron` and `pg_net` extensions (Database -> Extensions), or let
--      the CREATE EXTENSION lines below enable them.
--   2. Store your CRON_SECRET (the exact same value as Vercel's CRON_SECRET env var)
--      in Supabase Vault:
--
--        SELECT vault.create_secret(
--          'REPLACE_WITH_YOUR_CRON_SECRET',
--          'fey_cron_secret',
--          'Bearer secret for Fey /api/push/cron'
--        );
--
--      (Optional, only needed for staging/custom domains — defaults to https://fey.lokinlabs.com.ng):
--        SELECT vault.create_secret(
--          'https://fey.lokinlabs.com.ng',
--          'fey_base_url',
--          'Base URL for Fey /api/push/cron'
--        );
--
-- VERIFY IT IS RUNNING:
--   SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobname = 'fey-push-reminders';
--   SELECT status, return_message, start_time FROM cron.job_run_details
--     WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'fey-push-reminders')
--     ORDER BY start_time DESC LIMIT 10;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE OR REPLACE FUNCTION public.trigger_fey_push_reminders()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
  v_secret TEXT;
  v_base_url TEXT;
BEGIN
  SELECT decrypted_secret
    INTO v_secret
    FROM vault.decrypted_secrets
   WHERE name = 'fey_cron_secret'
   LIMIT 1;

  IF v_secret IS NULL OR length(trim(v_secret)) = 0 THEN
    RAISE WARNING '[fey-push-reminders] vault secret "fey_cron_secret" is not set; skipping cron call.';
    RETURN;
  END IF;

  SELECT decrypted_secret
    INTO v_base_url
    FROM vault.decrypted_secrets
   WHERE name = 'fey_base_url'
   LIMIT 1;

  IF v_base_url IS NULL OR length(trim(v_base_url)) = 0 THEN
    v_base_url := 'https://fey.lokinlabs.com.ng';
  END IF;

  PERFORM net.http_post(
    url := rtrim(v_base_url, '/') || '/api/push/cron',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_secret,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
END;
$$;

-- Restrict direct execution from anon/authenticated API roles
REVOKE ALL ON FUNCTION public.trigger_fey_push_reminders() FROM PUBLIC;

-- Idempotently schedule every 5 minutes
DO $$
DECLARE
  v_existing_job_id BIGINT;
BEGIN
  SELECT jobid
    INTO v_existing_job_id
    FROM cron.job
   WHERE jobname = 'fey-push-reminders'
   LIMIT 1;

  IF v_existing_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_existing_job_id);
  END IF;

  PERFORM cron.schedule(
    'fey-push-reminders',
    '*/5 * * * *',
    'SELECT public.trigger_fey_push_reminders();'
  );
END;
$$;
