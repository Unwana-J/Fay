-- Living viral share tree for Fey acquisition campaigns
-- Each node represents a completed player (leaf colored by their matched result)
-- linked to the friend (parent_id) whose share URL brought them in.

create table if not exists public.campaign_tree_nodes (
  id text primary key,
  campaign_slug text not null,
  parent_id text references public.campaign_tree_nodes(id) on delete set null,
  root_id text not null,
  depth integer not null default 0,
  session_id text not null,
  user_id text,
  display_name text not null,
  matched_result text not null,
  match_pct integer not null default 85,
  result_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_slug, session_id)
);

-- Safe idempotent column additions if the table already existed
alter table public.campaign_tree_nodes add column if not exists user_id text;
alter table public.campaign_tree_nodes add column if not exists result_payload jsonb;

create index if not exists idx_campaign_tree_slug_root
  on public.campaign_tree_nodes (campaign_slug, root_id);

create index if not exists idx_campaign_tree_slug_parent
  on public.campaign_tree_nodes (campaign_slug, parent_id);

create index if not exists idx_campaign_tree_slug_user
  on public.campaign_tree_nodes (campaign_slug, user_id);

create index if not exists idx_campaign_tree_slug_created
  on public.campaign_tree_nodes (campaign_slug, created_at desc);
