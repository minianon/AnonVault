-- 009: Snippets — text saved from around the web, with an optional source link.
-- Already included in setup_full.sql. Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.snippets (
    id UUID PRIMARY KEY,
    text TEXT NOT NULL,
    source TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.snippets DISABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.snippets TO anon, authenticated;

-- Live updates across devices (see 005_realtime.sql)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AND NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'snippets'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.snippets;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
