-- Add delivery channel ('push' | 'email' | 'both') to scheduled_push_broadcasts
ALTER TABLE public.scheduled_push_broadcasts
  ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'push'
  CHECK (channel IN ('push', 'email', 'both'));
