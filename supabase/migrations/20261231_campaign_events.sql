-- Campaign performance telemetry for limited-time viral acquisition campaigns
-- (e.g. 'politician_2027' — "Which Nigerian Politician Are You?")

create table if not exists public.campaign_events (
  id uuid primary key default gen_random_uuid(),
  campaign_slug text not null,
  event_type text not null,
  session_id text,
  matched_result text,
  channel text,
  source text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_campaign_events_slug_created
  on public.campaign_events (campaign_slug, created_at desc);

create index if not exists idx_campaign_events_slug_type
  on public.campaign_events (campaign_slug, event_type);
