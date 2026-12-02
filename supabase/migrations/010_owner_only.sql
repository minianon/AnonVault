-- 010: Owner only. Until now every table had Row Level Security off, and the
-- anon key ships inside the website, so anyone could read and change all of
-- it. After this, only the owner's signed-in account can.
--
-- Before running:
--   1. Supabase → Authentication → Users → "Add user": your email + a password.
--      (That must be the only user. Then turn OFF "Allow new users to sign up"
--      in Authentication → Sign In / Providers.)
--   2. Anything else that uses the anon key must switch to the service_role
--      key, which ignores these rules — e.g. the x-queue GitHub secret
--      ANONVAULT_SUPABASE_KEY.
--   3. Deploy the app version with the Sign in screen first.
-- Safe to run more than once. Also appended to the end of setup_full.sql.

CREATE TABLE IF NOT EXISTS public.app_owner (user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE);
ALTER TABLE public.app_owner ENABLE ROW LEVEL SECURITY;  -- no policies: not readable through the API
REVOKE ALL ON public.app_owner FROM anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.app_owner) THEN
    IF (SELECT count(*) FROM auth.users) <> 1 THEN
      RAISE EXCEPTION 'Expected exactly one user in auth.users (found %). Create your account first, or insert your id into public.app_owner yourself.',
        (SELECT count(*) FROM auth.users);
    END IF;
    INSERT INTO public.app_owner SELECT id FROM auth.users;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.is_owner() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.app_owner WHERE user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.is_owner() FROM public;
GRANT EXECUTE ON FUNCTION public.is_owner() TO anon, authenticated;

DO $$
DECLARE
  t TEXT;
  p TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'applications', 'ideas', 'tasks', 'task_completions', 'subtask_completions',
    'project_ideas', 'quotes', 'daily_notes', 'board_items', 'companies',
    'focus_sessions', 'transactions', 'income_sources', 'emis', 'investments',
    'loans', 'income_ideas', 'app_settings', 'meetings', 'post_notes', 'snippets'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      -- Policies are OR-ed, so any older "Open Access" (USING true) policy would
      -- keep the table public. Drop every policy, then add only the owner one.
      FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', p, t);
      END LOOP;
      EXECUTE format('CREATE POLICY owner_all ON public.%I FOR ALL TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner())', t);
    END IF;
  END LOOP;
END $$;

-- Images: still readable by URL (they are shown in <img> tags), but only the
-- owner can upload, replace or delete.
DROP POLICY IF EXISTS "Public Write Access"  ON storage.objects;
DROP POLICY IF EXISTS "Public Update Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete Access" ON storage.objects;
DROP POLICY IF EXISTS "Owner Write Access"   ON storage.objects;
DROP POLICY IF EXISTS "Owner Update Access"  ON storage.objects;
DROP POLICY IF EXISTS "Owner Delete Access"  ON storage.objects;
CREATE POLICY "Owner Write Access"  ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'idea-images' AND public.is_owner());
CREATE POLICY "Owner Update Access" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'idea-images' AND public.is_owner());
CREATE POLICY "Owner Delete Access" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'idea-images' AND public.is_owner());

NOTIFY pgrst, 'reload schema';
