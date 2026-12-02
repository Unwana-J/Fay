-- Enforce 1 email = 1 profile in public.user_profiles.
-- Run this once in the Supabase SQL Editor (safe and idempotent).

-- 1. Normalize existing emails to trimmed lowercase
update public.user_profiles
set email = lower(trim(email))
where email is not null and email <> lower(trim(email));

-- 2. Deduplicate any existing duplicate email rows:
--    Keep the canonical row per lower(email) (preferring highest XP, then most recently updated),
--    merge XP & completed_sessions into the winner, then delete the duplicate row.
do $$
declare
  dup record;
  winner_id uuid;
  loser_id uuid;
begin
  for dup in
    select lower(email) as norm_email
    from public.user_profiles
    where email is not null and trim(email) <> ''
    group by lower(email)
    having count(*) > 1
  loop
    select id into winner_id
    from public.user_profiles
    where lower(email) = dup.norm_email
    order by coalesce(xp, 0) desc, updated_at desc, created_at asc
    limit 1;

    for loser_id in
      select id
      from public.user_profiles
      where lower(email) = dup.norm_email
        and id <> winner_id
    loop
      -- Reassign any completed sessions from duplicate profile to the canonical profile
      update public.completed_sessions
      set user_id = winner_id
      where user_id = loser_id;

      -- Preserve max XP on the canonical profile
      update public.user_profiles w
      set xp = greatest(coalesce(w.xp, 0), coalesce((select l.xp from public.user_profiles l where l.id = loser_id), 0)),
          updated_at = timezone('utc'::text, now())
      where w.id = winner_id;

      delete from public.user_profiles where id = loser_id;
    end loop;
  end loop;
end $$;

-- 3. Enforce case-insensitive uniqueness on non-empty emails going forward
create unique index if not exists user_profiles_email_unique_idx
  on public.user_profiles (lower(email))
  where email is not null and trim(email) <> '';
