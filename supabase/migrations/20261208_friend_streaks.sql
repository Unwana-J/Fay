-- Fey Friend Streaks (Mutual Accountability Pacts)
-- Two friends who have played together can start a 7, 14, or 30-day Friend Streak.
-- Any Fey activity (Speaking Sprint, Trivia, Quant, Articulate, Podium) counts for a day.
-- Both players must opt in (status = 'active') before automated reminders fire.

CREATE TABLE IF NOT EXISTS public.friend_streaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pair_key TEXT UNIQUE NOT NULL,
  user_a_id TEXT NOT NULL,
  user_a_name TEXT NOT NULL,
  user_a_avatar TEXT DEFAULT '/avatars/avatar-scholar.svg',
  user_b_id TEXT NOT NULL,
  user_b_name TEXT NOT NULL,
  user_b_avatar TEXT DEFAULT '/avatars/avatar-scholar.svg',
  initiated_by TEXT NOT NULL,
  target_days INTEGER NOT NULL DEFAULT 30 CHECK (target_days IN (7, 14, 30)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed', 'declined', 'ended')),
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  user_a_last_date TEXT,
  user_b_last_date TEXT,
  last_completed_date TEXT,
  user_a_last_nudged_at TIMESTAMPTZ,
  user_b_last_nudged_at TIMESTAMPTZ,
  user_a_last_auto_push_date TEXT,
  user_a_last_urgent_push_date TEXT,
  user_b_last_auto_push_date TEXT,
  user_b_last_urgent_push_date TEXT,
  started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_friend_streaks_user_a ON public.friend_streaks(user_a_id);
CREATE INDEX IF NOT EXISTS idx_friend_streaks_user_b ON public.friend_streaks(user_b_id);
CREATE INDEX IF NOT EXISTS idx_friend_streaks_status ON public.friend_streaks(status) WHERE status = 'active';

-- Managed exclusively by server API routes & cron using service role key.
ALTER TABLE public.friend_streaks ENABLE ROW LEVEL SECURITY;
