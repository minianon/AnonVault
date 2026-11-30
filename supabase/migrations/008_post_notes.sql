-- 008: Posts — short notes Tushar writes, which his daily posting job
-- (minianon/x-queue) turns into X/LinkedIn posts. The job marks a note
-- 'used' and stores the post it became, so it moves to the Archive.
-- Already included in setup_full.sql. Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.post_notes (
    id UUID PRIMARY KEY,
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',   -- 'pending' | 'used'
    used_at TEXT,                             -- ISO time the post was queued
    used_in TEXT DEFAULT '',                  -- the post text it became
    channel TEXT DEFAULT '',                  -- 'x' | 'linkedin' | ...
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.post_notes DISABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_notes TO anon, authenticated;

-- Live updates across devices (see 005_realtime.sql)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'post_notes'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.post_notes;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
