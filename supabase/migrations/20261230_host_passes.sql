-- Fey Host Passes (One-Time Event / Custom Game Passes — Paystack Ready)
-- Each pass unlocks a single full Custom Trivia League (up to 50 questions, 5 AI generations, 100 players).
-- Guests always join and play for free; only the host holds a pass.

CREATE TABLE IF NOT EXISTS public.host_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  email TEXT,
  game_type TEXT NOT NULL DEFAULT 'custom_trivia',
  payment_provider TEXT NOT NULL DEFAULT 'paystack',
  payment_ref TEXT UNIQUE NOT NULL,
  amount_minor INTEGER NOT NULL DEFAULT 300000, -- e.g. 3000 NGN in kobo
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'redeemed', 'refunded')),
  ai_credits_total INTEGER NOT NULL DEFAULT 5,
  ai_credits_remaining INTEGER NOT NULL DEFAULT 5,
  max_questions INTEGER NOT NULL DEFAULT 50,
  max_players INTEGER NOT NULL DEFAULT 100,
  league_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  redeemed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_host_passes_user_id ON public.host_passes(user_id);
CREATE INDEX IF NOT EXISTS idx_host_passes_status ON public.host_passes(user_id, status);

-- Server-only writes via SUPABASE_SERVICE_ROLE_KEY (payment verification & webhooks).
ALTER TABLE public.host_passes ENABLE ROW LEVEL SECURITY;
