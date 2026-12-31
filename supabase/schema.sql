-- ==============================================================================
-- FEY PLATFORM: TRIVIA SCORES & LIVE MULTIPLAYER LEADERBOARD
-- Run this script in your Supabase SQL Editor (https://supabase.com/dashboard)
-- ==============================================================================

-- 1. Create the trivia_scores table
create table if not exists public.trivia_scores (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  username text not null,
  avatar text default '/avatars/avatar-scholar.svg',
  score integer not null,
  total integer not null,
  pct integer not null,
  grade_label text,
  xp_earned integer default 0,
  challenge_id text,
  question_ids text[],
  device_id text
);

-- 2. Enable Row Level Security (RLS)
alter table public.trivia_scores enable row level security;

-- 3. RLS Policies
-- Allow anyone (authenticated or anonymous) to view leaderboard scores
drop policy if exists "Allow public read access" on public.trivia_scores;
create policy "Allow public read access"
  on public.trivia_scores for select
  using (true);

-- Allow anyone to post their quiz scores
drop policy if exists "Allow public insert access" on public.trivia_scores;
create policy "Allow public insert access"
  on public.trivia_scores for insert
  with check (true);

-- 4. High-performance indexes for sorting & filtering
create index if not exists idx_trivia_scores_ranking on public.trivia_scores (pct desc, score desc, created_at desc);
create index if not exists idx_trivia_scores_challenge on public.trivia_scores (challenge_id);
create index if not exists idx_trivia_scores_username on public.trivia_scores (username);

-- ==============================================================================
-- FEY PLATFORM: ARTICULATE MULTIPLAYER ROOMS
-- ==============================================================================

-- 5. Create articulate_rooms table for real-time multiplayer party game
create table if not exists public.articulate_rooms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  room_code text unique not null,
  host_id text not null,
  host_name text not null,
  status text not null default 'lobby', -- 'lobby', 'playing', 'round_end', 'game_over'
  locked boolean not null default false,
  settings jsonb not null default '{"timerSeconds": 60, "scoreGoal": 20, "categories": ["Object", "Nature", "Person", "Action", "World", "Random"], "difficulty": "mixed"}'::jsonb,
  teams jsonb not null default '{"teamA": {"name": "Team Alpha", "color": "#EF4444", "score": 0, "playerIds": []}, "teamB": {"name": "Team Omega", "color": "#3B82F6", "score": 0, "playerIds": []}}'::jsonb,
  current_turn jsonb default null,
  deck jsonb not null default '[]'::jsonb,
  current_word_index integer not null default 0,
  round_words_scored jsonb not null default '[]'::jsonb,
  round_words_passed jsonb not null default '[]'::jsonb,
  active_players jsonb not null default '[]'::jsonb,
  spectators jsonb not null default '[]'::jsonb
);

alter table public.articulate_rooms enable row level security;

drop policy if exists "Allow public read access on articulate_rooms" on public.articulate_rooms;
create policy "Allow public read access on articulate_rooms"
  on public.articulate_rooms for select
  using (true);

drop policy if exists "Allow public insert access on articulate_rooms" on public.articulate_rooms;
create policy "Allow public insert access on articulate_rooms"
  on public.articulate_rooms for insert
  with check (true);

drop policy if exists "Allow public update access on articulate_rooms" on public.articulate_rooms;
create policy "Allow public update access on articulate_rooms"
  on public.articulate_rooms for update
  using (true);

create index if not exists idx_articulate_rooms_code on public.articulate_rooms (room_code);
create index if not exists idx_articulate_rooms_updated on public.articulate_rooms (updated_at desc);

-- ==============================================================================
-- FEY PLATFORM: USER PROFILES & CROSS-DEVICE CLOUD SYNC
-- ==============================================================================

-- 6. Create user_profiles table linked to Supabase Auth users
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text not null,
  avatar text default '/avatars/avatar-scholar.svg',
  bio text default 'Building knowledge one topic at a time.',
  xp integer default 0,
  streak jsonb default '{"current": 0, "longest": 0, "total": 0, "lastDate": null, "shields": 1, "history": []}'::jsonb,
  settings jsonb default '{"enabledCategories": ["Artificial Intelligence", "Philosophy", "Psychology", "Economics", "History", "Physics"], "favoriteCategories": ["Artificial Intelligence", "Philosophy", "Psychology"], "favoriteTopics": [], "preferredDifficulty": "any", "difficultyMode": "Standard", "researchMin": 15, "speakingSec": 90, "mode": "roulette"}'::jsonb,
  unlocked_achievements text[] default '{}'::text[],
  claimed_quest_ids text[] default '{}'::text[],
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create unique index if not exists user_profiles_email_unique_idx
  on public.user_profiles (lower(email))
  where email is not null and trim(email) <> '';

alter table public.user_profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.user_profiles;
create policy "Users can view their own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.user_profiles;
create policy "Users can insert their own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.user_profiles;
create policy "Users can update their own profile"
  on public.user_profiles for update
  using (auth.uid() = id);

-- 7. Create completed_sessions table for synchronized vocal notes & recordings
create table if not exists public.completed_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  topic_id text not null,
  topic_text text not null,
  category text not null,
  difficulty text not null,
  date text not null,
  research_minutes integer default 0,
  speaking_seconds integer default 0,
  notes text default '',
  summary text default '',
  reflection jsonb default '{}'::jsonb,
  ratings jsonb default '{}'::jsonb,
  xp_earned integer default 0,
  tags text[] default '{}'::text[],
  audio_base64 text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.completed_sessions enable row level security;

drop policy if exists "Users can view their own sessions" on public.completed_sessions;
create policy "Users can view their own sessions"
  on public.completed_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own sessions" on public.completed_sessions;
create policy "Users can insert their own sessions"
  on public.completed_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own sessions" on public.completed_sessions;
create policy "Users can update their own sessions"
  on public.completed_sessions for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete their own sessions" on public.completed_sessions;
create policy "Users can delete their own sessions"
  on public.completed_sessions for delete
  using (auth.uid() = user_id);

create index if not exists idx_completed_sessions_user on public.completed_sessions (user_id, date desc);

-- ==============================================================================
-- FEY PLATFORM: FRIENDSHIP LEAGUES & MULTI-DAY TOURNAMENTS
-- ==============================================================================

-- 8. Create friendship_leagues table
create table if not exists public.friendship_leagues (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  creator_name text not null,
  creator_id text not null,
  duration_days integer not null default 5,
  start_date text not null,
  end_date text not null,
  questions_per_day integer not null default 5,
  difficulty text not null default 'mixed',
  category text not null default 'all',
  daily_seed_map jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.friendship_leagues enable row level security;

drop policy if exists "Allow public read access on friendship_leagues" on public.friendship_leagues;
create policy "Allow public read access on friendship_leagues"
  on public.friendship_leagues for select
  using (true);

drop policy if exists "Allow public insert access on friendship_leagues" on public.friendship_leagues;
create policy "Allow public insert access on friendship_leagues"
  on public.friendship_leagues for insert
  with check (true);

drop policy if exists "Allow public update access on friendship_leagues" on public.friendship_leagues;
create policy "Allow public update access on friendship_leagues"
  on public.friendship_leagues for update
  using (true);

drop policy if exists "Allow public delete access on friendship_leagues" on public.friendship_leagues;
create policy "Allow public delete access on friendship_leagues"
  on public.friendship_leagues for delete
  using (true);

-- 9. Create league_scores table for daily attempts & cumulative leaderboard
create table if not exists public.league_scores (
  id uuid primary key default gen_random_uuid(),
  league_code text references public.friendship_leagues(code) on delete cascade not null,
  user_id text not null,
  username text not null,
  avatar text default '/avatars/avatar-scholar.svg',
  day_number integer not null,
  date text not null,
  score integer not null,
  total_questions integer not null,
  points integer not null,
  duration_seconds integer default 0,
  question_results jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint uq_league_user_day unique (league_code, user_id, day_number)
);

alter table public.league_scores enable row level security;

drop policy if exists "Allow public read access on league_scores" on public.league_scores;
create policy "Allow public read access on league_scores"
  on public.league_scores for select
  using (true);

drop policy if exists "Allow public insert access on league_scores" on public.league_scores;
create policy "Allow public insert access on league_scores"
  on public.league_scores for insert
  with check (true);

drop policy if exists "Allow public update access on league_scores" on public.league_scores;
create policy "Allow public update access on league_scores"
  on public.league_scores for update
  using (true);

drop policy if exists "Allow public delete access on league_scores" on public.league_scores;
create policy "Allow public delete access on league_scores"
  on public.league_scores for delete
  using (true);

create index if not exists idx_league_scores_code on public.league_scores (league_code);
create index if not exists idx_league_scores_user on public.league_scores (user_id);

-- ==============================================================================
-- FEY PLATFORM: MATHLETICS LEAGUES (SPRINT DUELS & MARATHON TOURNAMENTS)
-- ==============================================================================

-- 10. Create mathletics_leagues table
create table if not exists public.mathletics_leagues (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  creator_name text not null,
  creator_id text not null,
  format text not null default 'sprint_duel', -- 'sprint_duel' or 'marathon'
  duration_days integer not null default 1,
  start_date text not null,
  end_date text not null,
  questions_per_day integer not null default 10,
  difficulty text not null default 'random',
  category text not null default 'all',
  daily_seed_map jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.mathletics_leagues enable row level security;

drop policy if exists "Allow public read access on mathletics_leagues" on public.mathletics_leagues;
create policy "Allow public read access on mathletics_leagues"
  on public.mathletics_leagues for select
  using (true);

drop policy if exists "Allow public insert access on mathletics_leagues" on public.mathletics_leagues;
create policy "Allow public insert access on mathletics_leagues"
  on public.mathletics_leagues for insert
  with check (true);

drop policy if exists "Allow public update access on mathletics_leagues" on public.mathletics_leagues;
create policy "Allow public update access on mathletics_leagues"
  on public.mathletics_leagues for update
  using (true);

drop policy if exists "Allow public delete access on mathletics_leagues" on public.mathletics_leagues;
create policy "Allow public delete access on mathletics_leagues"
  on public.mathletics_leagues for delete
  using (true);

-- 11. Create mathletics_scores table for sprint results & agility leaderboard
create table if not exists public.mathletics_scores (
  id uuid primary key default gen_random_uuid(),
  league_code text references public.mathletics_leagues(code) on delete cascade not null,
  user_id text not null,
  username text not null,
  avatar text default '/avatars/avatar-scholar.svg',
  day_number integer not null default 1,
  date text not null,
  score integer not null,
  total_questions integer not null default 10,
  agility_score integer not null default 0,
  points integer not null default 0,
  duration_seconds integer default 0,
  question_results jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  constraint uq_mathletics_user_day unique (league_code, user_id, day_number)
);

alter table public.mathletics_scores enable row level security;

drop policy if exists "Allow public read access on mathletics_scores" on public.mathletics_scores;
create policy "Allow public read access on mathletics_scores"
  on public.mathletics_scores for select
  using (true);

drop policy if exists "Allow public insert access on mathletics_scores" on public.mathletics_scores;
create policy "Allow public insert access on mathletics_scores"
  on public.mathletics_scores for insert
  with check (true);

drop policy if exists "Allow public update access on mathletics_scores" on public.mathletics_scores;
create policy "Allow public update access on mathletics_scores"
  on public.mathletics_scores for update
  using (true);

drop policy if exists "Allow public delete access on mathletics_scores" on public.mathletics_scores;
create policy "Allow public delete access on mathletics_scores"
  on public.mathletics_scores for delete
  using (true);

create index if not exists idx_mathletics_scores_code on public.mathletics_scores (league_code);
create index if not exists idx_mathletics_scores_user on public.mathletics_scores (user_id);

create index if not exists idx_league_scores_lookup on public.league_scores (league_code, day_number);
create index if not exists idx_league_scores_ranking on public.league_scores (league_code, points desc);

-- ==============================================================================
-- FEY PLATFORM: FEEDBACK ("YOU DEY FEEL AM?") & INCIDENT SAFETY DESK
-- ==============================================================================

-- 10. Create feedback_responses table
create table if not exists public.feedback_responses (
  id uuid primary key default gen_random_uuid(),
  rating integer not null check (rating between 1 and 5),
  prompt_type text not null, -- 'what_could_be_better' (<=3) or 'extra_star_if' (4-5)
  message text not null,
  user_id text,
  username text,
  path text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.feedback_responses enable row level security;

drop policy if exists "Allow public insert on feedback_responses" on public.feedback_responses;
create policy "Allow public insert on feedback_responses"
  on public.feedback_responses for insert
  with check (true);

-- Restricted to server-side service_role only (prevents anonymous scraping of user feedback)
drop policy if exists "Allow public read on feedback_responses" on public.feedback_responses;

create index if not exists idx_feedback_rating on public.feedback_responses (rating, created_at desc);

-- 11. Create incident_reports table
create table if not exists public.incident_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id text,
  reporter_email text,
  reporter_username text,
  category text not null,
  details text not null,
  target_user text,
  room_id text,
  status text not null default 'pending', -- 'pending', 'investigating', 'resolved'
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.incident_reports enable row level security;

drop policy if exists "Allow public insert on incident_reports" on public.incident_reports;
create policy "Allow public insert on incident_reports"
  on public.incident_reports for insert
  with check (true);

-- Restricted to server-side service_role only (protects reporter emails & safety reports)
drop policy if exists "Allow public read on incident_reports" on public.incident_reports;
drop policy if exists "Allow public update on incident_reports" on public.incident_reports;

create index if not exists idx_incident_status on public.incident_reports (status, created_at desc);

-- 12. Add moderation columns to user_profiles
alter table public.user_profiles
  add column if not exists is_banned boolean default false,
  add column if not exists ban_reason text default null,
  add column if not exists is_deactivated boolean default false;

-- ==============================================================================
-- FEY PLATFORM: SYSTEM FEATURE FLAGS & RUNTIME CONTROLS
-- ==============================================================================

-- 13. Create feature_flags table
create table if not exists public.feature_flags (
  key text primary key,
  enabled boolean not null default true,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.feature_flags enable row level security;

drop policy if exists "Allow public read access on feature_flags" on public.feature_flags;
create policy "Allow public read access on feature_flags"
  on public.feature_flags for select
  using (true);

-- Writes restricted to server-side service_role (admin portal only)
drop policy if exists "Allow public insert/update on feature_flags" on public.feature_flags;

-- Seed default feature flags
insert into public.feature_flags (key, enabled)
values
  ('enablePassThePhone', false),
  ('enableOnlineArticulate', true),
  ('enablePodium', true),
  ('enableTrivia', true),
  ('enableCommunitySalons', true)
on conflict (key) do nothing;


-- 14. Create trivia_answer_contests table (players flag answer keys; AI + admin review)
create table if not exists public.trivia_answer_contests (
  id uuid primary key default gen_random_uuid(),
  question_id text not null,
  question_text text,
  official_answer integer not null,
  contested_answer integer not null,
  reason text,
  user_id text,
  username text,
  league_code text,
  day_number integer,
  status text not null default 'pending', -- 'pending' | 'ai_accepted' | 'ai_rejected' | 'admin_accepted' | 'admin_rejected'
  ai_verdict text,
  ai_confidence real,
  ai_reason text,
  reviewed_by text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone
);

alter table public.trivia_answer_contests enable row level security;

drop policy if exists "Allow public read on trivia_answer_contests" on public.trivia_answer_contests;
create policy "Allow public read on trivia_answer_contests"
  on public.trivia_answer_contests for select
  using (true);

drop policy if exists "Allow public insert on trivia_answer_contests" on public.trivia_answer_contests;
create policy "Allow public insert on trivia_answer_contests"
  on public.trivia_answer_contests for insert
  with check (true);

-- Updates restricted to server-side service_role (admin portal only)
drop policy if exists "Allow public update on trivia_answer_contests" on public.trivia_answer_contests;

create index if not exists idx_contests_question on public.trivia_answer_contests (question_id, contested_answer);
create index if not exists idx_contests_status on public.trivia_answer_contests (status, created_at desc);

-- ==============================================================================
-- FEY PLATFORM: ARTICULATE MATCH LEDGER (all-time hours played)
-- ==============================================================================

-- 15. One row per finished Articulate match. articulate_rooms is overwritten in place and
--     "Play Again" wipes the match clock, so this append-only ledger is the durable source for
--     game-hours / player-hours milestones in the admin console.
create table if not exists public.articulate_matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  room_name text,
  host_name text,
  started_at timestamp with time zone not null,
  ended_at timestamp with time zone,
  play_seconds integer not null default 0,     -- active match time (idle gaps > 10m capped)
  player_count integer not null default 1,
  player_seconds integer not null default 0,   -- play_seconds * player_count
  player_ids text[] default '{}'::text[],
  rounds integer default 0,
  team_scores jsonb default '{}'::jsonb,
  winner text,
  timer_seconds integer,
  end_reason text,                             -- 'finished' | 'reset'
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (room_code, started_at)
);

-- Server-only: written and read with SUPABASE_SERVICE_ROLE_KEY (bypasses RLS).
-- No public policies, so players cannot inflate or read the ledger directly.
alter table public.articulate_matches enable row level security;

create index if not exists idx_articulate_matches_ended on public.articulate_matches (ended_at desc);

-- ==============================================================================
-- FEY PLATFORM: UNIFIED PLAY SESSIONS LEDGER (cross-game hours & Top Scholars)
-- ==============================================================================

-- Optional exact duration column on trivia_scores (solo & challenge rounds)
alter table public.trivia_scores add column if not exists duration_seconds integer;

-- 16. Unified per-session ledger across all games (sprint, trivia, mathletics, articulate, podium)
create table if not exists public.play_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  device_id text,
  username text,
  avatar text,
  game text not null,                   -- 'sprint' | 'trivia' | 'mathletics' | 'articulate' | 'podium'
  mode text default 'solo',             -- 'solo' | 'challenge' | 'league' | 'room'
  duration_seconds integer not null default 0,
  player_count integer not null default 1,
  score integer,
  total integer,
  xp_earned integer default 0,
  source_table text,                    -- e.g. 'trivia_scores' | 'league_scores' | 'mathletics_scores' | 'articulate_matches'
  meta jsonb default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.play_sessions enable row level security;

create index if not exists idx_play_sessions_game_created on public.play_sessions (game, created_at desc);
create index if not exists idx_play_sessions_user on public.play_sessions (user_id, created_at desc);


-- Scheduled Admin Push Broadcasts (with @username personalization)
create table if not exists public.scheduled_push_broadcasts (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  body                text not null,
  url                 text not null default '/',
  audience            text not null default 'registered' check (audience in ('registered', 'all')),
  channel             text not null default 'push' check (channel in ('push', 'email', 'both')),
  include_paused      boolean not null default true,
  respect_quiet_hours boolean not null default true,
  fallback_name       text not null default 'friend',
  scheduled_for       timestamptz not null,
  status              text not null default 'scheduled' check (status in ('scheduled', 'sending', 'sent', 'cancelled', 'failed')),
  sent_at             timestamptz,
  result_summary      jsonb,
  error_message       text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists scheduled_push_broadcasts_due_idx
  on public.scheduled_push_broadcasts (status, scheduled_for)
  where status = 'scheduled';
alter table public.scheduled_push_broadcasts enable row level security;
